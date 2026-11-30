/**
 * Regras puras do humor do dia (registro atual + histórico + estatísticas).
 *
 * Nada aqui toca React, `localStorage` ou Supabase: o store da feature
 * (`features/dayMood`) e a página de estatísticas consomem essas funções.
 */

import type { DayMood, DayMoodHistoryEntry } from "@shared/types";

export interface DayMoodRecordInput {
  date: string;
  emoji: string;
  note: string;
}

export interface ResolveDayMoodUpdateParams {
  current: DayMood | undefined;
  input: DayMoodRecordInput;
  now: Date;
  createId: () => string;
}

export interface DayMoodUpdatePlan {
  /** `true` quando um evento de histórico deve ser criado. */
  shouldRecordHistory: boolean;
  dayMood: DayMood;
  historyEntry: DayMoodHistoryEntry | null;
}

function normalizeEmoji(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function normalizeNote(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function normalizeDate(value: unknown): string {
  const text = typeof value === "string" ? value.trim() : "";
  return /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : "";
}

/**
 * Decide o que gravar quando o usuário escolhe/troca o humor do dia.
 *
 * O registro do dia sempre é atualizado. O histórico recebe um evento quando
 * o humor (emoji) muda ou quando o registro do dia ainda não existia. Trocar
 * apenas a nota não cria evento: o histórico é do humor, e a nota fica guardada
 * no próprio registro.
 */
export function resolveDayMoodUpdate({
  current,
  input,
  now,
  createId,
}: ResolveDayMoodUpdateParams): DayMoodUpdatePlan {
  const emoji = normalizeEmoji(input.emoji);
  const note = normalizeNote(input.note);

  const isFirstRecord = !current;
  const emojiChanged = Boolean(current && current.emoji !== emoji);

  const updatedAt = now.toISOString();
  const dayMood: DayMood = {
    id: current?.id && current.id ? current.id : createId(),
    date: normalizeDate(input.date),
    emoji,
    note,
    updatedAt,
  };

  // Registro vazio (sem emoji) não entra no histórico: é limpeza.
  if (!emoji || (!isFirstRecord && !emojiChanged)) {
    return { shouldRecordHistory: false, dayMood, historyEntry: null };
  }

  return {
    shouldRecordHistory: true,
    dayMood,
    historyEntry: {
      id: createId(),
      date: dayMood.date,
      emoji,
      note,
      selectedAt: updatedAt,
    },
  };
}

/**
 * Achata registros atuais + histórico em eventos únicos ordenados do mais novo
 * para o mais antigo. Serve de base para frequência de humores, histórico e
 * relação com dias/notas.
 */
export function buildDayMoodTimeline(
  dayMoods: DayMood[],
  history: DayMoodHistoryEntry[],
): DayMoodHistoryEntry[] {
  const byId = new Map<string, DayMoodHistoryEntry>();

  for (const entry of history) {
    byId.set(entry.id, entry);
  }

  for (const day of dayMoods) {
    const alreadyTracked = history.some(
      (entry) => entry.date === day.date && entry.emoji === day.emoji,
    );
    if (alreadyTracked) continue;

    // Registros antigos (ou importados) sem linha de histórico entram como
    // seleção na data de atualização, para não sumirem das estatísticas.
    const syntheticId = `current-${day.id}`;
    if (byId.has(syntheticId)) continue;
    byId.set(syntheticId, {
      id: syntheticId,
      date: day.date,
      emoji: day.emoji,
      note: day.note,
      selectedAt: day.updatedAt || `${day.date}T12:00:00.000Z`,
    });
  }

  return [...byId.values()].sort((a, b) => {
    if (b.selectedAt !== a.selectedAt) {
      return b.selectedAt < a.selectedAt ? -1 : 1;
    }
    return b.date < a.date ? -1 : b.date > a.date ? 1 : 0;
  });
}

export interface EmojiFrequency {
  emoji: string;
  count: number;
  /** Dias distintos em que o emoji foi escolhido. */
  days: number;
  firstSelectedAt: string;
  lastSelectedAt: string;
}

export function computeEmojiFrequency(
  timeline: DayMoodHistoryEntry[],
  limit = 20,
): EmojiFrequency[] {
  const byEmoji = new Map<string, EmojiFrequency & { dateSet: Set<string> }>();

  for (const entry of timeline) {
    if (!entry.emoji) continue;
    const existing = byEmoji.get(entry.emoji);
    if (!existing) {
      byEmoji.set(entry.emoji, {
        emoji: entry.emoji,
        count: 1,
        days: 1,
        firstSelectedAt: entry.selectedAt,
        lastSelectedAt: entry.selectedAt,
        dateSet: new Set([entry.date]),
      });
      continue;
    }

    existing.count += 1;
    existing.dateSet.add(entry.date);
    if (entry.selectedAt < existing.firstSelectedAt) {
      existing.firstSelectedAt = entry.selectedAt;
    }
    if (entry.selectedAt > existing.lastSelectedAt) {
      existing.lastSelectedAt = entry.selectedAt;
    }
  }

  return [...byEmoji.values()]
    .map(({ dateSet, ...item }) => ({ ...item, days: dateSet.size }))
    .sort(
      (a, b) =>
        b.count - a.count ||
        b.days - a.days ||
        (a.lastSelectedAt < b.lastSelectedAt ? 1 : -1) ||
        a.emoji.localeCompare(b.emoji),
    )
    .slice(0, Math.max(0, limit));
}

/** Emojis recentes (mais novo primeiro), sem repetição. */
export function recentEmojisFromTimeline(
  timeline: DayMoodHistoryEntry[],
  limit = 12,
): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const entry of timeline) {
    if (!entry.emoji || seen.has(entry.emoji)) continue;
    seen.add(entry.emoji);
    result.push(entry.emoji);
    if (result.length >= limit) break;
  }

  return result;
}

export interface DayMoodNoteLink {
  date: string;
  emoji: string;
  note: string;
  updatedAt: string;
}

/** Dias com nota escrita, do mais recente para o mais antigo. */
export function dayMoodNotesWithText(
  dayMoods: DayMood[],
): DayMoodNoteLink[] {
  return dayMoods
    .filter((day) => day.note.trim().length > 0)
    .map((day) => ({
      date: day.date,
      emoji: day.emoji,
      note: day.note.trim(),
      updatedAt: day.updatedAt,
    }))
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
}

export interface MonthEmojiDistribution {
  month: string;
  counts: Map<string, number>;
}

/** Distribuição por mês (chave `YYYY-MM`) para os gráficos do período. */
export function emojiDistributionByMonth(
  timeline: DayMoodHistoryEntry[],
): MonthEmojiDistribution[] {
  const byMonth = new Map<string, Map<string, number>>();

  for (const entry of timeline) {
    if (!entry.emoji || entry.date.length < 7) continue;
    const month = entry.date.slice(0, 7);
    const counts = byMonth.get(month) ?? new Map<string, number>();
    counts.set(entry.emoji, (counts.get(entry.emoji) ?? 0) + 1);
    byMonth.set(month, counts);
  }

  return [...byMonth.entries()]
    .map(([month, counts]) => ({ month, counts }))
    .sort((a, b) => (a.month < b.month ? 1 : -1));
}

export function filterTimelineByRange(
  timeline: DayMoodHistoryEntry[],
  startDate: string | null,
  endDate: string,
): DayMoodHistoryEntry[] {
  return timeline.filter((entry) => {
    if (startDate && entry.date < startDate) return false;
    return entry.date <= endDate;
  });
}
