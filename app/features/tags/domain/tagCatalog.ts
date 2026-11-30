export interface TagSource {
  text?: string | null;
  usedAt?: string | number | Date | null;
}

export interface TagUsage {
  tag: string;
  label: string;
  lastUsedAt: number;
  count: number;
}

import {
  extractTags,
  normalizeTag,
  normalizeTagValue,
  textHasTag,
} from "@shared/utils/tags";

export type { ActiveTagQuery } from "@shared/utils/tags";
export {
  appendTag,
  extractTags,
  formatTag,
  getActiveTagQuery,
  hasImportantTag,
  IMPORTANT_TAG,
  normalizeTag,
  normalizeTagValue,
  removeTag,
  removeTags,
  textHasTag,
  tokenizeTags,
} from "@shared/utils/tags";
export type { TagTextSegment } from "@shared/utils/tags";

function toTimestamp(value: TagSource["usedAt"]): number {
  if (value instanceof Date) return value.getTime();
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  if (typeof value !== "string" || value.trim().length === 0) return 0;

  const isoDateOnly = /^\d{4}-\d{2}-\d{2}$/.test(value);
  const parsed = Date.parse(isoDateOnly ? `${value}T12:00:00` : value);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function collectTagUsage(sources: TagSource[]): TagUsage[] {
  const usage = new Map<string, TagUsage>();

  for (const source of sources) {
    const lastUsedAt = toTimestamp(source.usedAt);

    for (const label of extractTags(source.text)) {
      const key = normalizeTagValue(label);
      const existing = usage.get(key);

      if (!existing) {
        usage.set(key, { tag: key, label, lastUsedAt, count: 1 });
        continue;
      }

      existing.count += 1;
      if (lastUsedAt > existing.lastUsedAt) {
        existing.lastUsedAt = lastUsedAt;
        existing.label = label;
      }
    }
  }

  return Array.from(usage.values());
}

export function mergeTagUsage(...groups: TagUsage[][]): TagUsage[] {
  const merged = new Map<string, TagUsage>();

  for (const group of groups) {
    for (const item of group) {
      const key = normalizeTagValue(item.tag || item.label);
      if (!key) continue;

      const existing = merged.get(key);
      if (!existing) {
        merged.set(key, {
          tag: key,
          label: item.label || item.tag,
          lastUsedAt: item.lastUsedAt || 0,
          count: Math.max(0, item.count || 0),
        });
        continue;
      }

      existing.count += Math.max(0, item.count || 0);
      if (item.lastUsedAt > existing.lastUsedAt) {
        existing.lastUsedAt = item.lastUsedAt;
        existing.label = item.label || existing.label;
      }
    }
  }

  return Array.from(merged.values());
}

export function sortTagUsage(usage: TagUsage[]): TagUsage[] {
  return [...usage].sort((a, b) => {
    if (b.lastUsedAt !== a.lastUsedAt) return b.lastUsedAt - a.lastUsedAt;
    if (b.count !== a.count) return b.count - a.count;
    return a.label.localeCompare(b.label, "pt-BR");
  });
}

export function filterTagUsageByTexts(
  usage: TagUsage[],
  texts: Array<string | null | undefined>,
): TagUsage[] {
  const available = new Set<string>();

  for (const text of texts) {
    for (const label of extractTags(text)) {
      available.add(normalizeTagValue(label));
    }
  }

  return usage.filter((item) => available.has(item.tag));
}

export function suggestTags(
  usage: TagUsage[],
  query: string,
  limit = 6,
): TagUsage[] {
  const normalizedQuery = normalizeTagValue(query);
  const matches = normalizedQuery
    ? usage.filter((item) => item.tag.startsWith(normalizedQuery))
    : usage;

  return matches.slice(0, Math.max(0, limit));
}

export function filterNotesByTag<
  T extends { id: string; text: string; parentId?: string },
>(notes: T[], tag: string | null | undefined): T[] {
  const wanted = normalizeTag(tag ?? "");
  if (!wanted) return notes;

  const byId = new Map(notes.map((note) => [note.id, note]));
  const included = new Set<string>();

  for (const note of notes) {
    if (!textHasTag(note.text, wanted)) continue;

    let current: T | undefined = note;
    while (current && !included.has(current.id)) {
      included.add(current.id);
      current = current.parentId ? byId.get(current.parentId) : undefined;
    }
  }

  return notes.filter((note) => included.has(note.id));
}

export function filterBacklogByTag<
  T extends { text: string; subtasks?: Array<{ text: string }> },
>(items: T[], tag: string | null | undefined): T[] {
  const wanted = normalizeTag(tag ?? "");
  if (!wanted) return items;

  return items.filter(
    (item) =>
      textHasTag(item.text, wanted) ||
      (item.subtasks ?? []).some((subtask) => textHasTag(subtask.text, wanted)),
  );
}

export function filterNotesByDateByTag<T extends { id: string; text: string; parentId?: string }>(
  notesByDate: Record<string, T[]>,
  tag: string | null | undefined,
): Record<string, T[]> {
  if (!normalizeTag(tag ?? "")) return notesByDate;

  const result: Record<string, T[]> = {};
  for (const [date, notes] of Object.entries(notesByDate)) {
    result[date] = filterNotesByTag(notes, tag);
  }
  return result;
}
