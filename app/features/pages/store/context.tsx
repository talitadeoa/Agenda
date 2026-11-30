import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  type ReactNode,
} from "react";
import type { Page } from "@shared/types";
import { generateId } from "@shared/utils/dateUtils";
import { STORAGE_KEYS } from "@shared/utils/localStorageSync";
import { sanitizePage } from "@shared/utils/validation";
import { useAuth } from "@core/auth";
import { useRealtimeChannel } from "@core/realtime";
import { useLocalMutationGuard } from "@shared/hooks/useLocalMutationGuard";
import { useRefMirroredSetter } from "@shared/hooks/useRefMirroredSetter";
import { useAuthGatedInit } from "@shared/hooks/useAuthGatedInit";
import { useIdentityReset } from "@shared/hooks/useIdentityReset";
import { useDebouncedUpdate } from "@shared/hooks/useDebouncedUpdate";
import { useLocalFallbackSync } from "@shared/hooks/useLocalFallbackSync";
import {
  deletePageById,
  fetchPagesByUser,
  insertPage,
  loadLocalPages,
  updatePageById,
} from "@api/pages";
import { pagesActions } from "./actions";
import {
  applyRealtimePageEvent,
  sanitizePagesCollection,
} from "./pageSyncService";
import { pagesReducer } from "./reducer";
import {
  selectPages,
  selectPagesLoading,
  selectSelectedPageId,
} from "./selectors";
import { initialPagesState } from "./state";

const PAGE_UPDATE_DEBOUNCE_MS = 350;

type PageUpdates = Partial<Omit<Page, "id" | "createdAt">>;

export interface PagesProviderProps {
  children: ReactNode;
}

export interface PagesContextValue {
  pages: Page[];
  selectedPage: Page | null;
  selectedPageId: string | null;
  loading: boolean;
  addPage: () => Promise<Page | null>;
  updatePage: (id: string, updates: PageUpdates) => Promise<void>;
  deletePage: (id: string) => Promise<void>;
  selectPage: (id: string | null) => void;
}

const PagesContext = createContext<PagesContextValue | undefined>(undefined);

