/**
 * Time Blocking — utilitários puros (sem React, sem infraestrutura).
 *
 * Um bloco vive ancorado no dia da nota (`notes.date`) e é descrito por
 * `startTime`/`endTime` no formato "HH:MM" (24h). "24:00" é aceito como fim do
 * dia (o Postgres também aceita `24:00:00` numa coluna `time`).
 *
 * Notas com `endTime` menor que `startTime` são tratadas como "termina no dia
 * seguinte" e renderizadas até o fim do dia ancorado — a nota continua sendo de
 * um único dia; o horário original é preservado no texto do bloco.
 */

import type { NoteBlock } from "@shared/types";
import { extractTags, normalizeTagValue } from "@shared/utils/tags";

export const MINUTES_PER_DAY = 1440;
export const TIME_SNAP_MINUTES = 15;
export const DEFAULT_START_MINUTES = 6 * 60;
export const DEFAULT_END_MINUTES = 23 * 60;
export const MIN_BLOCK_MINUTES = TIME_SNAP_MINUTES;
export const DEFAULT_BLOCK_MINUTES = 30;
export const CATEGORY_COLOR_COUNT = 6;

/**
 * Limites de altura útil do cartão, em minutos de duração (a altura é
 * proporcional: 1 h = `HOUR_HEIGHT` no componente).
 *
 * - até 45 min (~45 px): cabe **uma linha** — horário de início + texto;
 * - até 90 min (~93 px): texto em até duas linhas + intervalo, sem metadados;
 * - acima disso: cartão completo (texto, intervalo e metadados).
 */
export const COMPACT_BLOCK_MAX_MINUTES = 45;
export const TIGHT_BLOCK_MAX_MINUTES = 90;

export const NO_CATEGORY_KEY = "";

const TIME_PATTERN = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/;

/** "09:30" → 570. Aceita "9:30", "09:30:00" e "24:00". Inválido → null. */
export function parseTimeToMinutes(value: string | null | undefined): number | null {
  if (typeof value !== "string") return null;
  const match = TIME_PATTERN.exec(value.trim());
  if (!match) return null;

  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (!Number.isInteger(hours) || !Number.isInteger(minutes)) return null;
  if (minutes < 0 || minutes > 59) return null;
  if (hours === 24 && minutes === 0) return MINUTES_PER_DAY;
  if (hours < 0 || hours > 23) return null;

  return hours * 60 + minutes;
}

/** 570 → "09:30"; 1440 → "24:00". Fora da faixa é recortado no dia. */
export function formatMinutesToTime(minutes: number): string {
  const safe = Math.min(
    MINUTES_PER_DAY,
    Math.max(0, Math.round(Number.isFinite(minutes) ? minutes : 0)),
  );
  const hours = Math.floor(safe / 60);
  const rest = safe % 60;
  return `${String(hours).padStart(2, "0")}:${String(rest).padStart(2, "0")}`;
}

/** Normaliza qualquer horário válido para "HH:MM"; inválido → undefined. */
export function normalizeTimeValue(value: string | null | undefined): string | undefined {
  const minutes = parseTimeToMinutes(value);
  return minutes === null ? undefined : formatMinutesToTime(minutes);
}

/** Arredonda para o passo (15 min por padrão). */
export function snapMinutes(minutes: number, step = TIME_SNAP_MINUTES): number {
  if (!Number.isFinite(minutes)) return 0;
  const safeStep = step > 0 ? step : TIME_SNAP_MINUTES;
  return Math.round(minutes / safeStep) * safeStep;
}

/** Mantém o bloco inteiro dentro do dia. */
export function clampBlockStart(startMin: number, durationMin: number): number {
  const maxStart = Math.max(0, MINUTES_PER_DAY - Math.max(MIN_BLOCK_MINUTES, durationMin));
  return Math.min(maxStart, Math.max(0, Math.round(startMin)));
}

