/**
 * Catálogo do seletor de emoji: busca + grupos filtrados.
 *
 * Mantém o formato que a UI consome (grupos na ordem do catálogo) e reaproveita
 * `searchEmojis` para a filtragem por texto.
 */

import { searchEmojis, type EmojiSearchEntry } from "./emojiSearch";

export interface EmojiCatalogGroup {
  key: string;
  label: string;
  icon: string;
  emojis: EmojiSearchEntry[];
}

export function filterEmojiGroups(
  groups: EmojiCatalogGroup[],
  query: string,
): EmojiCatalogGroup[] {
  const trimmed = query.trim();
  if (!trimmed) return groups;

  return groups
    .map((group) => ({
      ...group,
      emojis: searchEmojis(group.emojis, trimmed),
    }))
    .filter((group) => group.emojis.length > 0);
}

export function flattenEmojiGroups(
  groups: EmojiCatalogGroup[],
): EmojiSearchEntry[] {
  return groups.flatMap((group) => group.emojis);
}

/**
 * Junta os emojis usados recentemente (mais novo primeiro) com o restante do
 * catálogo, sem repetir. A UI usa na linha "Últimos usados".
 */
export function resolveRecentEmojis(
  recent: string[],
  groups: EmojiCatalogGroup[],
  limit: number,
): EmojiSearchEntry[] {
  const byEmoji = new Map(
    flattenEmojiGroups(groups).map((entry) => [entry.emoji, entry]),
  );

  const resolved: EmojiSearchEntry[] = [];
  const seen = new Set<string>();

  for (const emoji of recent) {
    if (seen.has(emoji)) continue;
    seen.add(emoji);
    resolved.push(byEmoji.get(emoji) ?? { emoji, label: emoji, keywords: "" });
    if (resolved.length >= limit) break;
  }

  return resolved;
}
