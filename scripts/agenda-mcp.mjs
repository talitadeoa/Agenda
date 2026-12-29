#!/usr/bin/env node
/**
 * Servidor MCP "agenda" — ponte entre o cliente MCP e a API REST do Supabase.
 *
 * Leitura livre. Toda escrita exige `confirm: true` e é registrada em log local.
 * Autenticação: SUPABASE_SERVICE_ROLE_KEY (bypassa RLS). Nunca imprime segredos.
 */

import fs from "node:fs";
import { randomUUID } from "node:crypto";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListResourcesRequestSchema,
  ListToolsRequestSchema,
  ReadResourceRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { createRequire } from "node:module";
import dotenv from "dotenv";

// Usa o build CJS ("require") de propósito: o build ESM é um `.js` sem
// `"type": "module"` no package.json, e o runtime da Vercel o carrega como CJS
// (SyntaxError: Unexpected token 'export') derrubando a função no cold start.
const requireFromHere = createRequire(import.meta.url);
const Astronomy = requireFromHere("astronomy-engine");

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, "..");

dotenv.config({ path: path.join(PROJECT_ROOT, ".env"), quiet: true });

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "";
const SERVICE_ROLE =
  process.env.SUPABASE_SECRET_KEY ||
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_SERVICE_KEY ||
  "";
const READ_ONLY = String(process.env.AGENDA_READ_ONLY || "false").toLowerCase() === "true";
const ENV_USER_ID = process.env.AGENDA_USER_ID || "";
const LOG_FILE =
  process.env.AGENDA_LOG_FILE ||
  path.join(os.homedir(), ".local", "share", "agenda", "agenda-mcp.log");

export const TABLES = {
  notes: {
    userScoped: true,
    columns: [
      "id",
      "user_id",
      "date",
      "text",
      "is_checkbox",
      "completed",
      "completed_at",
      "routine_id",
      "parent_id",
      "order",
      "start_time",
      "end_time",
      "project_id",
      "source_id",
      "created_at",
    ],
    writable: [
      "date",
      "text",
      "is_checkbox",
      "completed",
      "completed_at",
      "routine_id",
      "parent_id",
      "order",
      "start_time",
      "end_time",
      "project_id",
      "source_id",
    ],
    searchable: ["text"],
  },
  routines: {
    userScoped: true,
    columns: [
      "id",
      "user_id",
      "text",
      "type",
      "frequency_config",
      "subtasks",
      "start_date",
      "order",
      "created_at",
    ],
    writable: ["text", "type", "frequency_config", "subtasks", "start_date", "order"],
    searchable: ["text", "type"],
  },
  backlog: {
    userScoped: true,
    columns: [
      "id",
      "user_id",
      "text",
      "completed",
      "completed_at",
      "subtasks",
      "project_id",
      "section",
      "order",
      "created_at",
    ],
    writable: [
      "text",
      "completed",
      "completed_at",
      "subtasks",
      "project_id",
      "section",
      "order",
    ],
    searchable: ["text", "section"],
  },
  projects: {
    userScoped: true,
    columns: [
      "id",
      "user_id",
      "name",
      "description",
      "area",
      "color",
      "image_url",
      "archived",
      "order",
      "created_at",
      "updated_at",
    ],
    writable: [
      "name",
      "description",
      "area",
      "color",
      "image_url",
      "archived",
      "order",
      "updated_at",
    ],
    searchable: ["name", "description", "area"],
  },
  pages: {
    userScoped: true,
    columns: ["id", "user_id", "title", "content", "pinned", "created_at", "updated_at"],
    writable: ["title", "content", "pinned"],
    searchable: ["title", "content"],
  },
  profiles: {
    userScoped: false,
    columns: ["id", "username", "farol_prefs", "updated_at"],
    writable: ["username"],
    searchable: ["username"],
  },
  day_moods: {
    userScoped: true,
    columns: [
      "id",
      "user_id",
      "date",
      "emoji",
      "note",
      "created_at",
      "updated_at",
    ],
    writable: ["date", "emoji", "note", "updated_at"],
    searchable: ["emoji", "note"],
  },
  day_mood_history: {
    userScoped: true,
    columns: ["id", "user_id", "date", "emoji", "note", "selected_at"],
    writable: ["date", "emoji", "note", "selected_at"],
    searchable: ["emoji", "note"],
  },
};

export const TABLE_NAMES = Object.keys(TABLES);

export const TABLE_NOTES = {
  notes:
    "Tarefas/notas por dia. parent_id liga subtarefa ao pai; routine_id marca ocorrência de rotina; project_id/source_id ligam a tarefa do backlog/projeto; start_time/end_time em HH:MM:SS; completed_at ISO ao concluir. Tarefa de projeto agendada = note com parent_id null, source_id = backlog.id e project_id = backlog.project_id; as subtarefas são notes filhas (parent_id = note.id) na mesma data. Use agenda_schedule_project_task para definir/mudar/remover a data sem duplicar notas.",
  routines:
    "Rotinas recorrentes. type = daily | weekly | monthly | lunar. frequency_config guarda days, weekInterval, monthDays, lastDayOfMonth, moon_phase, horários (startTime/endTime/weekdayTimes) e projectId.",
  backlog:
    "Pendências/ideias. project_id liga a projeto; section agrupa; subtasks é array JSON; order é a ordem manual. O backlog não tem coluna de data: a data de uma tarefa de projeto fica em uma note agendada com source_id = backlog.id (veja notes) e deve ser alterada só via agenda_schedule_project_task, sem recriar a tarefa.",
  projects:
    "Projetos. name/description/area/color (0..5)/image_url/archived/order. image_url é o link http(s) da foto de capa; string vazia remove a foto e usa a capa gerada pela cor. As tarefas são itens de backlog com project_id, as notas agendadas têm notes.project_id e source_id = backlog.id, e as rotinas usam frequency_config.projectId; o progresso é derivado (não persistido). Para criar/editar projeto ou foto use agenda_create_project, agenda_update_project e agenda_set_project_image. Para dar data a uma tarefa use agenda_schedule_project_task.",
  pages: "Páginas com title/content (HTML sanitizado) e pinned.",
  profiles:
    "Perfil do usuário (username, farol_prefs etc.). O farol do painel fica em profiles.farol_prefs e deve ser lido/alterado com agenda_farol e agenda_set_farol (ritmo, amplitude, brilho, motivo).",
  day_moods: "Humor do dia: date, emoji, note.",
  day_mood_history: "Histórico de humores selecionados (date, emoji, note, selected_at).",
};

export function describeSchema(table) {
  const names = table ? [table] : TABLE_NAMES;
  const entries = {};
  for (const name of names) {
    const def = tableDef(name);
    entries[name] = {
      userScoped: def.userScoped,
      columns: def.columns,
      writable: def.writable,
      searchable: def.searchable,
      notes: TABLE_NOTES[name] ?? "",
    };
  }
  return table ? entries[table] : { tables: entries };
}

export const FAROL_OPTIONS = {
  ritmo: ["lento", "normal", "rapido"],
  amplitude: ["baixa", "media", "alta"],
  brilho: ["suave", "normal", "intenso"],
};

export const DEFAULT_FAROL_PREFS = {
  ritmo: "normal",
  amplitude: "media",
  brilho: "normal",
  motivo: "",
  updatedAt: null,
};

const FAROL_FIELDS = ["ritmo", "amplitude", "brilho", "motivo"];

function pickFarolOption(value, options, fallback) {
  return typeof value === "string" && options.includes(value) ? value : fallback;
}

export function parseFarolPrefs(raw) {
  let value = raw;
  if (typeof value === "string") {
    if (!value.trim()) return { ...DEFAULT_FAROL_PREFS };
    try {
      value = JSON.parse(value);
    } catch {
      return { ...DEFAULT_FAROL_PREFS };
    }
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return { ...DEFAULT_FAROL_PREFS };
  }
  return {
    ritmo: pickFarolOption(value.ritmo, FAROL_OPTIONS.ritmo, DEFAULT_FAROL_PREFS.ritmo),
    amplitude: pickFarolOption(
      value.amplitude,
      FAROL_OPTIONS.amplitude,
      DEFAULT_FAROL_PREFS.amplitude,
    ),
    brilho: pickFarolOption(value.brilho, FAROL_OPTIONS.brilho, DEFAULT_FAROL_PREFS.brilho),
    motivo:
      typeof value.motivo === "string"
        ? value.motivo.trim().slice(0, 280)
        : DEFAULT_FAROL_PREFS.motivo,
    updatedAt:
      typeof value.updatedAt === "string" && value.updatedAt.trim()
        ? value.updatedAt
        : null,
  };
}

/** Mescla campos parciais do farol sobre o valor atual, validando as opções. */
export function resolveFarolPrefsUpdate(current, input = {}, now = new Date().toISOString()) {
  const provided = FAROL_FIELDS.filter((field) => input[field] !== undefined);
  if (provided.length === 0) {
    throw new Error(
      `Informe ao menos um campo do farol: ${FAROL_FIELDS.join(", ")}.`,
    );
  }
  const next = parseFarolPrefs(current);
  for (const key of ["ritmo", "amplitude", "brilho"]) {
    if (input[key] === undefined || input[key] === null) continue;
    if (typeof input[key] !== "string" || !FAROL_OPTIONS[key].includes(input[key])) {
      throw new Error(
        `Valor inválido para ${key}: "${input[key]}". Use: ${FAROL_OPTIONS[key].join(" | ")}.`,
      );
    }
    next[key] = input[key];
  }
  if (input.motivo !== undefined) {
    if (input.motivo !== null && typeof input.motivo !== "string") {
      throw new Error("motivo deve ser texto curto (até 280 caracteres).");
    }
    next.motivo = input.motivo === null ? "" : input.motivo.trim().slice(0, 280);
  }
  next.updatedAt = typeof now === "string" && now ? now : new Date().toISOString();
  return next;
}

export function buildNoteTree(notes = []) {
  const byId = new Map();
  for (const note of notes) {
    byId.set(note.id, { ...note, children: [] });
  }
  const roots = [];
  for (const node of byId.values()) {
    const parent = node.parent_id ? byId.get(node.parent_id) : null;
    if (parent) parent.children.push(node);
    else roots.push(node);
  }
  return roots;
}

export function computeProjectProgress(tasks = []) {
  const total = tasks.length;
  const completed = tasks.filter((task) => task.completed === true).length;
  return { completed, total, ratio: total > 0 ? completed / total : null };
}

/** Anexa a data agendada (note com source_id = backlog.id) a cada tarefa do projeto. */
export function attachProjectTaskSchedules(tasks = [], scheduledNotes = []) {
  const bySource = new Map();
  for (const note of scheduledNotes) {
    if (!note.source_id || note.parent_id) continue;
    if (!bySource.has(note.source_id)) bySource.set(note.source_id, note);
  }
  return tasks.map((task) => {
    const scheduled = bySource.get(task.id);
    return {
      ...task,
      scheduled_date: scheduled?.date ?? null,
      scheduled_note_id: scheduled?.id ?? null,
    };
  });
}

/** Aceita YYYY-MM-DD; vazio/null remove a data. */
export function normalizeScheduleDate(value) {
  if (value === null || value === undefined) return null;
  if (typeof value !== "string") {
    throw new Error("date deve ser uma data YYYY-MM-DD (ou vazio/null para remover a data).");
  }
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    throw new Error(
      `date inválida: "${value}". Use YYYY-MM-DD ou vazio/null para remover a data.`,
    );
  }
  const parsed = parseUtcDate(trimmed);
  if (!parsed || formatUtcDate(parsed) !== trimmed) {
    throw new Error(`date inválida: "${value}". Use uma data real no formato YYYY-MM-DD.`);
  }
  return trimmed;
}

/** Resolve uma tarefa do backlog por id ou pelo texto (exato, depois case-insensitive). */
export function resolveBacklogTask(tasks = [], { taskId, text } = {}) {
  if (taskId) {
    const byId = tasks.find((task) => task.id === taskId);
    if (!byId) throw new Error(`Tarefa ${taskId} não encontrada no backlog.`);
    return byId;
  }
  const wanted = typeof text === "string" ? text.trim() : "";
  if (!wanted) throw new Error("Informe task_id ou text (com project_id/project_name) da tarefa.");
  const exact = tasks.filter((task) => String(task.text ?? "").trim() === wanted);
  if (exact.length === 1) return exact[0];
  if (exact.length > 1) {
    throw new Error(
      `Mais de uma tarefa com o texto "${wanted}": ${exact.map((task) => task.id).join(", ")}. Informe task_id.`,
    );
  }
  const folded = wanted.toLocaleLowerCase("pt-BR");
  const loose = tasks.filter(
    (task) => String(task.text ?? "").trim().toLocaleLowerCase("pt-BR") === folded,
  );
  if (loose.length === 1) return loose[0];
  if (loose.length > 1) {
    throw new Error(
      `Mais de uma tarefa parecida com "${wanted}": ${loose.map((task) => task.id).join(", ")}. Informe task_id.`,
    );
  }
  throw new Error(`Nenhuma tarefa com o texto "${wanted}" no projeto.`);
}