/** Mantém o fim entre (início + mínimo) e o fim do dia. */
export function clampBlockEnd(endMin: number, startMin: number): number {
  return Math.min(
    MINUTES_PER_DAY,
    Math.max(startMin + MIN_BLOCK_MINUTES, Math.round(endMin)),
  );
}

export interface ResolvedNoteTimes {
  startMin: number;
  endMin: number;
  durationMin: number;
  /** O horário de término salvo cai no dia seguinte. */
  endsNextDay: boolean;
  startTime: string;
  endTime: string;
}

/**
 * Lê os horários da nota. Só há bloco quando existe `startTime` válido; sem
 * `endTime` (ou com fim inválido/zero) assume `DEFAULT_BLOCK_MINUTES`.
 */
export function resolveNoteTimes(note: Pick<NoteBlock, "startTime" | "endTime">): ResolvedNoteTimes | null {
  const startMin = parseTimeToMinutes(note.startTime);
  if (startMin === null || startMin >= MINUTES_PER_DAY) return null;

  const rawEnd = parseTimeToMinutes(note.endTime);
  const endsNextDay = rawEnd !== null && rawEnd < startMin;
  const endMin =
    rawEnd === null || rawEnd === startMin
      ? Math.min(MINUTES_PER_DAY, startMin + DEFAULT_BLOCK_MINUTES)
      : endsNextDay
        ? MINUTES_PER_DAY
        : clampBlockEnd(rawEnd, startMin);

  return {
    startMin,
    endMin,
    durationMin: endMin - startMin,
    endsNextDay,
    startTime: formatMinutesToTime(startMin),
    endTime: note.endTime ? normalizeTimeValue(note.endTime) ?? formatMinutesToTime(endMin) : formatMinutesToTime(endMin),
  };
}

export function isNoteScheduled(note: Pick<NoteBlock, "startTime" | "endTime">): boolean {
  return resolveNoteTimes(note) !== null;
}

export interface LaneAssignment {
  lane: number;
  laneCount: number;
}

interface LaneInput {
  id: string;
  startMin: number;
  endMin: number;
}

/**
 * Distribui blocos que se sobrepõem em faixas laterais (como no Google
 * Calendar). Blocos sem sobreposição ficam na faixa 0 com `laneCount = 1`.
 */
export function assignLanes(blocks: LaneInput[]): Map<string, LaneAssignment> {
  const result = new Map<string, LaneAssignment>();
  const sorted = [...blocks].sort(
    (a, b) => a.startMin - b.startMin || a.endMin - b.endMin,
  );

  let cluster: LaneInput[] = [];
  let clusterEnd = Number.NEGATIVE_INFINITY;

  const flushCluster = () => {
    if (cluster.length === 0) return;

    const laneEnds: number[] = [];
    const lanesById = new Map<string, number>();

    for (const block of cluster) {
      let lane = laneEnds.findIndex((end) => end <= block.startMin);
      if (lane === -1) {
        lane = laneEnds.length;
        laneEnds.push(block.endMin);
      } else {
        laneEnds[lane] = block.endMin;
      }
      lanesById.set(block.id, lane);
    }

    for (const block of cluster) {
      result.set(block.id, {
        lane: lanesById.get(block.id) ?? 0,
        laneCount: laneEnds.length,
      });
    }

    cluster = [];
    clusterEnd = Number.NEGATIVE_INFINITY;
  };

  for (const block of sorted) {
    if (cluster.length > 0 && block.startMin >= clusterEnd) flushCluster();
    cluster.push(block);
    clusterEnd = Math.max(clusterEnd, block.endMin);
  }
  flushCluster();

  return result;
}

export interface DayTimeBlock extends ResolvedNoteTimes {
  id: string;
  dateStr: string;
  text: string;
  isCheckbox: boolean;
  completed: boolean;
  parentId?: string;
  /** Presente quando o bloco vem de uma ocorrência de rotina. */
  routineId?: string;
  /**
   * Bloco de prévia: uma ocorrência de rotina que ainda não virou nota naquele
   * dia (as notas de rotina só são criadas no dia corrente). Editar o horário
   * de um bloco de prévia altera o horário da rotina.
   */
  isRoutinePreview: boolean;
  category: string;
  categoryIndex: number;
  lane: number;
  laneCount: number;
}

