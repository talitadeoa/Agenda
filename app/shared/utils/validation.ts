import { generateId } from "@shared/utils/dateUtils";
import { normalizeCompletedAt } from "@shared/utils/completionTimestamp";
import { DEFAULT_META_TEXTURE, META_TEXTURES } from "@shared/constants/metas";
import { normalizeTimeValue, parseTimeToMinutes } from "@shared/utils/timeBlocking";
import type {
  BacklogItem,
  BacklogSubtask,
  DayMood,
  DayMoodHistoryEntry,
  Meta,
  MetaPeriod,
  NoteBlock,
  Routine,
  Page,
  Project,
  RoutineWeekdayTime,
} from "@shared/types";
import { DAY_MOOD_NOTE_MAX_LENGTH } from "@shared/constants/emojiUsage";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isValidUuid(value: string | undefined | null): boolean {
  if (!value) return false;
  return UUID_REGEX.test(value);
}

function stripHtml(text: string, preserveLines = false): string {
  const hasMarkup = text.includes("<") || text.includes("&");
  if (!hasMarkup) {
    if (!preserveLines) return text;
    return text
      .replace(/\r\n?/g, "\n")
      .split("\n")
      .map((line) => line.replace(/[ \t]+/g, " ").trim())
      .join("\n")
      .trim();
  }
  const cleaned = text
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(?:div|p|h[1-6]|li|tr)[^>]*>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'");
  if (!preserveLines) {
    return cleaned
      .replace(/\s*\n\s*/g, " ")
      .replace(/  +/g, " ")
      .trim();
  }
  return cleaned
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.replace(/[ \t]+/g, " ").trim())
    .join("\n")
    .trim();
}

const PAGE_TAG_TOKEN_PREFIX = "__PAGE_TAG_TOKEN_";
const PAGE_LINE_MARKER = "\u0001";
const PAGE_BLOCK_TAGS =
  "div|p|li|ul|ol|blockquote|h[1-6]|tr|table|tbody|thead|section|article";
type InlineFormatTag = "strong" | "em" | "u";

function extractInlineStyleFormats(attributes: string): InlineFormatTag[] {
  const styleMatch = attributes.match(
    /\bstyle\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i,
  );
  const styleValue = (styleMatch?.[1] ?? styleMatch?.[2] ?? styleMatch?.[3] ?? "")
    .toLowerCase();
  if (!styleValue) return [];

  const formats: InlineFormatTag[] = [];
  if (/(?:^|;)\s*font-weight\s*:\s*(?:bold|[6-9]00)\b/.test(styleValue)) {
    formats.push("strong");
  }
  if (/(?:^|;)\s*font-style\s*:\s*italic\b/.test(styleValue)) {
    formats.push("em");
  }
  if (/(?:^|;)\s*text-decoration(?:-line)?\s*:\s*[^;]*\bunderline\b/.test(styleValue)) {
    formats.push("u");
  }
  return formats;
}