/**
 * Notas candidatas a representar o agendamento de uma tarefa: as ligadas por
 * source_id e, como reparo, notas órfãs da mesma pasta/texto (source_id que não
 * aponta para nenhuma tarefa viva do projeto, ex.: tarefa recriada).
 */
export function findProjectTaskScheduleCandidates({ task, liveTaskIds = [], parentNotes = [] }) {
  const taskId = task?.id;
  const projectId = task?.project_id;
  const taskText = String(task?.text ?? "").trim();
  const live = new Set(liveTaskIds);
  const parents = parentNotes.filter(
    (note) => !note.parent_id && (note.project_id === projectId || note.source_id === taskId),
  );
  const linked = parents.filter((note) => note.source_id === taskId);
  const orphans = taskText
    ? parents.filter(
        (note) =>
          note.source_id &&
          note.source_id !== taskId &&
          !live.has(note.source_id) &&
          String(note.text ?? "").trim() === taskText,
      )
    : [];
  return { linked, orphans, candidates: [...linked, ...orphans] };
}

function taskSubtaskCount(task) {
  if (!Array.isArray(task?.subtasks)) return 0;
  return task.subtasks.filter((subtask) => String(subtask?.text ?? "").trim()).length;
}

export function planProjectTaskSchedule({
  task,
  date,
  liveTaskIds = [],
  parentNotes = [],
  childNotes = [],
  newParentId,
  newChildIds = [],
  order = 0,
}) {
  if (!task?.id) throw new Error("Tarefa inválida para agendamento.");
  if (!task.project_id) {
    throw new Error("A tarefa não pertence a um projeto; só tarefas de projeto podem receber data.");
  }
  const targetDate = normalizeScheduleDate(date);
  const { candidates } = findProjectTaskScheduleCandidates({
    task,
    liveTaskIds: [...liveTaskIds, task.id],
    parentNotes,
  });
  const childByParent = new Map();
  for (const child of childNotes) {
    if (!child.parent_id) continue;
    const list = childByParent.get(child.parent_id) ?? [];
    list.push(child);
    childByParent.set(child.parent_id, list);
  }

  if (targetDate === null) {
    const deleteChildIds = [];
    for (const parent of candidates) {
      for (const child of childByParent.get(parent.id) ?? []) deleteChildIds.push(child.id);
    }
    const deleteParentIds = candidates.map((parent) => parent.id);
    return {
      action: deleteParentIds.length ? "clear" : "unchanged",
      task_id: task.id,
      project_id: task.project_id,
      date: null,
      note_id: null,
      children: [],
      relinked_from: null,
      parent_insert: null,
      child_inserts: [],
      parent_update: null,
      child_updates: [],
      delete_parent_ids: deleteParentIds,
      delete_child_ids: deleteChildIds,
    };
  }

  if (candidates.length === 0) {
    if (!newParentId) throw new Error("newParentId é obrigatório para criar o agendamento.");
    const parentInsert = {
      id: newParentId,
      date: targetDate,
      text: task.text ?? "",
      is_checkbox: true,
      completed: Boolean(task.completed),
      completed_at: task.completed_at ?? null,
      parent_id: null,
      project_id: task.project_id,
      source_id: task.id,
      order,
    };
    const childInserts = [];
    let subtaskIndex = 0;
    for (const subtask of Array.isArray(task.subtasks) ? task.subtasks : []) {
      if (!String(subtask?.text ?? "").trim()) continue;
      const childId = newChildIds[subtaskIndex];
      if (!childId) throw new Error("newChildIds insuficientes para as subtarefas da tarefa.");
      childInserts.push({
        id: childId,
        date: targetDate,
        text: subtask.text,
        is_checkbox: true,
        completed: Boolean(subtask.completed),
        completed_at: subtask.completed_at ?? null,
        parent_id: newParentId,
        project_id: task.project_id,
        source_id: null,
        order: order + 1 + subtaskIndex,
      });
      subtaskIndex += 1;
    }
    return {
      action: "create",
      task_id: task.id,
      project_id: task.project_id,
      date: targetDate,
      note_id: newParentId,
      children: childInserts.map((child) => ({ id: child.id, date: child.date })),
      relinked_from: null,
      parent_insert: parentInsert,
      child_inserts: childInserts,
      parent_update: null,
      child_updates: [],
      delete_parent_ids: [],
      delete_child_ids: [],
    };
  }

  const ranked = [...candidates].sort((a, b) => {
    const aLinked = a.source_id === task.id ? 0 : 1;
    const bLinked = b.source_id === task.id ? 0 : 1;
    if (aLinked !== bLinked) return aLinked - bLinked;
    const aSameDate = a.date === targetDate ? 0 : 1;
    const bSameDate = b.date === targetDate ? 0 : 1;
    if (aSameDate !== bSameDate) return aSameDate - bSameDate;
    const byDate = String(a.date ?? "").localeCompare(String(b.date ?? ""));
    if (byDate !== 0) return byDate;
    return String(a.id).localeCompare(String(b.id));
  });
  const keeper = ranked[0];
  const duplicates = ranked.slice(1);
  const adopted = keeper.source_id !== task.id;

  const parentData = {};
  if (keeper.date !== targetDate) parentData.date = targetDate;
  if (keeper.project_id !== task.project_id) parentData.project_id = task.project_id;
  if (keeper.source_id !== task.id) parentData.source_id = task.id;
  const parentUpdate = Object.keys(parentData).length ? { id: keeper.id, data: parentData } : null;

  const keeperChildren = childByParent.get(keeper.id) ?? [];
  const childUpdates = [];
  for (const child of keeperChildren) {
    const data = {};
    if (child.date !== targetDate) data.date = targetDate;
    if (child.project_id !== task.project_id) data.project_id = task.project_id;
    if (Object.keys(data).length) childUpdates.push({ id: child.id, data });
  }

  const deleteParentIds = [];
  const deleteChildIds = [];
  for (const duplicate of duplicates) {
    deleteParentIds.push(duplicate.id);
    for (const child of childByParent.get(duplicate.id) ?? []) deleteChildIds.push(child.id);
  }

  const changed = Boolean(parentUpdate || childUpdates.length || duplicates.length);
  const action = !changed
    ? "unchanged"
    : adopted
      ? "linked"
      : parentUpdate?.data?.date
        ? "moved"
        : "updated";
  return {
    action,
    task_id: task.id,
    project_id: task.project_id,
    date: targetDate,
    note_id: keeper.id,
    children: keeperChildren.map((child) => ({ id: child.id, date: targetDate })),
    relinked_from: adopted ? keeper.source_id : null,
    parent_insert: null,
    child_inserts: [],
    parent_update: parentUpdate,
    child_updates: childUpdates,
    delete_parent_ids: deleteParentIds,
    delete_child_ids: deleteChildIds,
  };
}

export const PROJECT_IMAGE_URL_MAX_LENGTH = 2048;

/** Mesmo critério de `app/shared/utils/validation.ts#sanitizeProjectImageUrl`. */
export function sanitizeProjectImageUrl(value) {
  if (typeof value !== "string") return "";
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > PROJECT_IMAGE_URL_MAX_LENGTH) return "";
  if (/[\s\u0000-\u001f]/.test(trimmed)) return "";
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return "";
    return trimmed;
  } catch {
    return "";
  }
}

function normalizeProjectImageUrl(value) {
  if (value === undefined) return undefined;
  if (value === null) return "";
  if (typeof value !== "string") {
    throw new Error("image_url deve ser uma string com link http(s) ou vazia para remover a foto.");
  }
  const trimmed = value.trim();
  if (!trimmed) return "";
  const safe = sanitizeProjectImageUrl(trimmed);
  if (!safe) {
    throw new Error(
      `image_url inválida. Use um link http(s) de até ${PROJECT_IMAGE_URL_MAX_LENGTH} caracteres, ` +
        "sem espaços, ou string vazia para remover a foto.",
    );
  }
  return safe;
}

function normalizeProjectColor(value) {
  if (value === undefined) return undefined;
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0 || value > 5) {
    throw new Error("color deve ser um inteiro de 0 a 5.");
  }
  return value;
}

function buildProjectFields(args = {}, { requireName = false } = {}) {
  const data = {};
  if (args.name !== undefined) {
    if (typeof args.name !== "string" || !args.name.trim()) {
      throw new Error("name deve ser um texto não vazio.");
    }
    data.name = args.name.trim();
  } else if (requireName) {
    throw new Error("name é obrigatório.");
  }
  if (args.description !== undefined) {
    if (typeof args.description !== "string") throw new Error("description deve ser texto.");
    data.description = args.description;
  }
  if (args.area !== undefined) {
    if (typeof args.area !== "string") throw new Error("area deve ser texto.");
    data.area = args.area;
  }
  const color = normalizeProjectColor(args.color);
  if (color !== undefined) data.color = color;
  const imageUrl = normalizeProjectImageUrl(args.image_url);
  if (imageUrl !== undefined) data.image_url = imageUrl;
  if (args.archived !== undefined) {
    if (typeof args.archived !== "boolean") throw new Error("archived deve ser boolean.");
    data.archived = args.archived;
  }
  if (args.order !== undefined) {
    if (typeof args.order !== "number" || !Number.isFinite(args.order)) {
      throw new Error("order deve ser um número.");
    }
    data.order = args.order;
  }
  return data;
}

export function buildSearchOr(columns, query) {
  const term = String(query ?? "")
    .replace(/[\u0000-\u001f]+/g, " ")
    .trim();
  return `(${columns.map((column) => `${column}.ilike.${pq(`*${term}*`)}`).join(",")})`;
}

// ─────────────────────────────────────────────────────────────── utilidades

export function todayLocal() {
  const d = new Date();
  const tz = process.env.AGENDA_TZ || "America/Sao_Paulo";
  try {
    return new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(d);
  } catch {
    return d.toISOString().slice(0, 10);
  }
}

function requireConfig() {
  if (!SUPABASE_URL || !SERVICE_ROLE) {
    throw new Error(
      "Config ausente: defina SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY em " +
        `${path.join(PROJECT_ROOT, ".env")} (Supabase > Project Settings > API > service_role).`,
    );
  }
}

function authHeaders(extra = {}) {
  requireConfig();
  const headers = {
    apikey: SERVICE_ROLE,
    "Content-Type": "application/json",
    ...extra,
  };
  // Chaves legadas (anon/service_role) são JWTs e vão também no Authorization.
  // Chaves novas (sb_secret_/sb_publishable_) autenticam só pelo header apikey.
  if (SERVICE_ROLE.startsWith("eyJ")) headers.Authorization = `Bearer ${SERVICE_ROLE}`;
  return headers;
}

export function tableDef(table) {
  const def = TABLES[table];
  if (!def) {
    throw new Error(`Tabela inválida: ${table}. Use uma de: ${TABLE_NAMES.join(", ")}.`);
  }
  return def;
}

export function assertColumns(table, obj, mode) {
  const def = tableDef(table);
  const allowed = mode === "write" ? def.writable : def.columns;
  for (const key of Object.keys(obj)) {
    if (!allowed.includes(key)) {
      throw new Error(
        `Coluna "${key}" não permitida em ${table} (${mode}). Permitidas: ${allowed.join(", ")}.`,
      );
    }
  }
}