/**
 * Id sintético de um bloco de prévia de rotina (não é uma nota persistida).
 * Mantém o id estável entre renders: o mesmo bloco é reconhecido ao arrastar.
 */
export const ROUTINE_PREVIEW_ID_PREFIX = "routine-preview:";

export function buildRoutinePreviewId(routineId: string): string {
  return `${ROUTINE_PREVIEW_ID_PREFIX}${routineId}`;
}

export function isRoutinePreviewId(id: string): boolean {
  return id.startsWith(ROUTINE_PREVIEW_ID_PREFIX);
}

/** Id da rotina a partir do id sintético do bloco (null quando não é prévia). */
export function routineIdFromPreviewId(id: string): string | null {
  return isRoutinePreviewId(id) ? id.slice(ROUTINE_PREVIEW_ID_PREFIX.length) : null;
}

export function categoryKeyOfText(text: string | null | undefined): string {
  const [tag] = extractTags(text);
  return tag ? normalizeTagValue(tag) : NO_CATEGORY_KEY;
}

export function categoryLabelOfText(text: string | null | undefined): string {
  const [tag] = extractTags(text);
  return tag ?? "";
}

/** Índice de cor estável por categoria (não depende da ordem da semana). */
export function categoryColorIndex(categoryKey: string): number {
  const key = normalizeTagValue(categoryKey);
  let hash = 2166136261;
  for (let i = 0; i < key.length; i += 1) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash) % CATEGORY_COLOR_COUNT;
}

/** Notas que viram bloco: tarefas de topo (sem subtarefas) com horário. */
export function buildDayTimeBlocks(
  notes: NoteBlock[],
  dateStr: string,
): DayTimeBlock[] {
  const scheduled: Array<Omit<DayTimeBlock, "lane" | "laneCount">> = [];
  // Só ocorrências reais contam como "materializadas": a própria prévia também
  // carrega `routineId`, e incluí-la aqui descartaria o bloco que ela representa.
  const routineIdsWithNotes = new Set(
    notes
      .filter(
        (note) =>
          note.routineId && !note.parentId && !isRoutinePreviewId(note.id),
      )
      .map((note) => note.routineId as string),
  );

  for (const note of notes) {
    if (note.parentId) continue;
    const times = resolveNoteTimes(note);
    if (!times) continue;

    // Bloco de prévia que já virou nota real não é desenhado duas vezes.
    const routinePreviewId = routineIdFromPreviewId(note.id);
    if (routinePreviewId && routineIdsWithNotes.has(routinePreviewId)) continue;

    const category = categoryKeyOfText(note.text);
    scheduled.push({
      ...times,
      id: note.id,
      dateStr,
      text: note.text,
      isCheckbox: note.isCheckbox,
      completed: note.completed,
      parentId: note.parentId,
      routineId: note.routineId ?? routinePreviewId ?? undefined,
      isRoutinePreview: isRoutinePreviewId(note.id),
      category,
      categoryIndex: categoryColorIndex(category),
    });
  }

  const lanes = assignLanes(scheduled);

  return scheduled
    .map((block) => ({
      ...block,
      lane: lanes.get(block.id)?.lane ?? 0,
      laneCount: lanes.get(block.id)?.laneCount ?? 1,
    }))
    .sort((a, b) => a.startMin - b.startMin || a.id.localeCompare(b.id));
}

export function buildWeekTimeBlocks(
  notesByDate: Record<string, NoteBlock[]>,
): Record<string, DayTimeBlock[]> {
  const result: Record<string, DayTimeBlock[]> = {};
  for (const [dateStr, notes] of Object.entries(notesByDate)) {
    result[dateStr] = buildDayTimeBlocks(notes ?? [], dateStr);
  }
  return result;
}

