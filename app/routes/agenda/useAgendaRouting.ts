import {
  useCallback,
  useEffect,
  useMemo,
  type Dispatch,
  type SetStateAction,
} from "react";
import { useNavigate } from "react-router";
import type { AgendaTab } from "@shared/types";
import {
  buildPagesPath,
  getPathForTab,
  normalizePageSelection,
  shouldReturnToPagesIndexAfterDelete,
  shouldSyncPageSelectionFromRoute,
} from "./navigation";

type PrimaryView = "notes" | "calendar";

interface UseAgendaRoutingParams {
  activeTab: AgendaTab;
  routePageId?: string | null;
  selectedDateStr: string;
  selectedPageId: string | null;
  navigateDays: (days: number) => void;
  setPrimaryView: Dispatch<SetStateAction<PrimaryView>>;
  addPage: () => Promise<{ id: string } | null>;
  deletePage: (id: string) => Promise<void>;
  selectPage: (id: string | null) => void;
}

export function useAgendaRouting({
  activeTab,
  routePageId = null,
  selectedDateStr,
  selectedPageId,
  navigateDays,
  setPrimaryView,
  addPage,
  deletePage,
  selectPage,
}: UseAgendaRoutingParams) {
  const navigate = useNavigate();

  const normalizedRoutePageId = useMemo(
    () => normalizePageSelection(routePageId),
    [routePageId],
  );

  useEffect(() => {
    if (!shouldSyncPageSelectionFromRoute(activeTab, selectedPageId, normalizedRoutePageId)) {
      return;
    }
    selectPage(normalizedRoutePageId);
  }, [activeTab, normalizedRoutePageId, selectedPageId, selectPage]);

  const handleDayShortcut = useCallback(
    (days: number) => {
      if (activeTab !== "calendar") return;
      navigateDays(days);
    },
    [activeTab, navigateDays],
  );

  const handleTabChange = useCallback(
    (tab: AgendaTab) => {
      navigate(getPathForTab(tab, selectedDateStr, selectedPageId));
    },
    [navigate, selectedDateStr, selectedPageId],
  );

  const openNotesTab = useCallback(() => {
    setPrimaryView("notes");
    navigate(getPathForTab("calendar", selectedDateStr, selectedPageId));
  }, [setPrimaryView, navigate, selectedDateStr, selectedPageId]);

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
      navigate(buildPagesPath(normalized));
    },
    [selectPage, navigate],
  );

  return {
    handleDayShortcut,
    handleTabChange,
    openNotesTab,
    handleAddPage,
    handleDeletePage,
    handleSelectPage,
  };
}
