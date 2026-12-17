import {
  useCallback,
  useEffect,
  useMemo,
  type Dispatch,
  type SetStateAction,
} from "react";
import { useLocation, useNavigate } from "react-router";
import type { AgendaTab } from "@shared/types";
import {
  buildPagesPath,
  buildProjectsPath,
  getPathForTab,
  normalizePageSelection,
  shouldReturnToPagesIndexAfterDelete,
  shouldReturnToProjectsIndexAfterDelete,
  shouldSyncPageSelectionFromRoute,
  shouldSyncProjectSelectionFromRoute,
} from "./navigation";
import type { Project } from "@shared/types";

type PrimaryView = "notes" | "calendar";

interface UseAgendaRoutingParams {
  activeTab: AgendaTab;
  routePageId?: string | null;
  routeProjectId?: string | null;
  selectedDateStr: string;
  selectedPageId: string | null;
  selectedProjectId: string | null;
  navigateDays: (days: number) => void;
  setPrimaryView: Dispatch<SetStateAction<PrimaryView>>;
  addPage: () => Promise<{ id: string } | null>;
  deletePage: (id: string) => Promise<void>;
  selectPage: (id: string | null) => void;
  addProject: (initial?: Partial<Project>) => Promise<Project | null>;
  deleteProject: (id: string) => Promise<void>;
  selectProject: (id: string | null) => void;
}

export function useAgendaRouting({
  activeTab,
  routePageId = null,
  routeProjectId = null,
  selectedDateStr,
  selectedPageId,
  selectedProjectId,
  navigateDays,
  setPrimaryView,
  addPage,
  deletePage,
  selectPage,
  addProject,
  deleteProject,
  selectProject,
}: UseAgendaRoutingParams) {
  const navigate = useNavigate();
  const location = useLocation();
  const locationState = location.state as { returnTo?: unknown } | null;
  const returnTo =
    typeof locationState?.returnTo === "string" &&
    locationState.returnTo.trim().length > 0
      ? locationState.returnTo
      : null;

  const normalizedRoutePageId = useMemo(
    () => normalizePageSelection(routePageId),
    [routePageId],
  );
  const normalizedRouteProjectId = useMemo(
    () => normalizePageSelection(routeProjectId),
    [routeProjectId],
  );

  useEffect(() => {
    if (!shouldSyncPageSelectionFromRoute(activeTab, selectedPageId, normalizedRoutePageId)) {
      return;
    }
    selectPage(normalizedRoutePageId);
  }, [activeTab, normalizedRoutePageId, selectedPageId, selectPage]);

  useEffect(() => {
    if (
      !shouldSyncProjectSelectionFromRoute(
        activeTab,
        selectedProjectId,
        normalizedRouteProjectId,
      )
    ) {
      return;
    }
    selectProject(normalizedRouteProjectId);
  }, [
    activeTab,
    normalizedRouteProjectId,
    selectedProjectId,
    selectProject,
  ]);

  const handleDayShortcut = useCallback(
    (days: number) => {
      if (activeTab !== "calendar") return;
      navigateDays(days);
    },
    [activeTab, navigateDays],
  );

  const handleTabChange = useCallback(
    (tab: AgendaTab) => {
      navigate(
        tab === "projects"
          ? getPathForTab(tab, selectedDateStr, null, selectedProjectId)
          : getPathForTab(tab, selectedDateStr, selectedPageId),
      );
    },
    [navigate, selectedDateStr, selectedPageId, selectedProjectId],
  );

  const openNotesTab = useCallback(() => {
    if (returnTo) {
      navigate(returnTo);
      return;
    }
    setPrimaryView("notes");
    navigate(getPathForTab("calendar", selectedDateStr, selectedPageId));
  }, [returnTo, setPrimaryView, navigate, selectedDateStr, selectedPageId]);

  const handleAddPage = useCallback(async () => {
    const createdPage = await addPage();
    if (createdPage?.id) {
      selectPage(createdPage.id);
      navigate(buildPagesPath(createdPage.id));
    }
    return createdPage;
  }, [addPage, selectPage, navigate]);

  const handleDeletePage = useCallback(
    async (id: string) => {
      await deletePage(id);
      if (shouldReturnToPagesIndexAfterDelete(activeTab, normalizedRoutePageId, id)) {
        navigate(buildPagesPath());
      }
    },
    [deletePage, activeTab, normalizedRoutePageId, navigate],
  );

  const handleSelectPage = useCallback(
    (id: string | null) => {
      const normalized = normalizePageSelection(id);
      selectPage(normalized);
      navigate(
        buildPagesPath(normalized),
        returnTo ? { state: { returnTo } } : undefined,
      );
    },
    [selectPage, navigate, returnTo],
  );

  const handleAddProject = useCallback(
    async (initial?: Partial<Project>) => {
      const createdProject = await addProject(initial);
      if (createdProject?.id) {
        selectProject(createdProject.id);
        navigate(
          buildProjectsPath(createdProject.id),
          returnTo ? { state: { returnTo } } : undefined,
        );
      }
      return createdProject;
    },
    [addProject, selectProject, navigate, returnTo],
  );

  const handleDeleteProject = useCallback(
    async (id: string) => {
      await deleteProject(id);
      if (shouldReturnToProjectsIndexAfterDelete(activeTab, normalizedRouteProjectId, id)) {
        navigate(
          buildProjectsPath(),
          returnTo ? { state: { returnTo } } : undefined,
        );
      }
    },
    [deleteProject, activeTab, normalizedRouteProjectId, navigate, returnTo],
  );

  const handleSelectProject = useCallback(
    (id: string | null) => {
      const normalized = normalizePageSelection(id);
      selectProject(normalized);
      navigate(
        buildProjectsPath(normalized),
        returnTo ? { state: { returnTo } } : undefined,
      );
    },
    [selectProject, navigate, returnTo],
  );

  return {
    handleDayShortcut,
    handleTabChange,
    openNotesTab,
    handleAddPage,
    handleDeletePage,
    handleSelectPage,
    handleAddProject,
    handleDeleteProject,
    handleSelectProject,
  };
}