/** Notas ainda sem horário (continuam visíveis, fora da grade). */
export function selectUnscheduledNotes(notes: NoteBlock[]): NoteBlock[] {
  return notes.filter(
    (note) =>
      !note.parentId &&
      !isNoteScheduled(note) &&
      note.text.trim().length > 0 &&
      routineIdFromPreviewId(note.id) === null,
  );
}

export type TimeBlockDensity = "compact" | "tight" | "full";

/**
 * Quanta informação cabe no cartão, a partir da duração.
 *
 * O texto da nota é a prioridade: em blocos curtos (o clássico 30 min) a linha
 * vira "09:00 Texto da nota", sem a linha de horário/metadados que roubava a
 * altura toda. A categoria continua legível pela cor e a rotina pela borda
 * tracejada.
 */
export function resolveTimeBlockDensity(
  durationMin: number,
): TimeBlockDensity {
  if (!Number.isFinite(durationMin)) return "full";
  if (durationMin <= COMPACT_BLOCK_MAX_MINUTES) return "compact";
  if (durationMin <= TIGHT_BLOCK_MAX_MINUTES) return "tight";
  return "full";
}

export interface WeekCategory {
  key: string;
  label: string;
  colorIndex: number;
  count: number;
}

/** Categorias da semana (primeira tag de cada tarefa), da mais usada à menos. */
export function collectWeekCategories(
  notesByDate: Record<string, NoteBlock[]>,
): WeekCategory[] {
  const counts = new Map<string, { label: string; count: number }>();

  for (const notes of Object.values(notesByDate)) {
    for (const note of notes ?? []) {
      if (note.parentId) continue;
      if (!note.text.trim()) continue;
      const key = categoryKeyOfText(note.text);
      const label = categoryLabelOfText(note.text);
      const current = counts.get(key);
      if (current) {
        current.count += 1;
      } else {
        counts.set(key, { label, count: 1 });
      }
    }
  }

  return Array.from(counts.entries())
    .map(([key, value]) => ({
      key,
      label: value.label || "Sem categoria",
      colorIndex: categoryColorIndex(key),
      count: value.count,
    }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, "pt-BR"));
}

export interface TimeWindow {
  startMin: number;
  endMin: number;
}

/**
 * Janela visível do eixo: 06:00–23:00 por padrão, expandida (em horas cheias)
 * quando existem blocos fora desse intervalo.
 */
export function resolveTimeWindow(
  blocks: Array<Pick<DayTimeBlock, "startMin" | "endMin">>,
  defaults: TimeWindow = { startMin: DEFAULT_START_MINUTES, endMin: DEFAULT_END_MINUTES },
): TimeWindow {
  let startMin = defaults.startMin;
  let endMin = defaults.endMin;

  for (const block of blocks) {
    const floorHour = Math.floor(block.startMin / 60) * 60;
    const ceilHour = Math.ceil(block.endMin / 60) * 60;
    startMin = Math.min(startMin, floorHour);
    endMin = Math.max(endMin, ceilHour);
  }

  return {
    startMin: Math.max(0, startMin),
    endMin: Math.min(MINUTES_PER_DAY, Math.max(startMin + 60, endMin)),
  };
}

export function resolveHourMarks(window: TimeWindow): number[] {
  const marks: number[] = [];
  for (let minute = window.startMin; minute <= window.endMin; minute += 60) {
    marks.push(minute);
  }
  return marks;
}

export function minutesToPixels(minutes: number, hourHeight: number): number {
  return (minutes / 60) * hourHeight;
}

export function pixelsToMinutes(pixels: number, hourHeight: number): number {
  if (hourHeight <= 0) return 0;
  return (pixels / hourHeight) * 60;
}

/** Converte o deslocamento vertical do ponteiro em minutos (com snap). */
export function deltaYToMinutes(deltaY: number, hourHeight: number): number {
  return snapMinutes(pixelsToMinutes(deltaY, hourHeight));
}