export function PagesProvider({ children }: PagesProviderProps) {
  const { user, authReady } = useAuth();
  const [state, dispatch] = useReducer(pagesReducer, initialPagesState);
  const pages = selectPages(state);
  const selectedPageId = selectSelectedPageId(state);
  const loading = selectPagesLoading(state);

  const pagesRef = useRef<Page[]>(pages);
  const selectedPageIdRef = useRef<string | null>(selectedPageId);
  const isLoadedRef = useRef(false);

  // Reset síncrono no logoff: o estado da conta não pode ser persistido como
  // dado local nem reenviado no próximo login.
  useIdentityReset(user?.id, () => {
    pagesRef.current = [];
    selectedPageIdRef.current = null;
    isLoadedRef.current = false;
    dispatch(pagesActions.setPages([]));
    dispatch(pagesActions.setSelectedPageId(null));
    dispatch(pagesActions.setLoading(false));
  });

  const { markLocalMutation, isLocalMutation } = useLocalMutationGuard();

  const setPagesState = useRefMirroredSetter(
    pagesRef,
    dispatch,
    pagesActions.setPages,
  );

  const setSelectedPageIdState = useCallback((id: string | null) => {
    selectedPageIdRef.current = id;
    dispatch(pagesActions.setSelectedPageId(id));
  }, []);

  const setLoadingState = useCallback((value: boolean) => {
    dispatch(pagesActions.setLoading(value));
  }, []);

  useEffect(() => {
    pagesRef.current = pages;
  }, [pages]);

  useEffect(() => {
    selectedPageIdRef.current = selectedPageId;
  }, [selectedPageId]);

  const persistPageUpdate = useCallback(
    async (id: string, updates: PageUpdates) => {
      if (!user) return;

      const dbUpdates: Record<string, string | boolean> = {};
      if (updates.title !== undefined) dbUpdates.title = updates.title;
      if (updates.content !== undefined) dbUpdates.content = updates.content;
      if (updates.pinned !== undefined) dbUpdates.pinned = updates.pinned;
      dbUpdates.updated_at = new Date().toISOString();

      markLocalMutation();
      const { error } = await updatePageById(user.id, id, dbUpdates);
      if (error) {
        console.error("Error flushing pending page update:", error);
      }
    },
    [user, markLocalMutation],
  );

  const debounced = useDebouncedUpdate<PageUpdates>(
    PAGE_UPDATE_DEBOUNCE_MS,
    persistPageUpdate,
  );

  useAuthGatedInit(
    user,
    authReady,
    useCallback(
      (userId: string | null) => {
        isLoadedRef.current = false;

        const applyLoadedPages = (loaded: Page[]) => {
          const mappedPages = sanitizePagesCollection(loaded);
          const nextSelectedPageId =
            selectedPageIdRef.current ??
            (mappedPages.length > 0 ? mappedPages[0].id : null);

          pagesRef.current = mappedPages;
          selectedPageIdRef.current = nextSelectedPageId;
          dispatch(
            pagesActions.replaceState({
              pages: mappedPages,
              selectedPageId: nextSelectedPageId,
              loading: false,
            }),
          );
        };

        if (userId) {
          const fetchPages = async () => {
            setLoadingState(true);
            const { data, error } = await fetchPagesByUser(userId);

            if (error) {
              console.error("Error fetching pages:", error);
              setLoadingState(false);
            } else {
              applyLoadedPages(data ?? []);
            }
            isLoadedRef.current = true;
          };

          fetchPages();
          return;
        }

        applyLoadedPages(loadLocalPages());
        isLoadedRef.current = true;
      },
      [setLoadingState],
    ),
  );

  useRealtimeChannel("pages", (payload) => {
    if (!user?.id || isLocalMutation()) return;

    setPagesState(
      (previous) =>
        applyRealtimePageEvent(previous, payload as {
          eventType?: string;
          new?: Record<string, unknown>;
          old?: Record<string, unknown>;
        }),
    );
  });

  useLocalFallbackSync(STORAGE_KEYS.PAGES, pages, !!user, isLoadedRef);

  const selectedPage = useMemo(
    () => pages.find((page) => page.id === selectedPageId) || null,
    [pages, selectedPageId],
  );

  const addPage = useCallback(async () => {
    const now = new Date().toISOString();
    const newPage: Page = sanitizePage({
      id: generateId(),
      title: "Nova Página",
      content: "",
      createdAt: now,
      updatedAt: now,
    });

    if (user) {
      markLocalMutation();
      const { data, error } = await insertPage({
        title: newPage.title,
        content: newPage.content,
        user_id: user.id,
      });

      if (error) {
        console.error("Error adding page:", error);
        return null;
      }
      if (!data) return null;

      const createdPage: Page = sanitizePage(data);
      setPagesState((previous) => [createdPage, ...previous]);
      setSelectedPageIdState(createdPage.id);
      return createdPage;
    }

    setPagesState((previous) => [newPage, ...previous]);
    setSelectedPageIdState(newPage.id);
    return newPage;
  }, [user, markLocalMutation, setPagesState, setSelectedPageIdState]);

  const updatePage = useCallback(
    async (id: string, updates: PageUpdates) => {
      const safeUpdates: PageUpdates = {
        ...(updates.title !== undefined ? { title: String(updates.title) } : {}),
        ...(updates.content !== undefined
          ? { content: String(updates.content) }
          : {}),
        ...(updates.pinned !== undefined
          ? { pinned: updates.pinned === true }
          : {}),
        ...(updates.updatedAt !== undefined
          ? { updatedAt: String(updates.updatedAt) }
          : {}),
      };

      const touchesContent =
        safeUpdates.title !== undefined || safeUpdates.content !== undefined;
      const nextUpdatedAt =
        safeUpdates.updatedAt ??
        (touchesContent ? new Date().toISOString() : undefined);

      setPagesState((previous) =>
        previous.map((page) =>
          page.id === id
            ? {
                ...page,
                ...safeUpdates,
                ...(nextUpdatedAt ? { updatedAt: nextUpdatedAt } : {}),
              }
            : page,
        ),
      );
      markLocalMutation();

      if (!user) return;

      const hasPendingUpdate = debounced.hasPending(id);
      const isTextOnlyUpdate = touchesContent;

      if (!isTextOnlyUpdate && hasPendingUpdate) {
        await debounced.flush(id);
      }

      if (isTextOnlyUpdate) {
        debounced.schedule(id, safeUpdates);
        return;
      }

      debounced.clear(id);

      const dbUpdates: Record<string, string | boolean> = {};
      if (safeUpdates.title !== undefined) dbUpdates.title = safeUpdates.title;
      if (safeUpdates.content !== undefined) {
        dbUpdates.content = safeUpdates.content;
      }
      if (safeUpdates.pinned !== undefined) {
        dbUpdates.pinned = safeUpdates.pinned;
      }
      if (safeUpdates.updatedAt !== undefined) {
        dbUpdates.updated_at = safeUpdates.updatedAt;
      } else if (touchesContent) {
        dbUpdates.updated_at = new Date().toISOString();
      }

      const { error } = await updatePageById(user.id, id, dbUpdates);
      if (error) {
        console.error("Error updating page:", error);
      }
    },
    [user, markLocalMutation, debounced, setPagesState],
  );

  const deletePage = useCallback(
    async (id: string) => {
      const previousPages = [...pagesRef.current];
      setPagesState((previous) => previous.filter((page) => page.id !== id));
      debounced.clear(id);
      markLocalMutation();

      if (selectedPageIdRef.current === id) {
        setSelectedPageIdState(null);
      }

      if (!user) return;

      const { error } = await deletePageById(user.id, id);

      if (error) {
        console.error("Error deleting page:", error);
        setPagesState(previousPages);
      }
    },
    [user, debounced, markLocalMutation, setPagesState, setSelectedPageIdState],
  );

  const selectPage = useCallback((id: string | null) => {
    setSelectedPageIdState(id);
  }, [setSelectedPageIdState]);

  const value = useMemo<PagesContextValue>(
    () => ({
      pages,
      selectedPage,
      selectedPageId,
      addPage,
      updatePage,
      deletePage,
      selectPage,
      loading,
    }),
    [
      pages,
      selectedPage,
      selectedPageId,
      addPage,
      updatePage,
      deletePage,
      selectPage,
      loading,
    ],
  );

  return <PagesContext.Provider value={value}>{children}</PagesContext.Provider>;
}

export function usePagesContext() {
  const context = useContext(PagesContext);
  if (!context) {
    throw new Error("usePages must be used within a PagesProvider");
  }
  return context;
}
