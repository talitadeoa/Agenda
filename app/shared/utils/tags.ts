export interface ActiveTagQuery {
  query: string;
  start: number;
  end: number;
}

export type TagTextSegment =
  | { type: "text"; text: string }
  | { type: "tag"; tag: string; label: string; raw: string };

const TAG_PATTERN = /(^|[^\p{L}\p{N}_/\\=&?%#-])#([\p{L}\p{N}][\p{L}\p{N}_-]*)/gu;
const ACTIVE_TAG_PATTERN = /(?:^|[^\p{L}\p{N}_/\\=&?%#-])#([\p{L}\p{N}_-]*)$/u;

export function normalizeTagValue(value: string): string {
  return value.trim().replace(/^#+/, "").toLocaleLowerCase("pt-BR");
}

export function normalizeTag(tag: string): string {
  return normalizeTagValue(String(tag ?? ""));
}

export function formatTag(tag: string): string {
  const normalized = normalizeTag(tag);
  return normalized ? `#${normalized}` : "";
}

export function extractTags(text: string | null | undefined): string[] {
  if (!text) return [];

  const tags: string[] = [];
  const seen = new Set<string>();

  for (const match of String(text).matchAll(TAG_PATTERN)) {
    const label = match[2];
    const key = normalizeTagValue(label);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    tags.push(label);
  }

  return tags;
}

export function removeTags(text: string | null | undefined): string {
  if (!text) return "";

  return String(text)
    .replace(TAG_PATTERN, "$1")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\s+([,.;:!?])/g, "$1")
    .replace(/^[,.;:!?]+\s*/, "")
    .trim();
}

export function appendTag(
  text: string | null | undefined,
  tag: string,
): string {
  const normalized = normalizeTag(tag);
  if (!normalized) return String(text ?? "");

  const source = String(text ?? "");
  if (textHasTag(source, normalized)) return source;

  const trimmed = source.replace(/\s+$/, "");
  return trimmed ? `${trimmed} #${normalized}` : `#${normalized}`;
}

export function removeTag(
  text: string | null | undefined,
  tag: string,
): string {
  const wanted = normalizeTag(tag);
  if (!text || !wanted) return String(text ?? "");

  return String(text)
    .replace(TAG_PATTERN, (full, prefix: string, label: string) =>
      normalizeTagValue(label) === wanted ? prefix : full,
    )
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\s+([,.;:!?])/g, "$1")
    .replace(/^[,.;:!?]+\s*/, "")
    .trim();
}

export function tokenizeTags(text: string | null | undefined): TagTextSegment[] {
  if (!text) return [];

  const source = String(text);
  const segments: TagTextSegment[] = [];
  let lastIndex = 0;

  for (const match of source.matchAll(TAG_PATTERN)) {
    const prefix = match[1] ?? "";
    const label = match[2];
    const index = (match.index ?? 0) + prefix.length;
    const raw = `#${label}`;

    if (index > lastIndex) {
      segments.push({ type: "text", text: source.slice(lastIndex, index) });
    }

    segments.push({
      type: "tag",
      tag: normalizeTagValue(label),
      label,
      raw,
    });
    lastIndex = index + raw.length;
  }

  if (lastIndex < source.length) {
    segments.push({ type: "text", text: source.slice(lastIndex) });
  }

  return segments;
}

export function textHasTag(
  text: string | null | undefined,
  tag: string,
): boolean {
  const wanted = normalizeTag(tag);
  if (!wanted) return false;
  return extractTags(text).some((item) => normalizeTagValue(item) === wanted);
}

export const IMPORTANT_TAG = "importante";

export function hasImportantTag(text: string | null | undefined): boolean {
  return textHasTag(text, IMPORTANT_TAG);
}

export function getActiveTagQuery(
  text: string,
  caretOffset: number = text.length,
): ActiveTagQuery | null {
  const safeOffset = Math.max(0, Math.min(caretOffset, text.length));
  const beforeCaret = text.slice(0, safeOffset);
  const match = beforeCaret.match(ACTIVE_TAG_PATTERN);
  if (!match) return null;

  const query = match[1] ?? "";
  return {
    query,
    start: safeOffset - query.length - 1,
    end: safeOffset,
  };
}
