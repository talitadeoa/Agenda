#!/usr/bin/env node
/**
 * Servidor MCP "agenda" — ponte entre o cliente MCP e a API REST do Supabase.
 *
 * Leitura livre. Toda escrita exige `confirm: true` e é registrada em log local.
 * Autenticação: SUPABASE_SERVICE_ROLE_KEY (bypassa RLS). Nunca imprime segredos.
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import dotenv from "dotenv";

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
  metas: {
    userScoped: true,
    columns: [
      "id",
      "user_id",
      "text",
      "period",
      "start_date",
      "end_date",
      "texture",
      "active",
      "order",
      "created_at",
    ],
    writable: [
      "text",
      "period",
      "start_date",
      "end_date",
      "texture",
      "active",
      "order",
    ],
    searchable: ["text", "period"],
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
    columns: ["id", "username", "updated_at"],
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

let cachedUserId = null;

async function resolveUserId() {
  if (ENV_USER_ID) return ENV_USER_ID;
  if (cachedUserId) return cachedUserId;

  const candidates = new Set();
  for (const table of [
    "profiles",
    "notes",
    "routines",
    "metas",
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

function appendLog(entry) {
  try {
    fs.mkdirSync(path.dirname(LOG_FILE), { recursive: true });
    fs.appendFileSync(LOG_FILE, JSON.stringify({ ts: new Date().toISOString(), ...entry }) + "\n");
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

// ────────────────────────────────────────────────────────────────── tools

export const TOOLS = [
  {
    name: "agenda_context",
    description:
      "Visão geral da Agenda: data de hoje, usuário resolvido, se a escrita está liberada e contagem de registros por tabela.",
    inputSchema: { type: "object", properties: {} },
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
        order: { type: "string", description: 'Ex.: "date.desc,order.asc".' },
        limit: { type: "number", minimum: 1, maximum: 200 },
        offset: { type: "number", minimum: 0 },
        all_users: { type: "boolean", description: "Ignora o filtro de usuário (usar com cuidado)." },
      },
      required: ["table"],
    },
  },
  {
    name: "agenda_get",
    description: "Busca um registro por id em uma tabela.",
    inputSchema: {
      type: "object",
      properties: { table: { type: "string", enum: TABLE_NAMES }, id: { type: "string" } },
      required: ["table", "id"],
    },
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
  },
  {
    name: "agenda_create",
    description:
      "Cria um registro. Exige confirm=true. Para notes, date padrão = hoje. Para rotinas/metas veja o schema no AGENTS.md.",
    inputSchema: {
      type: "object",
      properties: {
        table: { type: "string", enum: TABLE_NAMES },
        data: { type: "object", additionalProperties: true },
        confirm: { type: "boolean" },
      },
      required: ["table", "data", "confirm"],
    },
  },
  {
    name: "agenda_update",
    description: "Atualiza um registro por id. Exige confirm=true. Não é possível trocar user_id.",
    inputSchema: {
      type: "object",
      properties: {
        table: { type: "string", enum: TABLE_NAMES },
        id: { type: "string" },
        data: { type: "object", additionalProperties: true },
        confirm: { type: "boolean" },
      },
      required: ["table", "id", "data", "confirm"],
    },
  },
  {
    name: "agenda_delete",
    description:
      "Exclui um registro por id. Exige confirm=true. Em notes, exclui subtarefas filhas por padrão.",
    inputSchema: {
      type: "object",
      properties: {
        table: { type: "string", enum: TABLE_NAMES },
        id: { type: "string" },
        cascade: { type: "boolean", description: "Em notes, apagar subtarefas (padrão true)." },
        confirm: { type: "boolean" },
      },
      required: ["table", "id", "confirm"],
    },
  },
  {
    name: "agenda_today",
    description:
      "Resumo do dia: notas/tarefas da data, metas ativas e rotinas cadastradas. Ideal para perguntas faladas.",
    inputSchema: {
      type: "object",
      properties: { date: { type: "string", description: "YYYY-MM-DD; padrão hoje." } },
    },
  },
  {
    name: "agenda_add_task",
    description: "Cria uma tarefa (note) para um dia. Exige confirm=true.",
    inputSchema: {
      type: "object",
      properties: {
        text: { type: "string" },
        date: { type: "string", description: "YYYY-MM-DD; padrão hoje." },
        is_checkbox: { type: "boolean", description: "Padrão true." },
        parent_id: { type: "string", description: "Opcional: subtarefa de outra note." },
        confirm: { type: "boolean" },
      },
      required: ["text", "confirm"],
    },
  },
  {
    name: "agenda_toggle_task",
    description:
      "Marca/desmarca uma tarefa (note). Sem 'completed', inverte o valor atual. Exige confirm=true.",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string" },
        completed: { type: "boolean" },
        confirm: { type: "boolean" },
      },
      required: ["id", "confirm"],
    },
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
        log: LOG_FILE,
      };
    }

    case "agenda_list": {
      const table = args.table;
      const filters = await scopedFilters(table, args.filters || {}, args.all_users === true);
      const rows = await rest(table, {
        method: "GET",
        query: buildQuery(table, {
          filters,
          order: args.order,
          limit: args.limit ?? 50,
          offset: args.offset,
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
      const or = `(${cols.map((c) => `${c}.ilike.${pq(`*${q}*`)}`).join(",")})`;
      const filters = await scopedFilters(table, {});
      const query = buildQuery(table, { filters, limit: args.limit ?? 30 });
      query.set("or", or);
      const rows = await rest(table, { method: "GET", query });
      return { table, query: q, count: rows?.length ?? 0, rows: rows ?? [] };
    }

    case "agenda_create": {
      requireWrite(args.confirm);
      const table = args.table;
      const def = tableDef(table);
      const data = { ...(args.data || {}) };
      assertColumns(table, data, "write");
      if (def.userScoped) data.user_id = ENV_USER_ID || (await resolveUserId());
      if (table === "notes" && !data.date) data.date = todayLocal();
      if (table === "pages") data.updated_at = new Date().toISOString();

      const rows = await rest(table, {
        method: "POST",
        body: data,
        prefer: "return=representation",
      });
      const created = Array.isArray(rows) ? rows[0] : rows;
      appendLog({ action: "create", table, id: created?.id ?? null });
      return created;
    }

    case "agenda_update": {
      requireWrite(args.confirm);
      const table = args.table;
      const def = tableDef(table);
      const data = { ...(args.data || {}) };
      assertColumns(table, data, "write");
      if ("user_id" in data) throw new Error("Não é permitido alterar user_id.");
      if (Object.keys(data).length === 0) throw new Error("Nada para atualizar.");
      if (table === "pages") data.updated_at = new Date().toISOString();

      const query = buildQuery(table, { filters: { id: args.id } });
      const rows = await rest(table, {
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
      requireWrite(args.confirm);
      const table = args.table;
      tableDef(table);
      let deletedChildren = 0;

      if (table === "notes" && args.cascade !== false) {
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

    case "agenda_today": {
      const date = args.date || todayLocal();
      const notes = await rest("notes", {
        method: "GET",
        query: buildQuery("notes", {
          filters: await scopedFilters("notes", { date }),
          order: "order.asc,created_at.asc",
          limit: 300,
        }),
      });
      const metas = await rest("metas", {
        method: "GET",
        query: buildQuery("metas", {
          filters: await scopedFilters("metas", { active: true }),
          order: "order.asc",
          limit: 100,
        }),
      });
      const routines = await rest("routines", {
        method: "GET",
        query: buildQuery("routines", {
          filters: await scopedFilters("routines", {}),
          order: "created_at.asc",
          limit: 200,
        }),
      });
      return {
        date,
        notes: notes ?? [],
        metas_ativas: metas ?? [],
        rotinas: routines ?? [],
      };
    }

    case "agenda_add_task": {
      requireWrite(args.confirm);
      const data = {
        text: args.text,
        date: args.date || todayLocal(),
        is_checkbox: args.is_checkbox !== false,
        completed: false,
        user_id: ENV_USER_ID || (await resolveUserId()),
      };
      if (args.parent_id) data.parent_id = args.parent_id;
      const rows = await rest("notes", {
        method: "POST",
        body: data,
        prefer: "return=representation",
      });
      const created = Array.isArray(rows) ? rows[0] : rows;
      appendLog({ action: "create", table: "notes", id: created?.id ?? null });
      return created;
    }

    case "agenda_toggle_task": {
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
      const rows = await rest("notes", {
        method: "PATCH",
        query: buildQuery("notes", { filters: { id: args.id } }),
        body: { completed: next },
        prefer: "return=representation",
      });
      appendLog({ action: "update", table: "notes", id: args.id, fields: ["completed"] });
      return { id: args.id, completed: next, row: rows?.[0] ?? null };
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
Tabelas: notes (tarefas/notas por dia, com parent_id p/ subtarefas), routines (rotinas recorrentes), metas (objetivos), backlog (ideias), pages (páginas), day_moods (humor do dia: emoji + nota), day_mood_history (histórico de humores registrados) e profiles.
Regras:
- Comece com agenda_context para descobrir data de hoje, usuário e contagens.
- Leituras (agenda_list/get/search/today) são livres.
- TODA escrita (create/update/delete/add_task/toggle_task) exige confirm=true. Antes de escrever, mostre ao usuário o que será feito e só então repita com confirm=true.
- "Hoje" segue America/Sao_Paulo.
- Não invente ids nem user_id; o servidor resolve o usuário automaticamente.
- Para editar código do app, use as ferramentas de arquivo normais; estas ferramentas são só para DADOS.`;

export function createServer() {
  const server = new Server(
    { name: "agenda", version: "1.0.0" },
    { capabilities: { tools: {} }, instructions: INSTRUCTIONS },
  );

  server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: TOOLS }));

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