export function sanitizePageContent(input: string): string {
  const raw = String(input ?? "").replace(/\r\n?/g, "\n");
  if (!raw) return "";

  const tokens: string[] = [];
  const makeToken = (value: string) => {
    const token = `${PAGE_TAG_TOKEN_PREFIX}${tokens.length}__`;
    tokens.push(value);
    return token;
  };

  let text = raw;
  const spanFormatStack: InlineFormatTag[][] = [];

  text = text.replace(/<span\b([^>]*)>|<\/span\s*>/gi, (match: string, attributes?: string) => {
    if (match[1] === "/") {
      const formats = spanFormatStack.pop() ?? [];
      if (formats.length === 0) return "";
      return [...formats].reverse().map((tag) => makeToken(`</${tag}>`)).join("");
    }

    const formats = extractInlineStyleFormats(attributes ?? "");
    spanFormatStack.push(formats);
    if (formats.length === 0) return "";
    return formats.map((tag) => makeToken(`<${tag}>`)).join("");
  });

  text = text.replace(
    new RegExp(
      `<(${PAGE_BLOCK_TAGS})\\b[^>]*>\\s*<br\\s*\\/?>\\s*<\\/\\1\\s*>`,
      "gi",
    ),
    "<$1></$1>",
  );

  text = text.replace(
    new RegExp(
      `<\\/(?:${PAGE_BLOCK_TAGS})[^>]*>(?!\\s*<(?:${PAGE_BLOCK_TAGS}|br)\\b)`,
      "gi",
    ),
    PAGE_LINE_MARKER,
  );
  text = text.replace(
    new RegExp(`<(?:${PAGE_BLOCK_TAGS})[^>]*>`, "gi"),
    PAGE_LINE_MARKER,
  );

  text = text.replace(/<br\s*\/?>/gi, () => makeToken("<br>"));
  text = text.replace(/<(\/?)\s*(strong|b|em|i|u)\b[^>]*>/gi, (_, slash: string, tag: string) => {
    const lower = tag.toLowerCase();
    const normalized =
      lower === "b" ? "strong" :
      lower === "i" ? "em" :
      lower;
    return makeToken(slash ? `</${normalized}>` : `<${normalized}>`);
  });

  text = text.replace(/<[^>]*>/g, "");

  text = text
    .replace(/&nbsp;/gi, " ")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'");

  text = text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

  text = text.replace(/\u0001/g, "\n");
  text = text.replace(/\n{3,}/g, "\n\n").trim();
  text = text.replace(/\n/g, "<br>");

  while (spanFormatStack.length > 0) {
    const formats = spanFormatStack.pop() ?? [];
    for (let index = formats.length - 1; index >= 0; index -= 1) {
      text += makeToken(`</${formats[index]}>`);
    }
  }

  text = text.replace(/__PAGE_TAG_TOKEN_(\d+)__/g, (_, index: string) => {
    const i = Number(index);
    return Number.isFinite(i) && tokens[i] ? tokens[i] : "";
  });

  return text;
}

export function sanitizeBacklogSubtasks(input: unknown): BacklogSubtask[] {
  if (!Array.isArray(input)) return [];

  return input.filter(Boolean).map((subtask: Partial<BacklogSubtask>) => {
    const completed = !!subtask?.completed;
    const completedAt = completed
      ? normalizeCompletedAt(subtask?.completedAt)
      : undefined;

    return {
      id: isValidUuid(subtask?.id) ? (subtask.id as string) : generateId(),
      text: typeof subtask?.text === "string" ? stripHtml(subtask.text, true) : "",
      completed,
      ...(completedAt ? { completedAt } : {}),
    };
  });
}

export function sanitizeBacklogItem(input: Partial<BacklogItem>): BacklogItem {
  const completed = !!input.completed;
  const completedAt = completed ? normalizeCompletedAt(input.completedAt) : undefined;
  const subtasks = sanitizeBacklogSubtasks(input.subtasks);
  const section = sanitizeProjectSection(input.section);
  const scheduledDate = sanitizeIsoDate(input.scheduledDate);
  const order =
    typeof input.order === "number" &&
    Number.isFinite(input.order) &&
    Number.isInteger(input.order) &&
    input.order >= 0
      ? input.order
      : undefined;

  return {
    id: isValidUuid(input.id) ? (input.id as string) : generateId(),
    text: typeof input.text === "string" ? stripHtml(input.text, true) : "",
    completed,
    ...(completedAt ? { completedAt } : {}),
    ...(subtasks.length > 0 ? { subtasks } : {}),
    ...(isValidUuid(input.projectId) ? { projectId: input.projectId as string } : {}),
    ...(section ? { section } : {}),
    ...(scheduledDate ? { scheduledDate } : {}),
    ...(order !== undefined ? { order } : {}),
  };
}