function pq(value) {
  return `"${String(value).replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
}

export function encodeFilter(column, value) {
  if (value === null) return `${column}=is.null`;
  if (value === undefined) return null;
  if (Array.isArray(value)) {
    if (value.length === 0) return `${column}=in.()`;
    return `${column}=in.(${value.map(pq).join(",")})`;
  }
  if (typeof value === "object") {
    const op = String(value.op || "eq");
    const allowed = ["eq", "neq", "gt", "gte", "lt", "lte", "like", "ilike", "is"];
    if (!allowed.includes(op)) throw new Error(`Operador inválido: ${op}`);
    if (op === "is") return `${column}=is.${value.value}`;
    // Sem aspas: PostgREST não casa uuid/data com valor entre aspas.
    return `${column}=${op}.${value.value}`;
  }
  if (typeof value === "boolean" || typeof value === "number") {
    return `${column}=eq.${value}`;
  }
  return `${column}=eq.${value}`;
}

export function buildQuery(table, { filters = {}, limit, offset, order, select = "*" } = {}) {
  const def = tableDef(table);
  const params = new URLSearchParams();
  params.set("select", select);

  for (const [column, value] of Object.entries(filters)) {
    if (!def.columns.includes(column)) {
      throw new Error(`Filtro inválido: "${column}" não existe em ${table}.`);
    }
    const encoded = encodeFilter(column, value);
    if (encoded) {
      const eq = encoded.indexOf("=");
      params.append(encoded.slice(0, eq), encoded.slice(eq + 1));
    }
  }

  if (order) {
    params.set("order", order);
  }
  if (typeof limit === "number") params.set("limit", String(Math.min(Math.max(limit, 1), 500)));
  if (typeof offset === "number" && offset > 0) params.set("offset", String(offset));
  return params;
}

async function rest(table, { method = "GET", query, body, prefer, head = false } = {}) {
  requireConfig();
  const url = new URL(`/rest/v1/${table}`, SUPABASE_URL);
  if (query instanceof URLSearchParams) {
    for (const [k, v] of query.entries()) url.searchParams.append(k, v);
  }
  const headers = authHeaders(prefer ? { Prefer: prefer } : {});
  const resp = await fetch(url, {
    method: head ? "HEAD" : method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  if (!resp.ok) {
    const text = await resp.text();
    throw new Error(`Supabase ${resp.status} em ${table}: ${text.slice(0, 600)}`);
  }
  if (head) return null;
  if (resp.status === 204) return null;
  const text = await resp.text();
  return text ? JSON.parse(text) : null;
}

/**
 * Escrita com fallback para `routines.order`: enquanto a migracao da coluna
 * nao estiver aplicada em producao, repete sem `order` quando o erro cita a coluna.
 */
export async function restWrite(table, options) {
  try {
    return await rest(table, options);
  } catch (error) {
    const hasOrder =
      options?.body &&
      typeof options.body === "object" &&
      !Array.isArray(options.body) &&
      "order" in options.body;
    if (table === "routines" && hasOrder && /\border\b/i.test(error.message)) {
      const { order: _order, ...body } = options.body;
      return rest(table, { ...options, body });
    }
    throw error;
  }
}

let cachedUserId = null;

async function resolveUserId() {
  if (ENV_USER_ID) return ENV_USER_ID;
  if (cachedUserId) return cachedUserId;

  const candidates = new Set();
  for (const table of [
    "profiles",
    "notes",
    "routines",
    "backlog",
    "pages",
    "projects",
  ]) {
    const select = table === "profiles" ? "id" : "user_id";
    const rows = await rest(table, {
      method: "GET",
      query: buildQuery(table, { select, limit: 100 }),
    });
    for (const row of rows || []) {
      const id = row.id || row.user_id;
      if (id) candidates.add(id);
    }
    if (candidates.size > 1) break;
  }

  if (candidates.size === 0) {
    throw new Error(
      "Nenhum usuário encontrado na base. Faça login no app ao menos uma vez ou defina AGENDA_USER_ID no .env.",
    );
  }
  if (candidates.size > 1) {
    throw new Error(
      `Múltiplos usuários na base (${[...candidates].join(", ")}). ` +
        "Defina AGENDA_USER_ID no .env para escolher qual usar.",
    );
  }
  cachedUserId = [...candidates][0];
  return cachedUserId;
}

async function scopedFilters(table, filters = {}, allUsers = false) {
  const def = tableDef(table);
  if (!def.userScoped || allUsers) return filters;
  const userId = await resolveUserId();
  return { ...filters, user_id: userId };
}

async function countRows(table, filters = {}) {
  const url = new URL(`/rest/v1/${table}`, SUPABASE_URL);
  for (const [k, v] of buildQuery(table, { filters, select: "id", limit: 1 }).entries()) {
    url.searchParams.append(k, v);
  }
  const resp = await fetch(url, {
    method: "HEAD",
    headers: authHeaders({ Prefer: "count=exact" }),
  });
  if (!resp.ok) return null;
  const range = resp.headers.get("content-range");
  if (!range) return null;
  const total = range.split("/")[1];
  return total === "*" ? 0 : Number(total);
}

const SERVERLESS = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);

function appendLog(entry) {
  const line = JSON.stringify({ ts: new Date().toISOString(), ...entry });
  try {
    if (SERVERLESS) {
      // Função serverless não tem disco persistente: vai para os logs da Vercel.
      console.error(`[agenda-mcp] ${line}`);
      return;
    }
    fs.mkdirSync(path.dirname(LOG_FILE), { recursive: true });
    fs.appendFileSync(LOG_FILE, line + "\n");
  } catch {
    // log nunca deve derrubar a ferramenta
  }
}

function requireWrite(confirm) {
  if (READ_ONLY) {
    throw new Error("Modo somente leitura ativo (AGENDA_READ_ONLY=true). Escrita bloqueada.");
  }
  if (confirm !== true) {
    throw new Error(
      "Confirmação necessária: repita a chamada com confirm=true. " +
        "Antes disso, mostre ao usuário exatamente o que será criado/alterado/excluído.",
    );
  }
}

async function fetchScopedProject(args = {}) {
  if (!args.id && !args.project_name) {
    throw new Error("Informe id ou project_name do projeto.");
  }
  const filter = args.id ? { id: args.id } : { name: args.project_name };
  const rows = await rest("projects", {
    method: "GET",
    query: buildQuery("projects", {
      filters: await scopedFilters("projects", filter),
      limit: 1,
    }),
  });
  if (!rows || rows.length === 0) {
    throw new Error(`Projeto não encontrado: ${args.id || args.project_name}`);
  }
  return rows[0];
}

async function patchProject(project, data) {
  const rows = await restWrite("projects", {
    method: "PATCH",
    query: buildQuery("projects", { filters: { id: project.id } }),
    body: { ...data, updated_at: new Date().toISOString() },
    prefer: "return=representation",
  });
  if (!rows || rows.length === 0) {
    throw new Error(`Registro ${project.id} não encontrado em projects.`);
  }
  return rows[0];
}

const STATS_PRESET_DAYS = { "30d": 30, "3m": 91, "6m": 183, "12m": 365 };
const STATS_GRANULARITIES = ["day", "week", "month"];
const STATS_PRESETS = ["30d", "3m", "6m", "12m", "all"];
const STATS_MONTH_LABELS = [
  "jan", "fev", "mar", "abr", "mai", "jun",
  "jul", "ago", "set", "out", "nov", "dez",
];
const STATS_WEEKDAY_LABELS = [
  "domingo", "segunda", "terca", "quarta", "quinta", "sexta", "sabado",
];
const MAIN_MOON_PHASES = ["nova", "crescente", "cheia", "minguante"];
const MAIN_MOON_PHASE_META = {
  nova: { name: "Lua Nova", label: "Nova", emoji: "🌑" },
  crescente: { name: "Quarto Crescente", label: "Cresc.", emoji: "🌓" },
  cheia: { name: "Lua Cheia", label: "Cheia", emoji: "🌕" },
  minguante: { name: "Quarto Minguante", label: "Mingu.", emoji: "🌗" },
};
const MAIN_PHASE_BY_STAGE = {
  new: "nova",
  "waxing-crescent": "crescente",
  "first-quarter": "crescente",
  "waxing-gibbous": "crescente",
  full: "cheia",
  "waning-gibbous": "minguante",
  "last-quarter": "minguante",
  "waning-crescent": "minguante",
};
const MOON_PHASE_SHARE = 0.25;
const MOON_PHASE_HALF = MOON_PHASE_SHARE / 2;
const MOON_INTERMEDIATE_SHARE = (0.5 - MOON_PHASE_SHARE) / 3;
const MOON_WAXING_STAGES = ["waxing-crescent", "first-quarter", "waxing-gibbous"];
const MOON_WANING_STAGES = ["waning-gibbous", "last-quarter", "waning-crescent"];

function moonIntermediateStage(stages, offset) {
  const index = Math.floor(offset / MOON_INTERMEDIATE_SHARE);
  return stages[Math.min(Math.max(index, 0), stages.length - 1)];
}

/** Mesmo `stageFromFraction` de `app/shared/utils/lunarUtils.ts`. */
export function moonStageFromFraction(fraction) {
  if (fraction == null) return "new";
  const wrapped = ((fraction % 1) + 1) % 1;
  if (wrapped < MOON_PHASE_HALF || wrapped >= 1 - MOON_PHASE_HALF) return "new";
  if (wrapped < 0.5 - MOON_PHASE_HALF) {
    return moonIntermediateStage(MOON_WAXING_STAGES, wrapped - MOON_PHASE_HALF);
  }
  if (wrapped < 0.5 + MOON_PHASE_HALF) return "full";
  return moonIntermediateStage(
    MOON_WANING_STAGES,
    wrapped - 0.5 - MOON_PHASE_HALF,
  );
}

const moonPhaseByDateCache = new Map();

/** Fase principal (nova/crescente/cheia/minguante) para uma data YYYY-MM-DD. */
export function mainMoonPhaseForDate(dateStr) {
  const cached = moonPhaseByDateCache.get(dateStr);
  if (cached) return cached;
  // Meio-dia em America/Sao_Paulo (UTC-3), igual a `localNoonUtc` do app.
  const isoDate = String(dateStr).replace(/\//g, "-");
  const noon = new Date(new Date(`${isoDate}T12:00:00Z`).getTime() + 3 * 3_600_000);
  const angle = Astronomy.MoonPhase(noon);
  const stage = moonStageFromFraction(angle / 360);
  const phase = MAIN_PHASE_BY_STAGE[stage] ?? "nova";
  moonPhaseByDateCache.set(dateStr, phase);
  return phase;
}
const STATS_STOPWORDS = new Set([
  "a", "as", "o", "os", "um", "uma", "uns", "umas",
  "de", "da", "das", "do", "dos", "e", "ou",
  "em", "no", "na", "nos", "nas", "por", "para", "pra", "pro",
  "com", "sem", "sob", "sobre", "ao", "aos",
  "que", "se", "ja", "nao", "sim",
  "meu", "minha", "meus", "minhas", "seu", "sua", "seus", "suas",
  "teu", "tua", "ele", "ela", "eles", "elas", "eu", "tu", "voce", "voces",
  "lhe", "lhes", "me", "te",
  "tem", "ter", "foi", "ser", "sao", "esta", "estao",
  "esse", "essa", "esses", "essas", "este", "isto", "isso", "aquilo",
  "aqui", "ali", "la", "mais", "menos", "muito", "pouco", "bem", "mal",
  "tambem", "tbm", "cada", "todo", "toda", "todos", "todas",
  "quando", "onde", "como", "qual", "quais", "mas", "pois", "entao",
  "ate", "entre", "depois", "antes", "durante", "ainda", "so",
  "dia", "dias", "hoje", "amanha", "ontem", "fazer", "feito",
]);

function statsPad(value) {
  return String(value).padStart(2, "0");
}

function parseUtcDate(dateStr) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr ?? ""));
  if (!match) return null;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12));
  return Number.isNaN(date.getTime()) ? null : date;
}

function formatUtcDate(date) {
  return `${date.getUTCFullYear()}-${statsPad(date.getUTCMonth() + 1)}-${statsPad(date.getUTCDate())}`;
}

function addDaysStr(dateStr, days) {
  const date = parseUtcDate(dateStr);
  date.setUTCDate(date.getUTCDate() + days);
  return formatUtcDate(date);
}

function startOfWeekUtc(date) {
  const start = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 12));
  const diff = (start.getUTCDay() + 6) % 7;
  start.setUTCDate(start.getUTCDate() - diff);
  return start;
}

function daysBetweenInclusive(startDate, endDate) {
  const start = parseUtcDate(startDate);
  const end = parseUtcDate(endDate);
  if (!start || !end) return 0;
  return Math.max(0, Math.round((end.getTime() - start.getTime()) / 86_400_000) + 1);
}

function eachDateStr(startDate, endDate, callback) {
  const end = parseUtcDate(endDate);
  let cursor = parseUtcDate(startDate);
  while (cursor && cursor <= end) {
    callback(formatUtcDate(cursor));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
}

export function resolveStatsWindow({
  preset = "30d",
  offset = 0,
  startDate,
  endDate,
  today = todayLocal(),
} = {}) {
  if (!STATS_PRESETS.includes(preset)) {
    throw new Error(`preset inválido: ${preset}. Use um de: ${STATS_PRESETS.join(", ")}.`);
  }
  if (!Number.isInteger(offset) || offset < 0) {
    throw new Error("offset deve ser um inteiro >= 0.");
  }
  if (startDate !== undefined || endDate !== undefined) {
    const end = endDate ?? today;
    const start = startDate ?? null;
    if (!parseUtcDate(end)) throw new Error("end_date deve ser YYYY-MM-DD.");
    if (start !== null && !parseUtcDate(start)) throw new Error("start_date deve ser YYYY-MM-DD.");
    if (start !== null && start > end) throw new Error("start_date deve ser <= end_date.");
    return { preset: "custom", startDate: start, endDate: end };
  }
  if (preset === "all") {
    return { preset, startDate: null, endDate: today };
  }
  const windowDays = STATS_PRESET_DAYS[preset];
  const anchor = parseUtcDate(today);
  const end = new Date(anchor);
  end.setUTCDate(end.getUTCDate() - offset * windowDays);
  const start = new Date(end);
  start.setUTCDate(start.getUTCDate() - (windowDays - 1));
  return {
    preset,
    startDate: formatUtcDate(start),
    endDate: formatUtcDate(end),
  };
}

export function buildStatsBuckets(granularity, startDate, endDate) {
  const start = parseUtcDate(startDate);
  const end = parseUtcDate(endDate);
  const buckets = [];

  if (granularity === "day") {
    let cursor = new Date(start);
    while (cursor <= end) {
      buckets.push({
        key: formatUtcDate(cursor),
        label: `${statsPad(cursor.getUTCDate())}/${statsPad(cursor.getUTCMonth() + 1)}`,
      });
      cursor = new Date(cursor);
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
    return buckets;
  }

  if (granularity === "week") {
    let cursor = startOfWeekUtc(start);
    while (cursor <= end) {
      buckets.push({
        key: formatUtcDate(cursor),
        label: `${statsPad(cursor.getUTCDate())}/${statsPad(cursor.getUTCMonth() + 1)}`,
      });
      cursor = new Date(cursor);
      cursor.setUTCDate(cursor.getUTCDate() + 7);
    }
    return buckets;
  }

  let cursor = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 1, 12));
  const endMonth = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), 1, 12));
  while (cursor <= endMonth) {
    buckets.push({
      key: `${cursor.getUTCFullYear()}-${statsPad(cursor.getUTCMonth() + 1)}`,
      label: `${STATS_MONTH_LABELS[cursor.getUTCMonth()]} ${String(cursor.getUTCFullYear()).slice(2)}`,
    });
    cursor = new Date(cursor);
    cursor.setUTCMonth(cursor.getUTCMonth() + 1);
  }
  return buckets;
}

function resolveStatsGranularity(requested, preset, startDate, endDate) {
  let granularity = requested;
  if (!granularity) {
    if (preset === "30d") granularity = "day";
    else if (preset === "3m" || preset === "6m") granularity = "week";
    else if (preset === "12m" || preset === "all") granularity = "month";
    else {
      const days = daysBetweenInclusive(startDate, endDate);
      granularity = days <= 62 ? "day" : days <= 400 ? "week" : "month";
    }
  }
  if (!STATS_GRANULARITIES.includes(granularity)) {
    throw new Error(
      `granularity inválida: ${granularity}. Use uma de: ${STATS_GRANULARITIES.join(", ")}.`,
    );
  }
  const startIndex = STATS_GRANULARITIES.indexOf(granularity);
  for (let i = startIndex; i < STATS_GRANULARITIES.length; i += 1) {
    if (buildStatsBuckets(STATS_GRANULARITIES[i], startDate, endDate).length <= 120) {
      return STATS_GRANULARITIES[i];
    }
  }
  return "month";
}

function bucketKeyForDate(dateStr, granularity) {
  if (granularity === "day") return dateStr;
  if (granularity === "month") return dateStr.slice(0, 7);
  return formatUtcDate(startOfWeekUtc(parseUtcDate(dateStr)));
}

function statsTokenize(text) {
  return String(text ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((word) => word.length >= 3 && !STATS_STOPWORDS.has(word));
}

function normalizeAccountText(text) {
  return String(text ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function mapRoutineForStats(row) {
  const cfg =
    row.frequency_config && typeof row.frequency_config === "object"
      ? row.frequency_config
      : {};
  const phase = cfg.moonPhase ?? cfg.moon_phase;
  return {
    id: row.id,
    text: row.text ?? "",
    type: row.type ?? "daily",
    startDate: row.start_date ?? row.startDate ?? undefined,
    days: Array.isArray(cfg.days) ? cfg.days : undefined,
    weekInterval: typeof cfg.weekInterval === "number" ? cfg.weekInterval : undefined,
    monthlyDay: typeof cfg.monthlyDay === "number" ? cfg.monthlyDay : undefined,
    monthDays: Array.isArray(cfg.monthDays) ? cfg.monthDays : undefined,
    lastDayOfMonth: cfg.lastDayOfMonth === true,
    moonPhase: typeof phase === "string" ? phase : undefined,
    subtasks: Array.isArray(row.subtasks)
      ? row.subtasks
      : Array.isArray(cfg.subtasks)
        ? cfg.subtasks
        : [],
  };
}

function isRoutineActiveOn(routine, dateStr) {
  return !routine.startDate || dateStr >= routine.startDate;
}

function isLastDayOfMonthUtc(dateStr) {
  return parseUtcDate(addDaysStr(dateStr, 1)).getUTCDate() === 1;
}

function matchesRoutineDate(routine, dateStr) {
  if (!isRoutineActiveOn(routine, dateStr)) return false;
  const date = parseUtcDate(dateStr);

  if (routine.type === "daily") {
    return routine.days?.includes(date.getUTCDay()) ?? false;
  }

  const start = parseUtcDate(routine.startDate || "2026-01-01");
  const diffDays = Math.round((date.getTime() - start.getTime()) / 86_400_000);
  const weekIndex = Math.floor(diffDays / 7);
  const weekdays =
    routine.days && routine.days.length > 0 ? routine.days : [start.getUTCDay()];

  if (routine.type === "weekly") {
    const interval =
      routine.weekInterval && routine.weekInterval > 0 ? routine.weekInterval : 1;
    return weekIndex % interval === 0 && weekdays.includes(date.getUTCDay());
  }
  if (routine.type === "biweekly") {
    return weekIndex % 2 === 0 && weekdays.includes(date.getUTCDay());
  }
  if (routine.type === "monthly") {
    if (routine.lastDayOfMonth && isLastDayOfMonthUtc(dateStr)) return true;
    const monthDays =
      routine.monthDays && routine.monthDays.length > 0
        ? routine.monthDays
        : routine.monthlyDay
          ? [routine.monthlyDay]
          : [];
    return monthDays.includes(date.getUTCDate());
  }
  return false;
}

function countExpectedRoutineOccurrences(routine, startDate, endDate) {
  if (routine.type === "lunar") return null;
  let total = 0;
  eachDateStr(startDate, endDate, (dateStr) => {
    if (matchesRoutineDate(routine, dateStr)) total += 1;
  });
  return total;
}

function weekdayObject(points) {
  const result = {};
  STATS_WEEKDAY_LABELS.forEach((label, index) => {
    result[label] = points[index] ?? 0;
  });
  return result;
}

function normalizeMoodRows(dayMoods = [], history = []) {
  const moods = dayMoods.map((row) => ({
    id: row.id,
    date: row.date,
    emoji: row.emoji ?? "",
    note: row.note ?? "",
    updated_at: row.updated_at ?? row.updatedAt ?? "",
  }));
  const historyRows = history.map((row) => ({
    id: row.id,
    date: row.date,
    emoji: row.emoji ?? "",
    note: row.note ?? "",
    selected_at: row.selected_at ?? row.selectedAt ?? "",
  }));

  const byId = new Map();
  for (const entry of historyRows) byId.set(entry.id, entry);
  for (const day of moods) {
    const alreadyTracked = historyRows.some(
      (entry) => entry.date === day.date && entry.emoji === day.emoji,
    );
    if (alreadyTracked) continue;
    const syntheticId = `current-${day.id}`;
    if (byId.has(syntheticId)) continue;
    byId.set(syntheticId, {
      id: syntheticId,
      date: day.date,
      emoji: day.emoji,
      note: day.note,
      selected_at: day.updated_at || `${day.date}T12:00:00.000Z`,
    });
  }
  return {
    dayMoods: moods,
    timeline: [...byId.values()].sort((a, b) => {
      if (b.selected_at !== a.selected_at) return b.selected_at < a.selected_at ? -1 : 1;
      return a.date < b.date ? -1 : a.date > b.date ? 1 : 0;
    }),
  };
}

export function computeAgendaStats({
  notes = [],
  routines = [],
  dayMoods = [],
  dayMoodHistory = [],
  preset = "30d",
  offset = 0,
  granularity,
  startDate,
  endDate,
  today = todayLocal(),
} = {}) {
  const window = resolveStatsWindow({ preset, offset, startDate, endDate, today });
  const effectivePreset = window.preset;
  const inWindow = (date) => {
    if (!date) return false;
    if (window.startDate && date < window.startDate) return false;
    return date <= window.endDate;
  };

  const normalizedNotes = notes.map((note) => ({
    id: note.id,
    date: note.date,
    text: note.text ?? "",
    is_checkbox: note.is_checkbox ?? note.isCheckbox ?? false,
    completed: note.completed === true,
    routine_id: note.routine_id ?? note.routineId ?? null,
    parent_id: note.parent_id ?? note.parentId ?? null,
  }));

  const allDates = [
    ...normalizedNotes.map((note) => note.date),
    ...dayMoods.map((mood) => mood.date),
    ...dayMoodHistory.map((entry) => entry.date),
  ].filter((date) => /^\d{4}-\d{2}-\d{2}$/.test(String(date)));
  const minDate = allDates.length > 0 ? allDates.sort()[0] : null;
  const resolvedStartDate = window.startDate ?? minDate ?? window.endDate;

  const effectiveGranularity = resolveStatsGranularity(
    granularity,
    effectivePreset,
    resolvedStartDate,
    window.endDate,
  );
  const buckets = buildStatsBuckets(effectiveGranularity, resolvedStartDate, window.endDate);

  const notesInWindow = normalizedNotes.filter(
    (note) => inWindow(note.date) && note.date >= resolvedStartDate,
  );
  const taskNotes = notesInWindow.filter(
    (note) => note.is_checkbox && !note.routine_id,
  );
  const routineNotes = notesInWindow.filter(
    (note) => note.is_checkbox && note.routine_id,
  );

  const bucketMap = new Map(
    buckets.map((bucket) => [bucket.key, { ...bucket, total: 0, completed: 0 }]),
  );
  const completedByWeekday = new Array(7).fill(0);
  for (const note of taskNotes) {
    const bucket = bucketMap.get(bucketKeyForDate(note.date, effectiveGranularity));
    if (bucket) {
      bucket.total += 1;
      if (note.completed) bucket.completed += 1;
    }
    if (note.completed) {
      completedByWeekday[parseUtcDate(note.date).getUTCDay()] += 1;
    }
  }
  const taskBuckets = buckets.map((bucket) => {
    const entry = bucketMap.get(bucket.key);
    return {
      key: entry.key,
      label: entry.label,
      total: entry.total,
      completed: entry.completed,
      completion_rate: entry.total > 0 ? entry.completed / entry.total : null,
    };
  });
  const tasksCompleted = taskNotes.filter((note) => note.completed).length;

  const wordCounts = new Map();
  for (const note of taskNotes) {
    for (const word of statsTokenize(note.text)) {
      wordCounts.set(word, (wordCounts.get(word) ?? 0) + 1);
    }
  }
  const sortedWords = [...wordCounts.entries()]
    .map(([word, count]) => ({ word, count }))
    .sort((a, b) => b.count - a.count || a.word.localeCompare(b.word));
  const topWords = sortedWords.slice(0, 12);

  const completedByMoonPhase = Object.fromEntries(
    MAIN_MOON_PHASES.map((phase) => [phase, 0]),
  );
  const moonWordCounts = new Map(
    MAIN_MOON_PHASES.map((phase) => [phase, new Map()]),
  );
  for (const note of taskNotes) {
    const phase = mainMoonPhaseForDate(note.date);
    if (note.completed) completedByMoonPhase[phase] += 1;
    const counts = moonWordCounts.get(phase);
    if (!counts) continue;
    for (const word of statsTokenize(note.text)) {
      counts.set(word, (counts.get(word) ?? 0) + 1);
    }
  }
  const moonProductivity = MAIN_MOON_PHASES.map((phase) => {
    const meta = MAIN_MOON_PHASE_META[phase];
    return {
      phase,
      label: meta.label,
      name: meta.name,
      emoji: meta.emoji,
      completed: completedByMoonPhase[phase] ?? 0,
    };
  });
  const moonWordsByPhase = MAIN_MOON_PHASES.map((phase) => {
    const meta = MAIN_MOON_PHASE_META[phase];
    return {
      phase,
      label: meta.label,
      name: meta.name,
      emoji: meta.emoji,
      words: [...(moonWordCounts.get(phase) ?? new Map()).entries()]
        .map(([word, count]) => ({ word, count }))
        .sort((a, b) => b.count - a.count || a.word.localeCompare(b.word))
        .slice(0, 20),
    };
  }).filter((group) => group.words.length > 0);
  const moonAllWords = sortedWords.slice(0, 20);

  const routineDomains = routines.map(mapRoutineForStats);
  const routinesById = new Map(routineDomains.map((routine) => [routine.id, routine]));
  const completedParentByRoutine = new Map();
  const completedSubtaskByRoutine = new Map();
  const weekdayParentByRoutine = new Map();
  const weekdaySubtaskByRoutine = new Map();
  const subtaskAggByKey = new Map();
  const subtaskLabelsByRoutine = new Map();
  for (const routine of routineDomains) {
    const labels = new Map();
    for (const subtask of routine.subtasks ?? []) {
      const text = String(subtask?.text ?? "").trim();
      const key = normalizeAccountText(text);
      if (!key || labels.has(key)) continue;
      labels.set(key, text);
    }
    subtaskLabelsByRoutine.set(routine.id, labels);
  }

  for (const note of routineNotes) {
    if (!note.completed) continue;
    const routine = routinesById.get(note.routine_id);
    if (!routine || !isRoutineActiveOn(routine, note.date)) continue;
    const weekday = parseUtcDate(note.date).getUTCDay();
    if (note.parent_id) {
      completedSubtaskByRoutine.set(
        routine.id,
        (completedSubtaskByRoutine.get(routine.id) ?? 0) + 1,
      );
      let points = weekdaySubtaskByRoutine.get(routine.id);
      if (!points) {
        points = new Array(7).fill(0);
        weekdaySubtaskByRoutine.set(routine.id, points);
      }
      points[weekday] += 1;

      const subtaskKey = normalizeAccountText(note.text.trim());
      if (subtaskKey) {
        const key = `${routine.id}::${subtaskKey}`;
        let subtaskEntry = subtaskAggByKey.get(key);
        if (!subtaskEntry) {
          subtaskEntry = {
            routine_id: routine.id,
            routine_text: routine.text,
            text: subtaskLabelsByRoutine.get(routine.id)?.get(subtaskKey) ?? note.text.trim(),
            total: 0,
            points: new Array(7).fill(0),
          };
          subtaskAggByKey.set(key, subtaskEntry);
        }
        subtaskEntry.total += 1;
        subtaskEntry.points[weekday] += 1;
      }
    } else {
      completedParentByRoutine.set(
        routine.id,
        (completedParentByRoutine.get(routine.id) ?? 0) + 1,
      );
      let points = weekdayParentByRoutine.get(routine.id);
      if (!points) {
        points = new Array(7).fill(0);
        weekdayParentByRoutine.set(routine.id, points);
      }
      points[weekday] += 1;
    }
  }

  const routineStats = [];
  for (const routine of routineDomains) {
    if (routine.startDate && routine.startDate > window.endDate) continue;
    const completed = completedParentByRoutine.get(routine.id) ?? 0;
    const subtaskCompleted = completedSubtaskByRoutine.get(routine.id) ?? 0;
    const expected = countExpectedRoutineOccurrences(
      routine,
      resolvedStartDate,
      window.endDate,
    );
    const subtaskTemplateCount = routine.subtasks?.length ?? 0;
    const subtaskExpected =
      expected !== null && subtaskTemplateCount > 0
        ? expected * subtaskTemplateCount
        : null;
    routineStats.push({
      routine_id: routine.id,
      text: routine.text,
      type: routine.type,
      completed,
      expected,
      rate: expected && expected > 0 ? completed / expected : null,
      subtask_completed: subtaskCompleted,
      subtask_expected: subtaskExpected,
      subtask_rate:
        subtaskExpected && subtaskExpected > 0
          ? subtaskCompleted / subtaskExpected
          : null,
      completed_by_weekday: weekdayObject(
        weekdayParentByRoutine.get(routine.id) ?? new Array(7).fill(0),
      ),
      subtask_completed_by_weekday: weekdayObject(
        weekdaySubtaskByRoutine.get(routine.id) ?? new Array(7).fill(0),
      ),
    });
  }
  routineStats.sort((a, b) => {
    const rateA = a.rate ?? -1;
    const rateB = b.rate ?? -1;
    if (rateB !== rateA) return rateB - rateA;
    return b.completed - a.completed;
  });

  const routineSubtasks = [...subtaskAggByKey.values()]
    .sort(
      (a, b) =>
        b.total - a.total ||
        a.routine_text.localeCompare(b.routine_text) ||
        a.text.localeCompare(b.text),
    )
    .slice(0, 40)
    .map((entry) => ({
      routine_id: entry.routine_id,
      routine_text: entry.routine_text,
      text: entry.text,
      total: entry.total,
      completed_by_weekday: weekdayObject(entry.points),
    }));

  const moodData = normalizeMoodRows(dayMoods, dayMoodHistory);
  const moodTimeline = moodData.timeline.filter((entry) => {
    if (window.startDate && entry.date < window.startDate) return false;
    return entry.date <= window.endDate;
  });
  const moodNotesInWindow = moodData.dayMoods.filter((day) => {
    if (window.startDate && day.date < window.startDate) return false;
    return day.date <= window.endDate;
  });
  const frequencyByEmoji = new Map();
  for (const entry of moodTimeline) {
    if (!entry.emoji) continue;
    let item = frequencyByEmoji.get(entry.emoji);
    if (!item) {
      item = {
        emoji: entry.emoji,
        count: 0,
        dates: new Set(),
        firstSelectedAt: entry.selected_at,
        lastSelectedAt: entry.selected_at,
      };
      frequencyByEmoji.set(entry.emoji, item);
    }
    item.count += 1;
    item.dates.add(entry.date);
    if (entry.selected_at < item.firstSelectedAt) item.firstSelectedAt = entry.selected_at;
    if (entry.selected_at > item.lastSelectedAt) item.lastSelectedAt = entry.selected_at;
  }
  const moodFrequency = [...frequencyByEmoji.values()]
    .map((item) => ({
      emoji: item.emoji,
      count: item.count,
      days: item.dates.size,
      first_selected_at: item.firstSelectedAt,
      last_selected_at: item.lastSelectedAt,
    }))
    .sort((a, b) => b.count - a.count || a.emoji.localeCompare(b.emoji))
    .slice(0, 20);

  const daysWithNote = new Set(
    moodNotesInWindow
      .filter((day) => String(day.note).trim().length > 0)
      .map((day) => day.date),
  );
  const moodByMonth = new Map();
  for (const entry of moodTimeline) {
    if (!entry.emoji || entry.date.length < 7) continue;
    const month = entry.date.slice(0, 7);
    const counts = moodByMonth.get(month) ?? {};
    counts[entry.emoji] = (counts[entry.emoji] ?? 0) + 1;
    moodByMonth.set(month, counts);
  }
  const daysInWindow = daysBetweenInclusive(resolvedStartDate, window.endDate);
  const moodSummary = {
    total_selections: moodTimeline.length,
    days_with_emoji: new Set(moodTimeline.map((entry) => entry.date)).size,
    unique_emojis: new Set(moodTimeline.map((entry) => entry.emoji).filter(Boolean)).size,
    note_rate: daysInWindow > 0 ? Math.min(1, daysWithNote.size / daysInWindow) : 0,
    frequency: moodFrequency,
    notes: moodNotesInWindow
      .filter((day) => String(day.note).trim().length > 0)
      .map((day) => ({
        date: day.date,
        emoji: day.emoji,
        note: String(day.note).trim(),
      }))
      .sort((a, b) => (a.date < b.date ? 1 : -1)),
    by_month: [...moodByMonth.entries()]
      .map(([month, counts]) => ({ month, emojis: counts }))
      .sort((a, b) => (a.month < b.month ? 1 : -1)),
  };

  return {
    generated_at: new Date().toISOString(),
    today,
    period: {
      preset: effectivePreset,
      offset,
      start_date: resolvedStartDate,
      end_date: window.endDate,
      granularity: effectiveGranularity,
      days_in_range: daysInWindow,
    },
    tasks: {
      total_created: taskNotes.length,
      total_completed: tasksCompleted,
      completion_rate: taskNotes.length > 0 ? tasksCompleted / taskNotes.length : null,
      by_bucket: taskBuckets,
      completed_by_weekday: weekdayObject(completedByWeekday),
      top_words: topWords,
    },
    routines: routineStats,
    routine_subtasks: routineSubtasks,
    moon: {
      productivity: moonProductivity,
      words_by_phase: moonWordsByPhase,
      all_words: moonAllWords,
    },
    mood: moodSummary,
    data_coverage: {
      notes_in_window: notesInWindow.length,
      routine_notes_in_window: routineNotes.length,
      routines_count: routineDomains.length,
      day_moods_count: dayMoods.length,
      day_mood_history_count: dayMoodHistory.length,
    },
  };
}

async function restAll(table, { filters = {}, select = "*", order, maxRows = 20000 } = {}) {
  const rows = [];
  let offset = 0;
  const pageSize = 500;
  while (rows.length < maxRows) {
    const limit = Math.min(pageSize, maxRows - rows.length);
    const query = buildQuery(table, { filters, select, order, limit, offset });
    const batch = await rest(table, { method: "GET", query });
    if (!batch || batch.length === 0) break;
    rows.push(...batch);
    if (batch.length < limit) break;
    offset += batch.length;
  }
  return rows;
}

async function loadDaySummary(date) {
  const notes =
    (await rest("notes", {
      method: "GET",
      query: buildQuery("notes", {
        filters: await scopedFilters("notes", { date }),
        order: "order.asc,created_at.asc",
        limit: 300,
      }),
    })) ?? [];
  const routines =
    (await rest("routines", {
      method: "GET",
      query: buildQuery("routines", {
        filters: await scopedFilters("routines", {}),
        order: "created_at.asc",
        limit: 200,
      }),
    })) ?? [];
  let humor = null;
  try {
    const moods = await rest("day_moods", {
      method: "GET",
      query: buildQuery("day_moods", {
        filters: await scopedFilters("day_moods", { date }),
        limit: 1,
      }),
    });
    humor = moods?.[0] ?? null;
  } catch {
    humor = null;
  }
  return {
    date,
    notes,
    notes_tree: buildNoteTree(notes),
    notes_count: notes.length,
    humor,
    rotinas: routines,
  };
}

// ────────────────────────────────────────────────────────────────── tools

const READ_ANNOTATIONS = { readOnlyHint: true, openWorldHint: false };
const WRITE_ANNOTATIONS = { readOnlyHint: false, destructiveHint: false, openWorldHint: false };
const DELETE_ANNOTATIONS = { readOnlyHint: false, destructiveHint: true, openWorldHint: false };

export const TOOLS = [
  {
    name: "agenda_context",
    description:
      "Visão geral da Agenda: data de hoje, usuário resolvido, se a escrita está liberada e contagem de registros por tabela.",
    inputSchema: { type: "object", properties: {} },
    annotations: READ_ANNOTATIONS,
  },
  {
    name: "agenda_schema",
    description:
      "Descreve o schema das tabelas: colunas, colunas graváveis, buscáveis e observações de domínio. Use antes de montar filtros ou escritas.",
    inputSchema: {
      type: "object",
      properties: {
        table: { type: "string", enum: TABLE_NAMES, description: "Opcional: só uma tabela." },
      },
    },
    annotations: READ_ANNOTATIONS,
  },
  {
    name: "agenda_list",
    description:
      "Lista registros de uma tabela. Use filtros simples ou operadores {op,value}. Padrão: do usuário configurado.",
    inputSchema: {
      type: "object",
      properties: {
        table: { type: "string", enum: TABLE_NAMES },
        filters: {
          type: "object",
          description:
            'Ex.: {"date":"2026-11-08"} ou {"completed":{"op":"eq","value":false}} ou {"text":{"op":"ilike","value":"*reunião*"}}.',
          additionalProperties: true,
        },
        fields: {
          type: "array",
          items: { type: "string" },
          description: "Opcional: colunas a retornar (reduz o tamanho da resposta).",
        },
        order: { type: "string", description: 'Ex.: "date.desc,order.asc".' },
        limit: { type: "number", minimum: 1, maximum: 200 },
        offset: { type: "number", minimum: 0 },
        all_users: { type: "boolean", description: "Ignora o filtro de usuário (usar com cuidado)." },
      },
      required: ["table"],
    },
    annotations: READ_ANNOTATIONS,
  },
  {
    name: "agenda_get",
    description: "Busca um registro por id em uma tabela.",
    inputSchema: {
      type: "object",
      properties: { table: { type: "string", enum: TABLE_NAMES }, id: { type: "string" } },
      required: ["table", "id"],
    },
    annotations: READ_ANNOTATIONS,
  },
  {
    name: "agenda_search",
    description: "Busca textual (ilike) em uma tabela, usando as colunas de texto do domínio.",
    inputSchema: {
      type: "object",
      properties: {
        table: { type: "string", enum: TABLE_NAMES },
        query: { type: "string" },
        columns: { type: "array", items: { type: "string" } },
        limit: { type: "number", minimum: 1, maximum: 100 },
      },
      required: ["table", "query"],
    },
    annotations: READ_ANNOTATIONS,
  },
  {
    name: "agenda_search_all",
    description:
      "Busca textual em todas as tabelas com colunas buscáveis (ou nas tabelas indicadas), com limite por tabela.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string" },
        tables: { type: "array", items: { type: "string", enum: TABLE_NAMES } },
        limit: { type: "number", minimum: 1, maximum: 50, description: "Padrão 10 por tabela." },
      },
      required: ["query"],
    },
    annotations: READ_ANNOTATIONS,
  },
  {
    name: "agenda_create",
    description:
      "Cria um registro. Exige confirm=true (ou dry_run=true para pré-visualizar sem gravar). Para notes, date padrão = hoje. Use agenda_schema para ver as colunas.",
    inputSchema: {
      type: "object",
      properties: {
        table: { type: "string", enum: TABLE_NAMES },
        data: { type: "object", additionalProperties: true },
        confirm: { type: "boolean" },
        dry_run: { type: "boolean", description: "Se true, devolve o que seria gravado sem gravar." },
      },
      required: ["table", "data", "confirm"],
    },
    annotations: WRITE_ANNOTATIONS,
  },
  {
    name: "agenda_update",
    description:
      "Atualiza um registro por id. Exige confirm=true (ou dry_run=true). Não é possível trocar user_id.",
    inputSchema: {
      type: "object",
      properties: {
        table: { type: "string", enum: TABLE_NAMES },
        id: { type: "string" },
        data: { type: "object", additionalProperties: true },
        confirm: { type: "boolean" },
        dry_run: { type: "boolean" },
      },
      required: ["table", "id", "data", "confirm"],
    },
    annotations: WRITE_ANNOTATIONS,
  },
  {
    name: "agenda_delete",
    description:
      "Exclui um registro por id. Exige confirm=true (ou dry_run=true). Em notes, exclui subtarefas filhas por padrão.",
    inputSchema: {
      type: "object",
      properties: {
        table: { type: "string", enum: TABLE_NAMES },
        id: { type: "string" },
        cascade: { type: "boolean", description: "Em notes, apagar subtarefas (padrão true)." },
        confirm: { type: "boolean" },
        dry_run: { type: "boolean" },
      },
      required: ["table", "id", "confirm"],
    },
    annotations: DELETE_ANNOTATIONS,
  },
  {
    name: "agenda_day",
    description:
      "Resumo mastigado de um dia: notas em árvore (pais + subtarefas), humor e rotinas. Ideal para 'o que tenho hoje?'.",
    inputSchema: {
      type: "object",
      properties: { date: { type: "string", description: "YYYY-MM-DD; padrão hoje." } },
    },
    annotations: READ_ANNOTATIONS,
  },
  {
    name: "agenda_project",
    description:
      "Projeto mastigado: dados do projeto, tarefas do backlog, notas agendadas do projeto e progresso derivado.",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string", description: "Id do projeto." },
        name: { type: "string", description: "Nome exato do projeto (alternativa ao id)." },
      },
    },
    annotations: READ_ANNOTATIONS,
  },
  {
    name: "agenda_stats",
    description:
      "Estatísticas mastigadas (mesma base da tela de Estatísticas): tarefas criadas/concluídas por período (dia/semana/mês), taxa de conclusão, tarefas por dia da semana, palavras mais usadas, desempenho de rotinas (concluído vs previsto, pais e subtarefas por dia da semana), subtarefas mais feitas, produtividade e palavras por fase da lua (nova/crescente/cheia/minguante) e estatísticas de humor do dia (frequência de emojis, notas e dias registrados). Use preset+offset ou start_date/end_date.",
    inputSchema: {
      type: "object",
      properties: {
        preset: {
          type: "string",
          enum: STATS_PRESETS,
          description: '30d | 3m | 6m | 12m | all; padrão "30d".',
        },
        offset: {
          type: "number",
          minimum: 0,
          description: "Quantos períodos para trás (0 = período atual). Padrão 0.",
        },
        granularity: {
          type: "string",
          enum: STATS_GRANULARITIES,
          description: "day | week | month; padrão depende do preset.",
        },
        start_date: { type: "string", description: "Opcional: YYYY-MM-DD (range customizado)." },
        end_date: { type: "string", description: "Opcional: YYYY-MM-DD; padrão hoje." },
      },
    },
    annotations: READ_ANNOTATIONS,
  },
  {
    name: "agenda_today",
    description:
      "Resumo do dia (mesmo conteúdo de agenda_day): notas, árvore de subtarefas, humor e rotinas.",
    inputSchema: {
      type: "object",
      properties: { date: { type: "string", description: "YYYY-MM-DD; padrão hoje." } },
    },
    annotations: READ_ANNOTATIONS,
  },
  {
    name: "agenda_farol",
    description:
      "Lê o farol do painel (profiles.farol_prefs): ritmo (lento|normal|rapido), amplitude (baixa|media|alta), brilho (suave|normal|intenso), motivo e updatedAt, além dos valores aceitos. Use com agenda_stats (produtividade e humor) para decidir como a Musa deve ajustar o farol.",
    inputSchema: { type: "object", properties: {} },
    annotations: READ_ANNOTATIONS,
  },
  {
    name: "agenda_add_task",
    description: "Cria uma tarefa (note) para um dia. Exige confirm=true (ou dry_run=true).",
    inputSchema: {
      type: "object",
      properties: {
        text: { type: "string" },
        date: { type: "string", description: "YYYY-MM-DD; padrão hoje." },
        is_checkbox: { type: "boolean", description: "Padrão true." },
        parent_id: { type: "string", description: "Opcional: subtarefa de outra note." },
        confirm: { type: "boolean" },
        dry_run: { type: "boolean" },
      },
      required: ["text", "confirm"],
    },
    annotations: WRITE_ANNOTATIONS,
  },
  {
    name: "agenda_create_project",
    description:
      "Cria um projeto (projects). image_url é o link http(s) da foto de capa; vazio usa a capa gerada pela cor. Exige confirm=true (ou dry_run=true).",
    inputSchema: {
      type: "object",
      properties: {
        name: { type: "string", description: "Nome do projeto." },
        description: { type: "string", description: "Nota livre do projeto." },
        area: { type: "string", description: "Agrupamento na lista lateral." },
        color: { type: "integer", minimum: 0, maximum: 5, description: "Índice da cor (0..5)." },
        image_url: { type: "string", description: "Link http(s) da foto de capa (opcional)." },
        archived: { type: "boolean" },
        order: { type: "number" },
        confirm: { type: "boolean" },
        dry_run: { type: "boolean" },
      },
      required: ["name", "confirm"],
    },
    annotations: WRITE_ANNOTATIONS,
  },
  {
    name: "agenda_update_project",
    description:
      "Atualiza um projeto por id ou project_name (nome exato). Aceita campos parciais: name (novo nome), description, area, color (0..5), image_url (link http(s); vazio remove a foto), archived, order. Exige confirm=true (ou dry_run=true).",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string", description: "Id do projeto." },
        project_name: { type: "string", description: "Nome exato atual do projeto (alternativa ao id)." },
        name: { type: "string", description: "Novo nome do projeto." },
        description: { type: "string" },
        area: { type: "string" },
        color: { type: "integer", minimum: 0, maximum: 5 },
        image_url: { type: "string", description: "Link http(s) da foto; string vazia remove." },
        archived: { type: "boolean" },
        order: { type: "number" },
        confirm: { type: "boolean" },
        dry_run: { type: "boolean" },
      },
      required: ["confirm"],
    },
    annotations: WRITE_ANNOTATIONS,
  },
  {
    name: "agenda_set_project_image",
    description:
      "Define ou remove a foto de capa de um projeto (projects.image_url). Envie image_url com link http(s) ou string vazia para remover e voltar à capa da cor. Exige confirm=true (ou dry_run=true).",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string", description: "Id do projeto." },
        project_name: { type: "string", description: "Nome exato do projeto (alternativa ao id)." },
        image_url: { type: "string", description: "Link http(s) da imagem; string vazia remove." },
        confirm: { type: "boolean" },
        dry_run: { type: "boolean" },
      },
      required: ["image_url", "confirm"],
    },
    annotations: WRITE_ANNOTATIONS,
  },
  {
    name: "agenda_schedule_project_task",
    description:
      "Define, muda ou remove a data de uma tarefa de projeto (item do backlog com project_id) sem duplicar: usa a nota agendada ligada por source_id = task_id, move também as subtarefas e reaproveita/religa nota órfã do mesmo projeto e texto; remove duplicatas antigas. Identifica a tarefa por task_id ou por project_id/project_name + text. date em YYYY-MM-DD; vazio ou null remove a data. Exige confirm=true (ou dry_run=true).",
    inputSchema: {
      type: "object",
      properties: {
        task_id: { type: "string", description: "Id do item de backlog da tarefa do projeto." },
        project_id: { type: "string", description: "Id do projeto (opcional com task_id; use com text)." },
        project_name: { type: "string", description: "Nome exato do projeto (alternativa a project_id)." },
        text: { type: "string", description: "Texto da tarefa no backlog (alternativa a task_id, exige projeto)." },
        date: {
          type: ["string", "null"],
          description: "YYYY-MM-DD; string vazia ou null remove a data da tarefa.",
        },
        confirm: { type: "boolean" },
        dry_run: { type: "boolean" },
      },
      required: ["date", "confirm"],
    },
    annotations: WRITE_ANNOTATIONS,
  },
  {
    name: "agenda_set_farol",
    description:
      "Ajusta o farol do painel (profiles.farol_prefs) para a Musa refletir produtividade, humor ou contexto: ritmo (lento|normal|rapido), amplitude (baixa|media|alta), brilho (suave|normal|intenso) e motivo (texto curto, até 280 caracteres). Campos são opcionais e parciais; o app lê o valor e aplica a animação sem recarregar. Exige confirm=true (ou dry_run=true).",
    inputSchema: {
      type: "object",
      properties: {
        ritmo: { type: "string", enum: FAROL_OPTIONS.ritmo },
        amplitude: { type: "string", enum: FAROL_OPTIONS.amplitude },
        brilho: { type: "string", enum: FAROL_OPTIONS.brilho },
        motivo: {
          type: "string",
          description: "Motivo curto (até 280 caracteres), ex.: \"Semana intensa, humor animado\".",
        },
        confirm: { type: "boolean" },
        dry_run: { type: "boolean" },
      },
      required: ["confirm"],
    },
    annotations: WRITE_ANNOTATIONS,
  },
  {
    name: "agenda_toggle_task",
    description:
      "Marca/desmarca uma tarefa (note) e grava/limpa completed_at. Sem 'completed', inverte o valor atual. Exige confirm=true (ou dry_run=true).",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string" },
        completed: { type: "boolean" },
        confirm: { type: "boolean" },
        dry_run: { type: "boolean" },
      },
      required: ["id", "confirm"],
    },
    annotations: WRITE_ANNOTATIONS,
  },
];

export async function callTool(name, args = {}) {
  switch (name) {
    case "agenda_context": {
      let user = ENV_USER_ID || null;
      let candidates = [];
      try {
        const rows = await rest("profiles", {
          method: "GET",
          query: buildQuery("profiles", { select: "id,username", limit: 50 }),
        });
        candidates = (rows || []).map((r) => ({ id: r.id, username: r.username }));
        if (!user && candidates.length === 1) user = candidates[0].id;
      } catch {
        // base pode estar vazia ou chave ausente; o erro real aparece nos counts
      }

      const counts = {};
      for (const table of TABLE_NAMES) {
        try {
          counts[table] = await countRows(table, table === "profiles" ? {} : await scopedFilters(table));
        } catch (err) {
          counts[table] = `erro: ${String(err.message).slice(0, 120)}`;
        }
      }
      return {
        hoje: todayLocal(),
        configurado: Boolean(SUPABASE_URL && SERVICE_ROLE),
        somente_leitura: READ_ONLY,
        usuario: user || "(não resolvido — defina AGENDA_USER_ID)",
        candidatos: candidates,
        contagem: counts,
        log: SERVERLESS ? "console (logs da Vercel)" : LOG_FILE,
      };
    }

    case "agenda_schema": {
      return describeSchema(args.table);
    }

    case "agenda_list": {
      const table = args.table;
      const def = tableDef(table);
      let select = "*";
      if (Array.isArray(args.fields) && args.fields.length > 0) {
        for (const field of args.fields) {
          if (!def.columns.includes(field)) {
            throw new Error(`Coluna inválida em fields: "${field}" não existe em ${table}.`);
          }
        }
        select = args.fields.join(",");
      }
      const filters = await scopedFilters(table, args.filters || {}, args.all_users === true);
      const rows = await rest(table, {
        method: "GET",
        query: buildQuery(table, {
          filters,
          order: args.order,
          limit: args.limit ?? 50,
          offset: args.offset,
          select,
        }),
      });
      return { table, count: rows?.length ?? 0, rows: rows ?? [] };
    }

    case "agenda_get": {
      const table = args.table;
      const filters = await scopedFilters(table, { id: args.id });
      const rows = await rest(table, {
        method: "GET",
        query: buildQuery(table, { filters, limit: 1 }),
      });
      if (!rows || rows.length === 0) throw new Error(`Nenhum registro ${args.id} em ${table}.`);
      return rows[0];
    }

    case "agenda_search": {
      const table = args.table;
      const def = tableDef(table);
      const cols = Array.isArray(args.columns) && args.columns.length ? args.columns : def.searchable;
      for (const c of cols) {
        if (!def.columns.includes(c)) throw new Error(`Coluna inválida para busca: ${c}`);
      }
      const q = String(args.query || "");
      const or = buildSearchOr(cols, q);
      const filters = await scopedFilters(table, {});
      const query = buildQuery(table, { filters, limit: args.limit ?? 30 });
      query.set("or", or);
      const rows = await rest(table, { method: "GET", query });
      return { table, query: q, count: rows?.length ?? 0, rows: rows ?? [] };
    }

    case "agenda_create": {
      const table = args.table;
      const def = tableDef(table);
      const data = { ...(args.data || {}) };
      assertColumns(table, data, "write");
      if (def.userScoped) {
        data.user_id = ENV_USER_ID || (cachedUserId ?? "<resolvido automaticamente>");
      }
      if (table === "notes" && !data.date) data.date = todayLocal();
      if (table === "pages") data.updated_at = new Date().toISOString();
      if (args.dry_run === true) return { dry_run: true, action: "create", table, data };

      requireWrite(args.confirm);
      if (def.userScoped) data.user_id = ENV_USER_ID || (await resolveUserId());

      const rows = await restWrite(table, {
        method: "POST",
        body: data,
        prefer: "return=representation",
      });
      const created = Array.isArray(rows) ? rows[0] : rows;
      appendLog({ action: "create", table, id: created?.id ?? null });
      return created;
    }

    case "agenda_update": {
      const table = args.table;
      const def = tableDef(table);
      const data = { ...(args.data || {}) };
      assertColumns(table, data, "write");
      if ("user_id" in data) throw new Error("Não é permitido alterar user_id.");
      if (Object.keys(data).length === 0) throw new Error("Nada para atualizar.");
      if (table === "pages") data.updated_at = new Date().toISOString();
      if (args.dry_run === true) {
        return { dry_run: true, action: "update", table, id: args.id, data };
      }

      requireWrite(args.confirm);
      const query = buildQuery(table, { filters: { id: args.id } });
      const rows = await restWrite(table, {
        method: "PATCH",
        query,
        body: data,
        prefer: "return=representation",
      });
      if (!rows || rows.length === 0) throw new Error(`Registro ${args.id} não encontrado em ${table}.`);
      appendLog({ action: "update", table, id: args.id, fields: Object.keys(data) });
      return rows[0];
    }

    case "agenda_delete": {
      const table = args.table;
      tableDef(table);
      const cascade = table === "notes" && args.cascade !== false;
      if (args.dry_run === true) {
        return { dry_run: true, action: "delete", table, id: args.id, cascade };
      }
      requireWrite(args.confirm);
      let deletedChildren = 0;

      if (cascade) {
        let pending = [args.id];
        for (let depth = 0; depth < 20 && pending.length; depth++) {
          const query = buildQuery("notes", {
            filters: { parent_id: pending.length === 1 ? pending[0] : pending },
            select: "id",
            limit: 500,
          });
          const children = await rest("notes", { method: "GET", query });
          const ids = (children || []).map((r) => r.id).filter(Boolean);
          if (!ids.length) break;
          const delQuery = buildQuery("notes", {
            filters: { id: ids.length === 1 ? ids[0] : ids },
          });
          const removed = await rest("notes", {
            method: "DELETE",
            query: delQuery,
            prefer: "return=representation",
          });
          deletedChildren += removed?.length ?? ids.length;
          pending = ids;
        }
      }

      const query = buildQuery(table, { filters: { id: args.id } });
      const rows = await rest(table, {
        method: "DELETE",
        query,
        prefer: "return=representation",
      });
      if (!rows || rows.length === 0) throw new Error(`Registro ${args.id} não encontrado em ${table}.`);
      appendLog({ action: "delete", table, id: args.id, children: deletedChildren });
      return { deleted: rows[0], deleted_children: deletedChildren };
    }

    case "agenda_search_all": {
      const q = String(args.query || "").trim();
      if (!q) throw new Error("query é obrigatória.");
      const requested =
        Array.isArray(args.tables) && args.tables.length ? args.tables : TABLE_NAMES;
      const limit = Math.min(Math.max(Number(args.limit) || 10, 1), 50);
      const results = {};
      for (const table of requested) {
        const def = tableDef(table);
        const cols = def.searchable.filter((column) => def.columns.includes(column));
        if (cols.length === 0) continue;
        try {
          const or = buildSearchOr(cols, q);
          const filters = await scopedFilters(table, {});
          const query = buildQuery(table, { filters, limit });
          query.set("or", or);
          const rows = await rest(table, { method: "GET", query });
          results[table] = rows ?? [];
        } catch (error) {
          results[table] = { error: String(error.message).slice(0, 200) };
        }
      }
      return { query: q, results };
    }

    case "agenda_day":
    case "agenda_today": {
      return loadDaySummary(args.date || todayLocal());
    }

    case "agenda_farol": {
      const userId = ENV_USER_ID || (await resolveUserId());
      const rows = await rest("profiles", {
        method: "GET",
        query: buildQuery("profiles", {
          filters: { id: userId },
          select: "id,farol_prefs",
          limit: 1,
        }),
      });
      if (!rows || rows.length === 0) {
        throw new Error(`Perfil ${userId} não encontrado.`);
      }
      return {
        user_id: userId,
        farol: parseFarolPrefs(rows[0].farol_prefs),
        opcoes: FAROL_OPTIONS,
        dica:
          "Use agenda_stats para olhar produtividade e humor recentes antes de ajustar; motivo é um texto curto para registrar o porquê.",
      };
    }

    case "agenda_project": {
      if (!args.id && !args.name) throw new Error("Informe id ou name do projeto.");
      const filter = args.id ? { id: args.id } : { name: args.name };
      const projectRows = await rest("projects", {
        method: "GET",
        query: buildQuery("projects", {
          filters: await scopedFilters("projects", filter),
          limit: 1,
        }),
      });
      if (!projectRows || projectRows.length === 0) {
        throw new Error(`Projeto não encontrado: ${args.id || args.name}`);
      }
      const project = projectRows[0];
      const tasks =
        (await rest("backlog", {
          method: "GET",
          query: buildQuery("backlog", {
            filters: await scopedFilters("backlog", { project_id: project.id }),
            order: "order.asc,created_at.asc",
            limit: 500,
          }),
        })) ?? [];
      const scheduledNotes =
        (await rest("notes", {
          method: "GET",
          query: buildQuery("notes", {
            filters: await scopedFilters("notes", { project_id: project.id }),
            order: "date.asc,order.asc",
            limit: 300,
          }),
        })) ?? [];
      const routines =
        (await rest("routines", {
          method: "GET",
          query: buildQuery("routines", {
            filters: await scopedFilters("routines", {}),
            limit: 200,
          }),
        })) ?? [];
      const projectRoutines = routines.filter(
        (routine) => routine.frequency_config?.projectId === project.id,
      );
      return {
        project,
        tasks: attachProjectTaskSchedules(tasks, scheduledNotes),
        scheduled_notes: scheduledNotes,
        routines: projectRoutines,
        progress: computeProjectProgress(tasks),
      };
    }

    case "agenda_stats": {
      const preset = args.preset || "30d";
      const offset = args.offset ?? 0;
      const today = todayLocal();
      const window = resolveStatsWindow({
        preset,
        offset,
        startDate: args.start_date,
        endDate: args.end_date,
        today,
      });
      const notes = await restAll("notes", {
        filters: await scopedFilters("notes", { is_checkbox: true }),
        select:
          "id,date,text,is_checkbox,completed,routine_id,parent_id,created_at",
        order: "date.asc",
      });
      const routines = await restAll("routines", {
        filters: await scopedFilters("routines", {}),
        select: "id,text,type,frequency_config,subtasks,start_date,order,created_at",
        order: "created_at.asc",
      });
      const dayMoods = await restAll("day_moods", {
        filters: await scopedFilters("day_moods", {}),
        select: "id,date,emoji,note,updated_at",
        order: "date.asc",
      });
      const dayMoodHistory = await restAll("day_mood_history", {
        filters: await scopedFilters("day_mood_history", {}),
        select: "id,date,emoji,note,selected_at",
        order: "selected_at.asc",
      });
      return computeAgendaStats({
        notes,
        routines,
        dayMoods,
        dayMoodHistory,
        preset,
        offset,
        granularity: args.granularity,
        startDate: args.start_date,
        endDate: args.end_date,
        today,
      });
    }

    case "agenda_add_task": {
      const data = {
        text: args.text,
        date: args.date || todayLocal(),
        is_checkbox: args.is_checkbox !== false,
        completed: false,
        user_id: ENV_USER_ID || (cachedUserId ?? "<resolvido automaticamente>"),
      };
      if (args.parent_id) data.parent_id = args.parent_id;
      if (args.dry_run === true) {
        return { dry_run: true, action: "create", table: "notes", data };
      }

      requireWrite(args.confirm);
      data.user_id = ENV_USER_ID || (await resolveUserId());
      const rows = await rest("notes", {
        method: "POST",
        body: data,
        prefer: "return=representation",
      });
      const created = Array.isArray(rows) ? rows[0] : rows;
      appendLog({ action: "create", table: "notes", id: created?.id ?? null });
      return created;
    }

    case "agenda_create_project": {
      const data = buildProjectFields(args, { requireName: true });
      if (args.dry_run === true) {
        return {
          dry_run: true,
          action: "create",
          table: "projects",
          data: {
            ...data,
            user_id: ENV_USER_ID || (cachedUserId ?? "<resolvido automaticamente>"),
          },
        };
      }
      requireWrite(args.confirm);
      data.user_id = ENV_USER_ID || (await resolveUserId());
      const rows = await restWrite("projects", {
        method: "POST",
        body: data,
        prefer: "return=representation",
      });
      const created = Array.isArray(rows) ? rows[0] : rows;
      appendLog({ action: "create", table: "projects", id: created?.id ?? null });
      return created;
    }

    case "agenda_update_project": {
      const data = buildProjectFields(args);
      if (Object.keys(data).length === 0) {
        throw new Error(
          "Nada para atualizar. Informe ao menos um de: name, description, area, color, image_url, archived, order.",
        );
      }
      if (args.dry_run === true) {
        return {
          dry_run: true,
          action: "update",
          table: "projects",
          id: args.id ?? null,
          project_name: args.id ? undefined : args.project_name ?? null,
          data,
        };
      }
      requireWrite(args.confirm);
      const project = await fetchScopedProject(args);
      const updated = await patchProject(project, data);
      appendLog({
        action: "update",
        table: "projects",
        id: project.id,
        fields: Object.keys(data),
      });
      return updated;
    }

    case "agenda_set_project_image": {
      if (args.image_url === undefined) {
        throw new Error("image_url é obrigatório (use string vazia para remover a foto).");
      }
      const imageUrl = normalizeProjectImageUrl(args.image_url);
      if (args.dry_run === true) {
        return {
          dry_run: true,
          action: "update",
          table: "projects",
          id: args.id ?? null,
          project_name: args.id ? undefined : args.project_name ?? null,
          data: { image_url: imageUrl },
        };
      }
      requireWrite(args.confirm);
      const project = await fetchScopedProject(args);
      const updated = await patchProject(project, { image_url: imageUrl });
      appendLog({
        action: "update",
        table: "projects",
        id: project.id,
        fields: ["image_url"],
      });
      return updated;
    }

    case "agenda_schedule_project_task": {
      const targetDate = normalizeScheduleDate(args.date);
      if (!args.task_id && !(typeof args.text === "string" && args.text.trim())) {
        throw new Error(
          "Informe task_id ou text (com project_id/project_name) da tarefa de projeto.",
        );
      }

      let task = null;
      let projectTasks = [];
      if (args.task_id) {
        const taskRows = await rest("backlog", {
          method: "GET",
          query: buildQuery("backlog", {
            filters: await scopedFilters("backlog", { id: args.task_id }),
            limit: 1,
          }),
        });
        if (!taskRows || taskRows.length === 0) {
          throw new Error(`Tarefa ${args.task_id} não encontrada no backlog.`);
        }
        task = taskRows[0];
        if (!task.project_id) {
          throw new Error(
            "A tarefa não pertence a um projeto; só tarefas de projeto podem receber data.",
          );
        }
        projectTasks = await restAll("backlog", {
          filters: await scopedFilters("backlog", { project_id: task.project_id }),
          order: "order.asc,created_at.asc",
          maxRows: 5000,
        });
      } else {
        if (!args.project_id && !args.project_name) {
          throw new Error(
            "Informe project_id ou project_name junto com text (ou use task_id).",
          );
        }
        let project = null;
        if (args.project_id) {
          const projectRows = await rest("projects", {
            method: "GET",
            query: buildQuery("projects", {
              filters: await scopedFilters("projects", { id: args.project_id }),
              limit: 1,
            }),
          });
          project = projectRows?.[0] ?? null;
          if (!project) throw new Error(`Projeto não encontrado: ${args.project_id}`);
        } else {
          project = await fetchScopedProject({ project_name: args.project_name });
        }
        projectTasks = await restAll("backlog", {
          filters: await scopedFilters("backlog", { project_id: project.id }),
          order: "order.asc,created_at.asc",
          maxRows: 5000,
        });
        task = resolveBacklogTask(projectTasks, { text: args.text });
        if (!task.project_id) task.project_id = project.id;
      }

      const liveTaskIds = projectTasks.map((item) => item.id);
      const parentSelect =
        "id,date,text,parent_id,project_id,source_id,order,completed,completed_at";
      const parentsByProject = await restAll("notes", {
        filters: await scopedFilters("notes", {
          project_id: task.project_id,
          parent_id: null,
        }),
        select: parentSelect,
        order: "date.asc,order.asc",
      });
      const parentsBySource = await restAll("notes", {
        filters: await scopedFilters("notes", {
          source_id: task.id,
          parent_id: null,
        }),
        select: parentSelect,
        order: "date.asc,order.asc",
      });
      const parentById = new Map();
      for (const note of [...parentsByProject, ...parentsBySource]) {
        parentById.set(note.id, note);
      }
      const parentNotes = [...parentById.values()];
      const { candidates } = findProjectTaskScheduleCandidates({
        task,
        liveTaskIds,
        parentNotes,
      });

      let childNotes = [];
      const candidateIds = candidates.map((note) => note.id);
      if (candidateIds.length) {
        childNotes = await restAll("notes", {
          filters: await scopedFilters("notes", { parent_id: candidateIds }),
          select: "id,date,text,parent_id,project_id,source_id,order,completed",
          order: "order.asc",
          maxRows: 5000,
        });
      }

      let nextOrder = 0;
      if (targetDate && candidates.length === 0) {
        const dateNotes =
          (await rest("notes", {
            method: "GET",
            query: buildQuery("notes", {
              filters: await scopedFilters("notes", { date: targetDate }),
              select: "order",
              limit: 500,
            }),
          })) ?? [];
        nextOrder = dateNotes.reduce((max, note) => {
          const value = Number(note.order);
          return Number.isFinite(value) ? Math.max(max, value) : max;
        }, -1) + 1;
      }

      const plan = planProjectTaskSchedule({
        task,
        date: targetDate,
        liveTaskIds,
        parentNotes,
        childNotes,
        newParentId: randomUUID(),
        newChildIds: Array.from({ length: taskSubtaskCount(task) }, () => randomUUID()),
        order: nextOrder,
      });

      if (args.dry_run === true) {
        return { dry_run: true, table: "notes", ...plan };
      }
      requireWrite(args.confirm);
      const userId = ENV_USER_ID || (await resolveUserId());

      if (plan.parent_insert) {
        await restWrite("notes", {
          method: "POST",
          body: { ...plan.parent_insert, user_id: userId },
          prefer: "return=representation",
        });
      }
      if (plan.child_inserts.length) {
        await restWrite("notes", {
          method: "POST",
          body: plan.child_inserts.map((child) => ({ ...child, user_id: userId })),
          prefer: "return=representation",
        });
      }
      for (const update of plan.child_updates) {
        await restWrite("notes", {
          method: "PATCH",
          query: buildQuery("notes", { filters: { id: update.id } }),
          body: update.data,
          prefer: "return=representation",
        });
      }
      if (plan.parent_update) {
        await restWrite("notes", {
          method: "PATCH",
          query: buildQuery("notes", { filters: { id: plan.parent_update.id } }),
          body: plan.parent_update.data,
          prefer: "return=representation",
        });
      }
      if (plan.delete_child_ids.length) {
        await rest("notes", {
          method: "DELETE",
          query: buildQuery("notes", { filters: { id: plan.delete_child_ids } }),
          prefer: "return=representation",
        });
      }
      if (plan.delete_parent_ids.length) {
        await rest("notes", {
          method: "DELETE",
          query: buildQuery("notes", { filters: { id: plan.delete_parent_ids } }),
          prefer: "return=representation",
        });
      }

      appendLog({
        action: "schedule_project_task",
        table: "notes",
        id: plan.note_id,
        task_id: task.id,
        date: plan.date,
        plan_action: plan.action,
        deleted: plan.delete_parent_ids,
      });
      return {
        action: plan.action,
        task_id: task.id,
        task_text: task.text,
        project_id: plan.project_id,
        date: plan.date,
        note_id: plan.note_id,
        children: plan.children,
        relinked_from: plan.relinked_from,
        removed_duplicate_parent_ids: plan.delete_parent_ids,
        removed_duplicate_child_ids: plan.delete_child_ids,
      };
    }

    case "agenda_set_farol": {
      if (args.dry_run === true) {
        const preview = resolveFarolPrefsUpdate(DEFAULT_FAROL_PREFS, args);
        return {
          dry_run: true,
          action: "update",
          table: "profiles",
          id: ENV_USER_ID || cachedUserId || "<resolvido automaticamente>",
          farol_prefs: preview,
          observacao:
            "Preview sobre os valores padrão; com confirm=true os campos não enviados mantêm o valor atual do perfil.",
        };
      }
      resolveFarolPrefsUpdate(DEFAULT_FAROL_PREFS, args);
      requireWrite(args.confirm);
      const userId = ENV_USER_ID || (await resolveUserId());
      const currentRows = await rest("profiles", {
        method: "GET",
        query: buildQuery("profiles", {
          filters: { id: userId },
          select: "id,farol_prefs",
          limit: 1,
        }),
      });
      if (!currentRows || currentRows.length === 0) {
        throw new Error(`Perfil ${userId} não encontrado.`);
      }
      const now = new Date().toISOString();
      const next = resolveFarolPrefsUpdate(currentRows[0].farol_prefs, args, now);
      const rows = await rest("profiles", {
        method: "PATCH",
        query: buildQuery("profiles", { filters: { id: userId } }),
        body: { farol_prefs: next, updated_at: now },
        prefer: "return=representation",
      });
      appendLog({
        action: "update",
        table: "profiles",
        id: userId,
        fields: ["farol_prefs"],
      });
      return {
        farol: next,
        row: rows?.[0] ?? null,
      };
    }

    case "agenda_toggle_task": {
      if (args.dry_run === true) {
        return {
          dry_run: true,
          action: "update",
          table: "notes",
          id: args.id,
          completed: typeof args.completed === "boolean" ? args.completed : "(inverte)",
        };
      }
      requireWrite(args.confirm);
      const current = await rest("notes", {
        method: "GET",
        query: buildQuery("notes", {
          filters: await scopedFilters("notes", { id: args.id }),
          limit: 1,
        }),
      });
      if (!current || current.length === 0) throw new Error(`Tarefa ${args.id} não encontrada.`);
      const next =
        typeof args.completed === "boolean" ? args.completed : !Boolean(current[0].completed);
      const completedAt = next
        ? current[0].completed === true && current[0].completed_at
          ? current[0].completed_at
          : new Date().toISOString()
        : null;
      const rows = await rest("notes", {
        method: "PATCH",
        query: buildQuery("notes", { filters: { id: args.id } }),
        body: { completed: next, completed_at: completedAt },
        prefer: "return=representation",
      });
      appendLog({
        action: "update",
        table: "notes",
        id: args.id,
        fields: ["completed", "completed_at"],
      });
      return { id: args.id, completed: next, completed_at: completedAt, row: rows?.[0] ?? null };
    }

    default:
      throw new Error(`Ferramenta desconhecida: ${name}`);
  }
}

// ───────────────────────────────────────────────────────────────── server

const IS_MAIN = Boolean(process.argv[1]) && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

// `--check` faz um smoke test de leitura (nao sobe o servidor stdio).
if (IS_MAIN && process.argv.includes("--check")) {
  try {
    const ctx = await callTool("agenda_context", {});
    console.log(JSON.stringify(ctx, null, 2));
    process.exit(0);
  } catch (error) {
    console.error("Erro:", error.message);
    process.exit(1);
  }
}

const INSTRUCTIONS = `Você tem acesso a uma Agenda pessoal (Supabase).
Tabelas: notes (tarefas/notas por dia, com parent_id p/ subtarefas), routines (rotinas recorrentes), backlog (ideias), pages (páginas), projects (projetos), day_moods (humor do dia: emoji + nota), day_mood_history (histórico de humores registrados) e profiles.
Regras:
- Comece com agenda_context para descobrir data de hoje, usuário e contagens.
- Use agenda_schema antes de montar filtros ou escritas se não souber as colunas/formatos.
- Leituras são livres: agenda_day (ou agenda_today) para o dia mastigado, agenda_project para um projeto, agenda_stats para estatísticas prontas (tarefas, rotinas, palavras, fases da lua e humor por período), agenda_search_all para busca global, além de agenda_list/get/search.
- Em agenda_list use sempre fields com só as colunas necessárias, filtros e limit baixo; nunca puxe tabelas inteiras. Prefira agenda_day/agenda_today/agenda_project/search_all quando couber.
- Projetos: agenda_create_project cria; agenda_update_project edita name/description/area/color/image_url/archived/order por id ou project_name; agenda_set_project_image define ou remove a foto de capa (image_url http(s); vazio volta à capa da cor). Use agenda_project para o projeto mastigado (tarefas, notas agendadas, rotinas e progresso; cada tarefa traz scheduled_date).
- Datas de tarefas de projeto: use SEMPRE agenda_schedule_project_task (task_id ou project_name/project_id + text; date YYYY-MM-DD, vazio/null remove). A ferramenta cria/move a note agendada ligada por source_id = backlog.id, move as subtarefas junto e reaproveita nota órfã do mesmo projeto/texto em vez de duplicar. O backlog não tem coluna date; nunca recrie a tarefa nem crie outra note para "agendar" uma tarefa existente.
- Farol do painel (oscilação da luz do farol): agenda_farol lê o valor atual (ritmo lento|normal|rapido, amplitude baixa|media|alta, brilho suave|normal|intenso, motivo, updatedAt) e agenda_set_farol altera campos parciais com motivo curto. Use agenda_stats (produtividade e humor) para decidir o ajuste; o app lê profiles.farol_prefs e aplica a animação sozinho, sem recarregar.
- TODA escrita (create/update/delete/add_task/toggle_task/schedule_project_task/create_project/update_project/set_project_image/set_farol) exige confirm=true. Para pré-visualizar sem gravar, chame com dry_run=true (sem confirm=true), mostre ao usuário o resultado e só então repita com confirm=true.
- "Hoje" segue America/Sao_Paulo.
- Não invente ids nem user_id; o servidor resolve o usuário automaticamente.
- Para editar código do app, use as ferramentas de arquivo normais e leia AGENTS.md / docs/AGENT_RECIPES.md; estas ferramentas são só para DADOS.`;

const RESOURCE_FILES = {
  "agenda://docs/agents": "AGENTS.md",
  "agenda://docs/agent-recipes": "docs/AGENT_RECIPES.md",
  "agenda://docs/architecture": "docs/ARCHITECTURE.md",
  "agenda://docs/design": "docs/DESIGN.md",
  "agenda://docs/mcp": "docs/MCP.md",
};

const RESOURCE_DEFS = [
  ...Object.entries(RESOURCE_FILES).map(([uri, file]) => ({
    uri,
    name: file,
    description: `Documento do repositório: ${file}`,
    mimeType: "text/markdown",
  })),
  {
    uri: "agenda://schema",
    name: "schema",
    description: "Schema das tabelas da Agenda (colunas, writable, searchable, notas)",
    mimeType: "application/json",
  },
];

function resolveRepoFile(file) {
  const candidates = [
    path.join(PROJECT_ROOT, file),
    path.join(process.cwd(), file),
    path.join(__dirname, file),
  ];
  return candidates.find((candidate) => fs.existsSync(candidate)) || null;
}

export function readResource(uri) {
  if (uri === "agenda://schema") {
    return { uri, mimeType: "application/json", text: JSON.stringify(describeSchema(), null, 2) };
  }
  const file = RESOURCE_FILES[uri];
  if (!file) throw new Error(`Resource desconhecido: ${uri}`);
  const absolute = resolveRepoFile(file);
  if (!absolute) {
    throw new Error(
      `Resource indisponível neste ambiente: ${file} (no remoto, confira includeFiles em vercel.json).`,
    );
  }
  return { uri, mimeType: "text/markdown", text: fs.readFileSync(absolute, "utf8") };
}

export function createServer() {
  const server = new Server(
    { name: "agenda", version: "1.0.0" },
    { capabilities: { tools: {}, resources: {} }, instructions: INSTRUCTIONS },
  );

  server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: TOOLS }));
  server.setRequestHandler(ListResourcesRequestSchema, async () => ({ resources: RESOURCE_DEFS }));
  server.setRequestHandler(ReadResourceRequestSchema, async (request) => ({
    contents: [readResource(request.params.uri)],
  }));

  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: args } = request.params;
    try {
      const result = await callTool(name, args || {});
      return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
    } catch (error) {
      appendLog({ action: name, error: String(error.message).slice(0, 300) });
      return {
        isError: true,
        content: [{ type: "text", text: `Erro: ${error.message}` }],
      };
    }
  });

  return server;
}

// So sobe o transporte quando executado direto (`node scripts/agenda-mcp.mjs`).
// Importado por testes, o modulo nao abre stdin/stdout.
if (IS_MAIN && !process.argv.includes("--check")) {
  const server = createServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);
}
