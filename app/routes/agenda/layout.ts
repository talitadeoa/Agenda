import type { AgendaTab, PrimaryView } from "@shared/types";

interface LayoutClassesParams {
  isPagesMode: boolean;
  isProjectsMode?: boolean;
  isVerticalLayout: boolean;
  isMobile: boolean;
}

interface SurfaceVisibilityParams {
  isMobile: boolean;
  activeTab: AgendaTab;
  primaryView: PrimaryView;
}

export function buildAgendaLayoutClasses({
  isPagesMode,
  isProjectsMode = false,
  isVerticalLayout,
  isMobile,
}: LayoutClassesParams): string {
  const classes = ["layout"];
  if (isPagesMode) classes.push("pages-mode");
  if (isProjectsMode) classes.push("projects-mode");
  if (isVerticalLayout) classes.push("layout-vertical");
  classes.push(isMobile ? "layout-mobile" : "layout-desktop");
  return classes.join(" ");
}

export function shouldShowMobileAgendaShell({
  isMobile,
  activeTab,
  primaryView,
}: SurfaceVisibilityParams): boolean {
  return isMobile && activeTab === "calendar" && primaryView === "notes";
}

export function shouldShowResizeDividers({
  isMobile,
  activeTab,
  primaryView,
}: SurfaceVisibilityParams): boolean {
  return !isMobile && activeTab === "calendar" && primaryView === "notes";
}

export function buildBacklogSwipeResetKey(
  activeTab: AgendaTab,
  primaryView: PrimaryView,
  isBacklogOpen: boolean,
): string {
  return `${activeTab}-${primaryView}-${isBacklogOpen ? "backlog-open" : "backlog-closed"}`;
}
