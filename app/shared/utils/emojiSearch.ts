/**
 * Busca de emojis para o seletor.
 *
 * O catálogo (`emojiCatalog.ts`) já traz `keywords` normalizadas (sem acento);
 * aqui normalizamos a consulta e comparamos emoji, rótulo e palavras-chave.
 */

export interface EmojiSearchEntry {
  emoji: string;
  label: string;
  keywords: string;
}

export const EMOJI_SEARCH_LIMIT = 120;

export function normalizeEmojiQuery(query: string): string {
  return query
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function searchEmojis(
  entries: EmojiSearchEntry[],
  query: string,
  limit: number = EMOJI_SEARCH_LIMIT,
): EmojiSearchEntry[] {
  const raw = query.trim();
  const normalized = normalizeEmojiQuery(raw);

  if (!normalized) return entries.slice(0, Math.max(0, limit));

  const matches: EmojiSearchEntry[] = [];
  const exact: EmojiSearchEntry[] = [];

  for (const entry of entries) {
    if (entry.emoji === raw) {
      exact.push(entry);
      continue;
    }
    const haystack = normalizeEmojiQuery(`${entry.label} ${entry.keywords}`);
    if (haystack.includes(normalized)) matches.push(entry);
  }

  return [...exact, ...matches].slice(0, Math.max(0, limit));
}
