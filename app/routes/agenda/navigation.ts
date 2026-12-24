export const PANEL_PATH = "/painel";
export const PANEL_V1_PATH = "/painel-v1";

export function buildCalendarPath(dateStr: string): string {
  return `/${dateStr}`;
}

/**
 * Tela inicial: o painel é a home em qualquer largura — no mobile ele também
 * substitui o dia da agenda como ponto de entrada. `options` é mantido para
 * compatibilidade com chamadas existentes (rota raiz e volta do standalone).
 */
export function resolveHomePath(_options: {
  isMobile: boolean;
  todayStr: string;
}): string {
  return PANEL_PATH;
}

export function buildPagesPath(pageId?: string | null): string {
  const normalized = normalizePageSelection(pageId);
  if (!normalized) return "/paginas";
  return `/paginas/${encodeURIComponent(normalized)}`;
}

export function buildProjectsPath(projectId?: string | null): string {
  const normalized = normalizePageSelection(projectId);
  if (!normalized) return "/projetos";
  return `/projetos/${encodeURIComponent(normalized)}`;
}

export function normalizePageSelection(pageId?: string | null): string | null {
  if (typeof pageId !== "string") return null;
  const trimmed = pageId.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function getPathForTab(
  tab: "calendar" | "pages" | "projects",
  selectedDateStr: string,
  selectedPageId?: string | null,
  selectedProjectId?: string | null,
): string {
  if (tab === "calendar") return buildCalendarPath(selectedDateStr);
  if (tab === "projects") return buildProjectsPath(selectedProjectId);
  return buildPagesPath(selectedPageId);
}

export function shouldSyncPageSelectionFromRoute(
  activeTab: "calendar" | "pages" | "projects",
  selectedPageId?: string | null,
  routePageId?: string | null,
): boolean {
  if (activeTab !== "pages") return false;
  return normalizePageSelection(selectedPageId) !== normalizePageSelection(routePageId);
}

export function shouldSyncProjectSelectionFromRoute(
  activeTab: "calendar" | "pages" | "projects",
  selectedProjectId?: string | null,
  routeProjectId?: string | null,
): boolean {
  if (activeTab !== "projects") return false;
  return (
    normalizePageSelection(selectedProjectId) !==
    normalizePageSelection(routeProjectId)
  );
}

export function shouldReturnToPagesIndexAfterDelete(
  activeTab: "calendar" | "pages" | "projects",
  routePageId: string | null,
  deletedPageId: string,
): boolean {
  if (activeTab !== "pages") return false;
  const normalizedRoutePageId = normalizePageSelection(routePageId);
  if (!normalizedRoutePageId) return false;
  return normalizedRoutePageId === normalizePageSelection(deletedPageId);
}

export function shouldReturnToProjectsIndexAfterDelete(
  activeTab: "calendar" | "pages" | "projects",
  routeProjectId: string | null,
  deletedProjectId: string,
): boolean {
  if (activeTab !== "projects") return false;
  const normalizedRouteProjectId = normalizePageSelection(routeProjectId);
  if (!normalizedRouteProjectId) return false;
  return normalizedRouteProjectId === normalizePageSelection(deletedProjectId);
}