export interface SlotRange {
  startMin: number;
  endMin: number;
}

/**
 * Intervalo de bloco a partir de um clique no espaço vazio da coluna.
 *
 * `offsetY` é a distância em pixels do topo da grade (a coluna começa na janela
 * visível), então o horário é a janela + o deslocamento, arredondado para 15
 * min. Se o bloco não couber até o fim da janela, o início recua para caber;
 * nunca sai do dia. Usado pelo "clique no vazio" do Time blocking.
 */
export function resolveSlotRangeFromOffset(
  offsetY: number,
  window: TimeWindow,
  hourHeight: number,
  durationMin: number = DEFAULT_BLOCK_MINUTES,
): SlotRange {
  const duration = Math.max(MIN_BLOCK_MINUTES, Math.round(durationMin));
  const rawMinutes = window.startMin + pixelsToMinutes(offsetY, hourHeight);
  const latestStart = Math.max(window.startMin, window.endMin - duration);
  const startMin = clampBlockStart(
    Math.min(Math.max(window.startMin, snapMinutes(rawMinutes)), latestStart),
    duration,
  );

  return {
    startMin,
    endMin: Math.min(MINUTES_PER_DAY, startMin + duration),
  };
}

/** Novo início ao mover (preserva duração e mantém o bloco dentro do dia). */
export function resolveMovedStart(
  originStartMin: number,
  durationMin: number,
  deltaMinutes: number,
): number {
  return clampBlockStart(originStartMin + deltaMinutes, durationMin);
}

/** Novo fim ao redimensionar (preserva o início). */
export function resolveResizedEnd(
  startMin: number,
  originEndMin: number,
  deltaMinutes: number,
): number {
  return clampBlockEnd(originEndMin + deltaMinutes, startMin);
}

export interface BlockScheduleUpdate {
  startTime: string;
  endTime: string;
}

export function buildMoveUpdate(startMin: number, durationMin: number): BlockScheduleUpdate {
  const start = clampBlockStart(snapMinutes(startMin), durationMin);
  return {
    startTime: formatMinutesToTime(start),
    endTime: formatMinutesToTime(start + durationMin),
  };
}

export function buildResizeUpdate(startMin: number, endMin: number): BlockScheduleUpdate {
  const start = clampBlockStart(snapMinutes(startMin), MIN_BLOCK_MINUTES);
  const end = clampBlockEnd(snapMinutes(endMin), start);
  return {
    startTime: formatMinutesToTime(start),
    endTime: formatMinutesToTime(end),
  };
}

/** Próximo horário livre (usado ao agendar uma nota sem horário). */
export function suggestStartMinutes(
  blocks: Array<Pick<DayTimeBlock, "startMin" | "endMin">>,
  fallback = 9 * 60,
): number {
  const sorted = [...blocks].sort((a, b) => a.startMin - b.startMin);
  let candidate = fallback;

  for (const block of sorted) {
    if (block.endMin <= candidate) continue;
    if (block.startMin >= candidate + MIN_BLOCK_MINUTES) break;
    candidate = snapMinutes(block.endMin);
  }

  return clampBlockStart(candidate, DEFAULT_BLOCK_MINUTES);
}

/**
 * Troca a categoria (primeira tag) do texto, preservando as demais tags.
 */
export function applyCategoryToText(text: string, nextCategory: string): string {
  const currentKey = categoryKeyOfText(text);
  const nextKey = normalizeTagValue(nextCategory);
  if (currentKey === nextKey) return text;

  const [currentTag] = extractTags(text);
  let base = text;
  if (currentTag) {
    base = base.replace(new RegExp(`#${escapeRegExp(currentTag)}(?![\\p{L}\\p{N}_-])`, "u"), " ");
  }
  base = base.replace(/[ \t]{2,}/g, " ").trim();

  if (!nextKey) return base;
  return base.trim() ? `${base.trim()} #${nextKey}` : `#${nextKey}`;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