export function sanitizeNoteBlock(input: Partial<NoteBlock>): NoteBlock {
  const completed = !!input.completed;
  const completedAt = completed ? normalizeCompletedAt(input.completedAt) : undefined;
  const startTime =
    typeof input.startTime === "string"
      ? normalizeTimeValue(input.startTime)
      : undefined;
  const endTime =
    typeof input.endTime === "string"
      ? normalizeTimeValue(input.endTime)
      : undefined;

  return {
    id: isValidUuid(input.id) ? (input.id as string) : generateId(),
    text: typeof input.text === "string" ? stripHtml(input.text, true) : "",
    isCheckbox: !!input.isCheckbox,
    completed,
    ...(completedAt ? { completedAt } : {}),
    ...(isValidUuid(input.routineId) ? { routineId: input.routineId as string } : {}),
    ...(isValidUuid(input.parentId) ? { parentId: input.parentId as string } : {}),
    ...(isValidUuid(input.projectId) ? { projectId: input.projectId as string } : {}),
    ...(isValidUuid(input.sourceId) ? { sourceId: input.sourceId as string } : {}),
    ...(startTime ? { startTime } : {}),
    ...(startTime && endTime ? { endTime } : {}),
  };
}

const ROUTINE_TYPES = new Set<Routine["type"]>([
  "daily",
  "weekly",
  "biweekly",
  "monthly",
  "lunar",
]);

/**
 * Horário por dia da semana: chave = 0..6 (domingo..sábado). Entradas sem
 * início válido, ou de dias fora da semana, caem fora. Sem nenhum dia válido o
 * mapa desaparece (a rotina volta a ter um horário único).
 */
function sanitizeRoutineWeekdayTimes(
  input: Routine["weekdayTimes"],
): Routine["weekdayTimes"] {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return undefined;
  }

  const entries: Array<[number, RoutineWeekdayTime]> = [];
  for (const [rawDay, rawTime] of Object.entries(input)) {
    const day = Number(rawDay);
    if (!Number.isInteger(day) || day < 0 || day > 6) continue;
    if (!rawTime || typeof rawTime !== "object") continue;

    const startTime = normalizeTimeValue(rawTime.startTime);
    if (!startTime) continue;
    const endTime = normalizeTimeValue(rawTime.endTime);
    // Término antes (ou igual) ao início não vira horário do dia.
    const validEnd =
      endTime &&
      (parseTimeToMinutes(endTime) ?? 0) > (parseTimeToMinutes(startTime) ?? 0)
        ? endTime
        : undefined;

    entries.push([day, { startTime, ...(validEnd ? { endTime: validEnd } : {}) }]);
  }

  if (entries.length === 0) return undefined;
  return Object.fromEntries(entries.sort(([a], [b]) => a - b));
}

export function sanitizeRoutine(input: Partial<Routine>): Routine {
  const type = ROUTINE_TYPES.has(input.type as Routine["type"])
    ? (input.type as Routine["type"])
    : "daily";

  const monthDays = Array.isArray(input.monthDays)
    ? input.monthDays.filter((d) => Number.isFinite(d) && d >= 1 && d <= 31)
    : undefined;

  const subtasks = Array.isArray(input.subtasks)
    ? input.subtasks
        .map((subtask) => ({
          id: isValidUuid(subtask?.id) ? (subtask.id as string) : generateId(),
          text: typeof subtask?.text === "string" ? stripHtml(subtask.text) : "",
        }))
        .filter((subtask) => subtask.text.trim().length > 0)
    : undefined;

  const startTime =
    typeof input.startTime === "string"
      ? normalizeTimeValue(input.startTime)
      : undefined;
  const endTime =
    typeof input.endTime === "string"
      ? normalizeTimeValue(input.endTime)
      : undefined;

  const weekdayTimes = sanitizeRoutineWeekdayTimes(input.weekdayTimes);

  return {
    id: isValidUuid(input.id) ? (input.id as string) : generateId(),
    text: typeof input.text === "string" ? stripHtml(input.text) : "",
    type,
    ...(typeof input.startDate === "string" ? { startDate: input.startDate } : {}),
    ...(Array.isArray(input.days) ? { days: input.days.filter((d) => Number.isFinite(d)) } : {}),
    ...(Number.isFinite(input.weekInterval) ? { weekInterval: input.weekInterval } : {}),
    ...(Number.isFinite(input.monthlyDay) ? { monthlyDay: input.monthlyDay } : {}),
    ...(monthDays ? { monthDays } : {}),
    ...(input.lastDayOfMonth ? { lastDayOfMonth: true } : {}),
    ...(typeof input.moonPhase === "string" ? { moonPhase: input.moonPhase } : {}),
    ...(startTime ? { startTime } : {}),
    ...(startTime && endTime ? { endTime } : {}),
    ...(weekdayTimes ? { weekdayTimes } : {}),
    ...(subtasks && subtasks.length > 0 ? { subtasks } : {}),
    ...(isValidUuid(input.projectId) ? { projectId: input.projectId as string } : {}),
    ...(Number.isFinite(input.order) ? { order: Number(input.order) } : {}),
  };
}

