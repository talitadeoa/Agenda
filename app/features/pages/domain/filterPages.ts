import type { Page } from "@shared/types";

export function sortPagesPinnedFirst(pages: Page[]): Page[] {
  return [...pages].sort(
    (a, b) => Number(b.pinned) - Number(a.pinned),
  );
}

export function filterPages(pages: Page[], query: string): Page[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return sortPagesPinnedFirst(pages);

  return sortPagesPinnedFirst(
    pages.filter(
      (page) =>
        page.title.toLowerCase().includes(normalized) ||
        page.content.toLowerCase().includes(normalized),
    ),
  );
}
