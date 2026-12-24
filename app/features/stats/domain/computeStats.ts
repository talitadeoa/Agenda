import type { MainMoonPhase, Routine } from "@shared/types";
import {
  isRoutineActiveOn,
  matchesRoutine,
} from "@features/routines/domain/routineSchedule";
import {
  forEachDayInRange,
  formatDateForURL,
  parseDateFromURL,
  startOfWeek,
} from "@shared/utils/dateUtils";
import {
  MAIN_MOON_PHASES,
  mainPhaseByStage,
  mainPhaseEmoji,
  mainPhaseLabels,
  mainPhaseShortLabels,
} from "@shared/constants/lunar";
import { MONTH_LABELS_LOWER, WEEKDAY_LABELS_SHORT } from "@shared/constants";
import { moonStageForDate } from "@api/lunar";
import type { StatsNote } from "@api/stats";

export type Granularity = "day" | "week" | "month";
export type PeriodPreset = "30d" | "3m" | "6m" | "12m" | "all";

export interface BucketSpec {
  key: string;
  label: string;
}

export interface Bucket extends BucketSpec {
  completed: number;
  total: number;
}

export interface RoutineStat {
  routineId: string;
  text: string;
  /** Ocorrências pai concluídas. */
  completed: number;
  expected: number | null;
  rate: number | null;
  /** Subtarefas concluídas (notas com `parentId`). */
  subtaskCompleted: number;
  /** Ocorrências previstas × subtarefas do template atual (aproximação). */
  subtaskExpected: number | null;
  subtaskRate: number | null;
}

/** `week`: 7 dias; `range`: N semanas agregadas por semana. */
export type RoutineChartMode = "week" | "range";

export interface RoutineChartWindow {
  startDate: string;
  endDate: string;
}

export interface RoutineBucketSeries {
  routineId: string;
  text: string;
  /** Ocorrências pai concluídas por bucket. */
  parents: number[];
  /** Subtarefas concluídas por bucket. */
  subtasks: number[];
  totalParents: number;
  totalSubtasks: number;
}

export interface RoutineWeekdaySeries {
  routineId: string;
  text: string;
  /** Ocorrências pai concluídas por dia da semana, de domingo (0) a sábado (6). */
  points: number[];
  total: number;
  /** Subtarefas concluídas por dia da semana, de domingo (0) a sábado (6). */
  subtaskPoints: number[];
  subtaskTotal: number;
}

/**
 * Série de uma subtarefa de rotina (não da rotina inteira). A chave combina
 * rotina e texto da subtarefa para que subtarefas iguais em rotinas diferentes
 * não se misturem.
 */
export interface RoutineSubtaskSeries {
  key: string;
  routineId: string;
  routineText: string;
  /** Texto normalizado usado para casar template e notas. */
  subtaskKey: string;
  text: string;
  values: number[];
  total: number;
}

export interface RoutineSubtaskWeekdaySeries {
  key: string;
  routineId: string;
  routineText: string;
  subtaskKey: string;
  text: string;
  /** Subtarefas concluídas por dia da semana, de domingo (0) a sábado (6). */
  points: number[];
  total: number;
}

export interface WordCount {
  word: string;
  count: number;
}

export interface WordTimeSeries {
  word: string;
  counts: number[];
}

export interface MoonPhaseWords {
  phase: MainMoonPhase;
  label: string;
  shortLabel: string;
  emoji: string;
  words: WordCount[];
}

export interface TimeWindow {
  startDate: string | null;
  endDate: string;
}

const MONTH_COUNT_DAYS: Record<Exclude<PeriodPreset, "all">, number> = {
  "30d": 30,
  "3m": 91,
  "6m": 183,
  "12m": 365,
};

const MAX_ALL_BUCKETS = 120;
const GRANULARITY_ORDER: Granularity[] = ["day", "week", "month"];