const META_PERIODS = new Set<MetaPeriod>([
  "week",
  "month",
  "year",
  "forever",
  "custom",
]);

const META_TEXTURE_IDS = new Set(META_TEXTURES.map((option) => option.id));

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function sanitizeIsoDate(value: unknown): string | undefined {
  return typeof value === "string" && ISO_DATE_REGEX.test(value)
    ? value
    : undefined;
}

function sanitizeMetaMonths(value: unknown): number[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const months = [...new Set(
    value.filter((month): month is number =>
      Number.isInteger(month) && month >= 1 && month <= 12,
    ),
  )].sort((a, b) => a - b);
  return months.length > 0 ? months : undefined;
}

function legacyMonthsForPeriod(value: unknown, startDate?: string): number[] | undefined {
  if (value !== "quarter" && value !== "semester") return undefined;
  const anchorMonth = startDate && ISO_DATE_REGEX.test(startDate)
    ? Number(startDate.slice(5, 7))
    : 1;
  const size = value === "quarter" ? 3 : 6;
  const startMonth = Math.floor((anchorMonth - 1) / size) * size + 1;
  return Array.from({ length: size }, (_, index) => startMonth + index);
}

function normalizeMetaPeriod(value: unknown): MetaPeriod {
  if (value === "quarter" || value === "semester") return "month";
  return META_PERIODS.has(value as MetaPeriod) ? (value as MetaPeriod) : "month";
}

export function sanitizeMeta(input: Partial<Meta>): Meta {
  const rawPeriod = input.period;
  const period = normalizeMetaPeriod(rawPeriod);

  const texture =
    typeof input.texture === "string" && META_TEXTURE_IDS.has(input.texture)
      ? input.texture
      : DEFAULT_META_TEXTURE;

  const startDate = sanitizeIsoDate(input.startDate);
  const endDate = sanitizeIsoDate(input.endDate);
  const months =
    period === "month"
      ? sanitizeMetaMonths(input.months) ?? legacyMonthsForPeriod(rawPeriod, startDate)
      : undefined;

  return {
    id: isValidUuid(input.id) ? (input.id as string) : generateId(),
    text: typeof input.text === "string" ? stripHtml(input.text) : "",
    period,
    texture,
    active: input.active === undefined ? true : !!input.active,
    ...(startDate ? { startDate } : {}),
    ...(endDate ? { endDate } : {}),
    ...(months ? { months } : {}),
    ...(Number.isFinite(input.order) ? { order: Number(input.order) } : {}),
  };
}

export function sanitizePage(input: Partial<Page>): Page {
  const now = new Date().toISOString();
  return {
    id: isValidUuid(input.id) ? (input.id as string) : generateId(),
    title: typeof input.title === "string" ? stripHtml(input.title) : "Nova Página",
    content: typeof input.content === "string" ? sanitizePageContent(input.content) : "",
    pinned: typeof input.pinned === "boolean" ? input.pinned : false,
    createdAt: typeof input.createdAt === "string" ? input.createdAt : now,
    updatedAt: typeof input.updatedAt === "string" ? input.updatedAt : now,
    ...(typeof input.user_id === "string" ? { user_id: input.user_id } : {}),
  };
}

export const PROJECT_NAME_MAX_LENGTH = 120;
export const PROJECT_DESCRIPTION_MAX_LENGTH = 2000;
export const PROJECT_AREA_MAX_LENGTH = 40;
export const PROJECT_SECTION_MAX_LENGTH = 60;
export const PROJECT_COLOR_COUNT = 6;

