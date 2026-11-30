export function buildCalendarPath(dateStr: string): string {
  return `/${dateStr}`;
}

export function buildPagesPath(pageId?: string | null): string {
  const normalized = normalizePageSelection(pageId);
  if (!normalized) return "/paginas";
  return `/paginas/${encodeURIComponent(normalized)}`;
}

export function normalizePageSelection(pageId?: string | null): string | null {
  if (typeof pageId !== "string") return null;
  const trimmed = pageId.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function getPathForTab(
  tab: "calendar" | "pages",
  selectedDateStr: string,
  selectedPageId?: string | null,
): string {
  return tab === "calendar"
    ? buildCalendarPath(selectedDateStr)
    : buildPagesPath(selectedPageId);
}

export function shouldSyncPageSelectionFromRoute(
  activeTab: "calendar" | "pages",
  selectedPageId?: string | null,
  routePageId?: string | null,
): boolean {
  if (activeTab !== "pages") return false;
  return normalizePageSelection(selectedPageId) !== normalizePageSelection(routePageId);
}

export function shouldReturnToPagesIndexAfterDelete(
  activeTab: "calendar" | "pages",
  routePageId: string | null,
  deletedPageId: string,
): boolean {
  if (activeTab !== "pages") return false;
  const normalizedRoutePageId = normalizePageSelection(routePageId);
  if (!normalizedRoutePageId) return false;
  return normalizedRoutePageId === normalizePageSelection(deletedPageId);
}