const STOPWORDS = new Set([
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

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

function shortLabel(date: Date): string {
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}`;
}

function presetWindowDays(preset: PeriodPreset): number | null {
  if (preset === "all") return null;
  return MONTH_COUNT_DAYS[preset];
}

export function resolveWindow(
  preset: PeriodPreset,
  offset: number,
  anchorDate: Date,
): TimeWindow {
  const anchor = new Date(
    anchorDate.getFullYear(),
    anchorDate.getMonth(),
    anchorDate.getDate(),
  );
  const windowDays = presetWindowDays(preset);

  if (windowDays === null) {
    return { startDate: null, endDate: formatDateForURL(anchor) };
  }

  const end = new Date(anchor);
  end.setDate(end.getDate() - offset * windowDays);
  const start = new Date(end);
  start.setDate(start.getDate() - (windowDays - 1));

  return { startDate: formatDateForURL(start), endDate: formatDateForURL(end) };
}

export function buildBuckets(
  granularity: Granularity,
  startDate: string,
  endDate: string,
): BucketSpec[] {
  const start = parseDateFromURL(startDate);
  const end = parseDateFromURL(endDate);
  const buckets: BucketSpec[] = [];

  if (granularity === "day") {
    const cursor = new Date(start.getFullYear(), start.getMonth(), start.getDate());
    while (cursor <= end) {
      const d = new Date(cursor);
      buckets.push({ key: formatDateForURL(d), label: shortLabel(d) });
      cursor.setDate(cursor.getDate() + 1);
    }
    return buckets;
  }

  if (granularity === "week") {
    const cursor = startOfWeek(start);
    while (cursor <= end) {
      const d = new Date(cursor);
      buckets.push({ key: formatDateForURL(d), label: shortLabel(d) });
      cursor.setDate(cursor.getDate() + 7);
    }
    return buckets;
  }

  const cursor = new Date(start.getFullYear(), start.getMonth(), 1);
  const endMonth = new Date(end.getFullYear(), end.getMonth(), 1);
  while (cursor <= endMonth) {
    const d = new Date(cursor);
    buckets.push({
      key: `${d.getFullYear()}-${pad(d.getMonth() + 1)}`,
      label: `${MONTH_LABELS_LOWER[d.getMonth()]} ${String(d.getFullYear()).slice(2)}`,
    });
    cursor.setMonth(cursor.getMonth() + 1);
  }
  return buckets;
}

export function resolveAllGranularity(
  requested: Granularity,
  startDate: string,
  endDate: string,
): Granularity {
  const startIndex = GRANULARITY_ORDER.indexOf(requested);
  for (let i = startIndex; i < GRANULARITY_ORDER.length; i += 1) {
    if (buildBuckets(GRANULARITY_ORDER[i], startDate, endDate).length <= MAX_ALL_BUCKETS) {
      return GRANULARITY_ORDER[i];
    }
  }
  return "month";
}

function bucketKeyForDate(dateStr: string, granularity: Granularity): string {
  if (granularity === "day") return dateStr;
  if (granularity === "month") return dateStr.slice(0, 7);
  return formatDateForURL(startOfWeek(parseDateFromURL(dateStr)));
}

function isUserTask(note: StatsNote): boolean {
  return note.isCheckbox && !note.routineId;
}

export function bucketizeTasks(
  taskNotes: StatsNote[],
  buckets: BucketSpec[],
  granularity: Granularity,
): Bucket[] {
  const byKey = new Map<string, Bucket>();
  for (const bucket of buckets) {
    byKey.set(bucket.key, { ...bucket, completed: 0, total: 0 });
  }

  for (const note of taskNotes) {
    if (!isUserTask(note)) continue;
    const bucket = byKey.get(bucketKeyForDate(note.date, granularity));
    if (!bucket) continue;
    bucket.total += 1;
    if (note.completed) bucket.completed += 1;
  }

  return buckets.map((bucket) => byKey.get(bucket.key)!);
}

export function taskWeekday(taskNotes: StatsNote[]): number[] {
  const counts = new Array<number>(7).fill(0);
  for (const note of taskNotes) {
    if (!isUserTask(note) || !note.completed) continue;
    counts[parseDateFromURL(note.date).getDay()] += 1;
  }
  return counts;
}

function isRoutineNote(note: StatsNote, routine: Routine | undefined): boolean {
  if (!note.routineId || !routine) return false;
  return isRoutineActiveOn(routine, note.date);
}

function subtaskTextKey(text: string): string {
  return text.trim().toLowerCase();
}

function routineSubtaskLabels(routine: Routine | undefined): Map<string, string> {
  const labels = new Map<string, string>();
  for (const subtask of routine?.subtasks ?? []) {
    const key = subtaskTextKey(subtask.text);
    if (!key || labels.has(key)) continue;
    labels.set(key, subtask.text.trim());
  }
  return labels;
}

function subtaskSeriesKey(routineId: string, subtaskKey: string): string {
  return `${routineId}::${subtaskKey}`;
}

function countExpectedRoutineOccurrences(
  routine: Routine,
  startDate: string,
  endDate: string,
): number | null {
  if (routine.type === "lunar") return null;

  let total = 0;
  forEachDayInRange(parseDateFromURL(startDate), parseDateFromURL(endDate), (cursor) => {
    if (matchesRoutine(routine, cursor)) total += 1;
  });
  return total;
}

function routineComparator(a: RoutineStat, b: RoutineStat): number {
  const rateA = a.rate ?? -1;
  const rateB = b.rate ?? -1;
  if (rateB !== rateA) return rateB - rateA;
  return b.completed - a.completed;
}

export function computeRoutineStats(
  routineNotes: StatsNote[],
  routines: Routine[],
  startDate: string,
  endDate: string,
): RoutineStat[] {
  const routinesById = new Map(routines.map((routine) => [routine.id, routine]));
  const completedByRoutine = new Map<string, number>();
  const subtasksCompletedByRoutine = new Map<string, number>();

  // Só rotinas existentes contam: ocorrências de rotinas apagadas ficam fora.
  // A ocorrência pai e cada subtarefa são contadas em separado.
  for (const note of routineNotes) {
    if (!note.completed) continue;
    const routineId = note.routineId as string;
    const routine = routinesById.get(routineId);
    if (!routine || !isRoutineActiveOn(routine, note.date)) continue;
    const target = note.parentId
      ? subtasksCompletedByRoutine
      : completedByRoutine;
    target.set(routineId, (target.get(routineId) ?? 0) + 1);
  }

  const stats: RoutineStat[] = [];
  for (const routine of routines) {
    // Rotina criada depois da janela consultada não tem dados no período.
    if (routine.startDate && routine.startDate > endDate) continue;

    const completed = completedByRoutine.get(routine.id) ?? 0;
    const subtaskCompleted = subtasksCompletedByRoutine.get(routine.id) ?? 0;
    const expected = countExpectedRoutineOccurrences(routine, startDate, endDate);
    const subtaskTemplateCount = routine.subtasks?.length ?? 0;
    const subtaskExpected =
      expected !== null && subtaskTemplateCount > 0
        ? expected * subtaskTemplateCount
        : null;
    const rate = expected && expected > 0 ? completed / expected : null;
    const subtaskRate =
      subtaskExpected && subtaskExpected > 0
        ? subtaskCompleted / subtaskExpected
        : null;
    stats.push({
      routineId: routine.id,
      text: routine.text,
      completed,
      expected,
      rate,
      subtaskCompleted,
      subtaskExpected,
      subtaskRate,
    });
  }

  return stats.sort(routineComparator);
}

/**
 * Uma série por rotina com as conclusões em cada dia da semana, separando
 * ocorrências pai de subtarefas. Só entram rotinas existentes e já criadas na
 * data da nota, então notas de rotinas apagadas ou anteriores ao início ficam
 * de fora.
 */
export function computeRoutineWeekdayByRoutine(
  routineNotes: StatsNote[],
  routines: Routine[],
  routineIds?: string[],
): RoutineWeekdaySeries[] {
  const routinesById = new Map(routines.map((routine) => [routine.id, routine]));
  const seriesById = new Map<string, RoutineWeekdaySeries>();

  for (const routine of routines) {
    if (routineIds && !routineIds.includes(routine.id)) continue;
    seriesById.set(routine.id, {
      routineId: routine.id,
      text: routine.text,
      points: new Array<number>(7).fill(0),
      total: 0,
      subtaskPoints: new Array<number>(7).fill(0),
      subtaskTotal: 0,
    });
  }

  for (const note of routineNotes) {
    if (!note.completed) continue;
    const routineId = note.routineId as string;
    if (!isRoutineNote(note, routinesById.get(routineId))) continue;
    const series = seriesById.get(routineId);
    if (!series) continue;

    const weekday = parseDateFromURL(note.date).getDay();
    if (note.parentId) {
      series.subtaskPoints[weekday] += 1;
      series.subtaskTotal += 1;
    } else {
      series.points[weekday] += 1;
      series.total += 1;
    }
  }

  return [...seriesById.values()]
    .filter((series) => series.total > 0 || series.subtaskTotal > 0)
    .sort(
      (a, b) =>
        b.total + b.subtaskTotal - (a.total + a.subtaskTotal) ||
        a.text.localeCompare(b.text),
    );
}

/**
 * Janela do gráfico por rotina: uma semana (7 dias) ou um range de N semanas
 * terminando na semana selecionada. `weekOffset` conta semanas para trás a
 * partir da semana atual, que começa na segunda-feira.
 */
export function resolveRoutineChartWindow(
  mode: RoutineChartMode,
  weekOffset: number,
  rangeWeeks: number,
  anchorDate: Date,
): RoutineChartWindow {
  const weeks = mode === "week" ? 1 : Math.max(1, Math.floor(rangeWeeks));
  const offset = Math.max(0, Math.floor(weekOffset));

  const endWeekStart = startOfWeek(anchorDate);
  endWeekStart.setDate(endWeekStart.getDate() - offset * 7);
  const startWeekStart = new Date(endWeekStart);
  startWeekStart.setDate(startWeekStart.getDate() - (weeks - 1) * 7);
  const end = new Date(endWeekStart);
  end.setDate(end.getDate() + 6);

  return {
    startDate: formatDateForURL(startWeekStart),
    endDate: formatDateForURL(end),
  };
}

/**
 * Granularidade dos buckets do gráfico por rotina: dias na semana, semanas em
 * ranges curtos e meses em ranges longos (acima de 12 semanas).
 */
export function routineChartBucketGranularity(
  mode: RoutineChartMode,
  rangeWeeks: number,
): Granularity {
  if (mode === "week") return "day";
  return rangeWeeks > 12 ? "month" : "week";
}

/**
 * Buckets do gráfico por rotina: dias (seg→dom) na semana, uma entrada por
 * semana em ranges curtos ou uma entrada por mês em ranges longos.
 */
export function buildRoutineChartBuckets(
  mode: RoutineChartMode,
  startDate: string,
  endDate: string,
  rangeWeeks = 1,
): BucketSpec[] {
  if (mode === "range") {
    return buildBuckets(
      routineChartBucketGranularity(mode, rangeWeeks),
      startDate,
      endDate,
    );
  }

  const buckets: BucketSpec[] = [];
  forEachDayInRange(parseDateFromURL(startDate), parseDateFromURL(endDate), (cursor) => {
    buckets.push({
      key: formatDateForURL(cursor),
      label: `${WEEKDAY_LABELS_SHORT[cursor.getDay()]} ${cursor.getDate()}`,
    });
  });
  return buckets;
}

/**
 * Uma série por rotina com as conclusões em cada bucket, separando ocorrências
 * pai das subtarefas. Só rotinas existentes entram, e cada nota respeita a data
 * de criação da rotina.
 */
export function computeRoutineBucketSeries(
  routineNotes: StatsNote[],
  routines: Routine[],
  buckets: BucketSpec[],
  granularity: Granularity,
  routineIds?: string[],
): RoutineBucketSeries[] {
  const bucketIndex = new Map<string, number>();
  buckets.forEach((bucket, index) => bucketIndex.set(bucket.key, index));

  const routinesById = new Map(routines.map((routine) => [routine.id, routine]));
  const seriesById = new Map<string, RoutineBucketSeries>();

  for (const routine of routines) {
    if (routineIds && !routineIds.includes(routine.id)) continue;
    seriesById.set(routine.id, {
      routineId: routine.id,
      text: routine.text,
      parents: new Array<number>(buckets.length).fill(0),
      subtasks: new Array<number>(buckets.length).fill(0),
      totalParents: 0,
      totalSubtasks: 0,
    });
  }

  for (const note of routineNotes) {
    if (!note.completed) continue;
    const routineId = note.routineId as string;
    const routine = routinesById.get(routineId);
    if (!routine || !isRoutineActiveOn(routine, note.date)) continue;
    const series = seriesById.get(routineId);
    if (!series) continue;
    const index = bucketIndex.get(bucketKeyForDate(note.date, granularity));
    if (index === undefined) continue;

    if (note.parentId) {
      series.subtasks[index] += 1;
      series.totalSubtasks += 1;
    } else {
      series.parents[index] += 1;
      series.totalParents += 1;
    }
  }

  return [...seriesById.values()]
    .filter((series) => series.totalParents + series.totalSubtasks > 0)
    .sort(
      (a, b) =>
        b.totalParents + b.totalSubtasks - (a.totalParents + a.totalSubtasks) ||
        a.text.localeCompare(b.text),
    );
}

/**
 * Uma série por subtarefa concluída, agregada nos mesmos buckets do gráfico de
 * rotinas. O texto da nota é casado com o template da rotina para usar o nome
 * atual da subtarefa; subtarefas criadas na mão entram pelo próprio texto.
 */
export function computeRoutineSubtaskBucketSeries(
  routineNotes: StatsNote[],
  routines: Routine[],
  buckets: BucketSpec[],
  granularity: Granularity,
  routineIds?: string[],
): RoutineSubtaskSeries[] {
  const bucketIndex = new Map<string, number>();
  buckets.forEach((bucket, index) => bucketIndex.set(bucket.key, index));

  const routinesById = new Map(routines.map((routine) => [routine.id, routine]));
  const seriesByKey = new Map<string, RoutineSubtaskSeries>();

  for (const note of routineNotes) {
    if (!note.completed || !note.parentId) continue;
    const routineId = note.routineId as string;
    if (routineIds && !routineIds.includes(routineId)) continue;
    const routine = routinesById.get(routineId);
    if (!routine || !isRoutineActiveOn(routine, note.date)) continue;
    const index = bucketIndex.get(bucketKeyForDate(note.date, granularity));
    if (index === undefined) continue;

    const subtaskKey = subtaskTextKey(note.text);
    if (!subtaskKey) continue;
    const key = subtaskSeriesKey(routineId, subtaskKey);
    let series = seriesByKey.get(key);
    if (!series) {
      series = {
        key,
        routineId,
        routineText: routine.text,
        subtaskKey,
        text: routineSubtaskLabels(routine).get(subtaskKey) ?? note.text.trim(),
        values: new Array<number>(buckets.length).fill(0),
        total: 0,
      };
      seriesByKey.set(key, series);
    }
    series.values[index] += 1;
    series.total += 1;
  }

  return [...seriesByKey.values()].sort(
    (a, b) =>
      b.total - a.total ||
      a.routineText.localeCompare(b.routineText) ||
      a.text.localeCompare(b.text),
  );
}

/**
 * Uma série por subtarefa concluída com a contagem em cada dia da semana.
 * Mesmas regras de `computeRoutineSubtaskBucketSeries` para rotinas existentes,
 * ativas na data e opcionalmente restritas a um conjunto de rotinas.
 */
export function computeRoutineSubtaskWeekday(
  routineNotes: StatsNote[],
  routines: Routine[],
  routineIds?: string[],
): RoutineSubtaskWeekdaySeries[] {
  const routinesById = new Map(routines.map((routine) => [routine.id, routine]));
  const seriesByKey = new Map<string, RoutineSubtaskWeekdaySeries>();

  for (const note of routineNotes) {
    if (!note.completed || !note.parentId) continue;
    const routineId = note.routineId as string;
    if (routineIds && !routineIds.includes(routineId)) continue;
    const routine = routinesById.get(routineId);
    if (!routine || !isRoutineActiveOn(routine, note.date)) continue;

    const subtaskKey = subtaskTextKey(note.text);
    if (!subtaskKey) continue;
    const key = subtaskSeriesKey(routineId, subtaskKey);
    let series = seriesByKey.get(key);
    if (!series) {
      series = {
        key,
        routineId,
        routineText: routine.text,
        subtaskKey,
        text: routineSubtaskLabels(routine).get(subtaskKey) ?? note.text.trim(),
        points: new Array<number>(7).fill(0),
        total: 0,
      };
      seriesByKey.set(key, series);
    }

    const weekday = parseDateFromURL(note.date).getDay();
    series.points[weekday] += 1;
    series.total += 1;
  }

  return [...seriesByKey.values()].sort(
    (a, b) =>
      b.total - a.total ||
      a.routineText.localeCompare(b.routineText) ||
      a.text.localeCompare(b.text),
  );
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((word) => word.length >= 3 && !STOPWORDS.has(word));
}

export function topWords(taskNotes: StatsNote[], limit = 12): WordCount[] {
  const counts = new Map<string, number>();
  for (const note of taskNotes) {
    if (!isUserTask(note)) continue;
    for (const word of tokenize(note.text)) {
      counts.set(word, (counts.get(word) ?? 0) + 1);
    }
  }

  return [...counts.entries()]
    .map(([word, count]) => ({ word, count }))
    .sort((a, b) => b.count - a.count || a.word.localeCompare(b.word))
    .slice(0, limit);
}

export function wordsOverTime(
  taskNotes: StatsNote[],
  buckets: BucketSpec[],
  granularity: Granularity,
  words: string[],
): WordTimeSeries[] {
  const bucketIndex = new Map<string, number>();
  buckets.forEach((bucket, index) => bucketIndex.set(bucket.key, index));

  const seriesByWord = new Map<string, WordTimeSeries>();
  for (const word of words) {
    seriesByWord.set(word, { word, counts: new Array<number>(buckets.length).fill(0) });
  }

  for (const note of taskNotes) {
    if (!isUserTask(note)) continue;
    const index = bucketIndex.get(bucketKeyForDate(note.date, granularity));
    if (index === undefined) continue;
    for (const token of tokenize(note.text)) {
      const series = seriesByWord.get(token);
      if (series) series.counts[index] += 1;
    }
  }

  return words.map((word) => seriesByWord.get(word)!);
}

export function wordsByMoonPhase(taskNotes: StatsNote[], limit = 20): MoonPhaseWords[] {
  const countsByPhase = new Map<MainMoonPhase, Map<string, number>>();
  for (const phase of MAIN_MOON_PHASES) {
    countsByPhase.set(phase, new Map());
  }

  const phaseCache = new Map<string, MainMoonPhase>();
  for (const note of taskNotes) {
    if (!isUserTask(note)) continue;
    let phase = phaseCache.get(note.date);
    if (!phase) {
      phase = mainPhaseByStage[moonStageForDate(note.date)];
      phaseCache.set(note.date, phase);
    }
    const counts = countsByPhase.get(phase);
    if (!counts) continue;
    for (const word of tokenize(note.text)) {
      counts.set(word, (counts.get(word) ?? 0) + 1);
    }
  }

  return MAIN_MOON_PHASES.map((phase) => {
    const words = [...(countsByPhase.get(phase) ?? new Map<string, number>()).entries()]
      .map(([word, count]) => ({ word, count }))
      .sort((a, b) => b.count - a.count || a.word.localeCompare(b.word))
      .slice(0, limit);
    return {
      phase,
      label: mainPhaseLabels[phase],
      shortLabel: mainPhaseShortLabels[phase],
      emoji: mainPhaseEmoji[phase],
      words,
    };
  }).filter((group) => group.words.length > 0);
}

export function moonPhaseResolver(date: string): MainMoonPhase {
  return mainPhaseByStage[moonStageForDate(date)];
}

export function splitNotes(notes: StatsNote[]): {
  taskNotes: StatsNote[];
  routineNotes: StatsNote[];
} {
  return {
    taskNotes: notes.filter((note) => !note.routineId),
    routineNotes: notes.filter((note) => note.routineId),
  };
}