/** Seção livre da tarefa ("Esta semana", "Em breve"...). Vazia desaparece. */
function sanitizeProjectSection(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const cleaned = stripHtml(value).replace(/\s+/g, " ").trim();
  if (!cleaned) return undefined;
  return cleaned.slice(0, PROJECT_SECTION_MAX_LENGTH);
}

function sanitizeProjectColor(value: unknown): Project["color"] {
  if (typeof value !== "number" || !Number.isInteger(value)) return 0;
  if (value < 0 || value >= PROJECT_COLOR_COUNT) return 0;
  return value as Project["color"];
}

/** Aceita o índice cru (vindo do banco) e normaliza para a faixa válida. */
type ProjectSanitizeInput = Partial<Omit<Project, "color">> & { color?: number };

export function sanitizeProject(input: ProjectSanitizeInput): Project {
  const now = new Date().toISOString();
  const name =
    typeof input.name === "string" ? stripHtml(input.name).trim() : "";
  const description =
    typeof input.description === "string"
      ? stripHtml(input.description).trim()
      : "";
  const area = typeof input.area === "string" ? stripHtml(input.area).trim() : "";

  return {
    id: isValidUuid(input.id) ? (input.id as string) : generateId(),
    name: (name || "Novo projeto").slice(0, PROJECT_NAME_MAX_LENGTH),
    description: description.slice(0, PROJECT_DESCRIPTION_MAX_LENGTH),
    area: area.slice(0, PROJECT_AREA_MAX_LENGTH),
    color: sanitizeProjectColor(input.color),
    archived: input.archived === true,
    ...(Number.isFinite(input.order) ? { order: Number(input.order) } : {}),
    createdAt: typeof input.createdAt === "string" ? input.createdAt : now,
    updatedAt: typeof input.updatedAt === "string" ? input.updatedAt : now,
    ...(typeof input.user_id === "string" ? { user_id: input.user_id } : {}),
  };
}

const ISO_DATE_REGEX_DAY_MOOD = /^\d{4}-\d{2}-\d{2}$/;

function sanitizeIsoTimestamp(value: unknown, fallback: string): string {
  const normalized = normalizeCompletedAt(value);
  return normalized ?? fallback;
}

function sanitizeDayMoodText(value: unknown): string {
  if (typeof value !== "string") return "";
  return stripHtml(value).slice(0, DAY_MOOD_NOTE_MAX_LENGTH);
}

/** Emoji é sempre um grafema curto; textos maiores são truncados. */
function sanitizeEmojiGlyph(value: unknown): string {
  if (typeof value !== "string") return "";
  const trimmed = value.trim();
  if (!trimmed) return "";
  return Array.from(trimmed).slice(0, 8).join("");
}

export function sanitizeDayMood(input: Partial<DayMood>): DayMood {
  const date =
    typeof input.date === "string" && ISO_DATE_REGEX_DAY_MOOD.test(input.date)
      ? input.date
      : "";
  const fallback = new Date().toISOString();

  return {
    id: isValidUuid(input.id) ? (input.id as string) : generateId(),
    date,
    emoji: sanitizeEmojiGlyph(input.emoji),
    note: sanitizeDayMoodText(input.note),
    updatedAt: sanitizeIsoTimestamp(input.updatedAt, fallback),
  };
}

export function sanitizeDayMoodHistoryEntry(
  input: Partial<DayMoodHistoryEntry>,
): DayMoodHistoryEntry {
  const date =
    typeof input.date === "string" && ISO_DATE_REGEX_DAY_MOOD.test(input.date)
      ? input.date
      : "";
  const fallback = date ? `${date}T12:00:00.000Z` : new Date().toISOString();

  return {
    id: isValidUuid(input.id) ? (input.id as string) : generateId(),
    date,
    emoji: sanitizeEmojiGlyph(input.emoji),
    note: sanitizeDayMoodText(input.note),
    selectedAt: sanitizeIsoTimestamp(input.selectedAt, fallback),
  };
}
