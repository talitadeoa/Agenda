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
import type { BacklogItem, BacklogSubtask } from "@shared/types";
import type { Json } from "@api/database.types";
import { generateId } from "@shared/utils/dateUtils";
import { STORAGE_KEYS } from "@shared/utils/localStorageSync";
import {
  sanitizeBacklogItem,
  sanitizeBacklogSubtasks,
} from "@shared/utils/validation";
import { resolveCompletedAt } from "@shared/utils/completionTimestamp";
import { filterByText } from "@shared/utils/filterByText";
import { sortBacklogImportantFirst } from "../domain/sorting";
import { useAuth } from "@core/auth";
import { useRealtimeChannel } from "@core/realtime";
import { useDebouncedUpdate } from "@shared/hooks/useDebouncedUpdate";
import { useLocalFallbackSync } from "@shared/hooks/useLocalFallbackSync";
import { useLocalMutationGuard } from "@shared/hooks/useLocalMutationGuard";
import { useRefMirroredSetter } from "@shared/hooks/useRefMirroredSetter";
import { useAuthGatedInit } from "@shared/hooks/useAuthGatedInit";
import { useIdentityReset } from "@shared/hooks/useIdentityReset";
import { reduceRealtimeEvent } from "@shared/utils/realtimeEvents";
import { useFeatureRuntime } from "@features/providers/FeatureRuntime";
import {
  deleteBacklogItem,
  fetchBacklogByUser,
  insertBacklogItem,
  loadLocalBacklog,
  updateBacklogItem,
} from "@api/backlog";
import { backlogActions } from "./actions";
import { backlogReducer } from "./reducer";
import {
  selectBacklog,
  selectFocusedBacklogId,
  selectIsBacklogLoaded,
} from "./selectors";
import { initialBacklogState } from "./state";

const BACKLOG_TEXT_UPDATE_DEBOUNCE_MS = 350;

export interface BacklogProviderProps {
  children: ReactNode;
}

export interface BacklogContextValue {
  backlog: BacklogItem[];
  isLoaded: boolean;
  focusedBacklogId: string | null;
  setBacklog: (
    nextBacklogOrUpdater:
      | BacklogItem[]
      | ((prev: BacklogItem[]) => BacklogItem[]),
  ) => void;
  setFocusedBacklogId: (id: string | null) => void;
  filterBacklog: (searchQuery: string) => BacklogItem[];
  updateBacklog: (id: string, updates: Partial<BacklogItem>) => Promise<void>;
  addBacklogItem: (
    afterId?: string,
    initial?: Partial<BacklogItem>,
  ) => string;
  removeBacklogItem: (id: string) => Promise<void>;
}

const BacklogContext = createContext<BacklogContextValue | undefined>(undefined);

export function BacklogProvider({ children }: BacklogProviderProps) {
  const { user, authReady } = useAuth();
  const { notifyFeedback } = useFeatureRuntime();
  const [state, dispatch] = useReducer(backlogReducer, initialBacklogState);
  const backlog = selectBacklog(state);
  const isLoaded = selectIsBacklogLoaded(state);
  const focusedBacklogId = selectFocusedBacklogId(state);

  const backlogRef = useRef(backlog);

  const { markLocalMutation, isLocalMutation } = useLocalMutationGuard();

  const setBacklogState = useRefMirroredSetter(
    backlogRef,
    dispatch,
    backlogActions.setBacklog,
  );

  const setLoaded = useCallback((value: boolean) => {
    dispatch(backlogActions.setLoaded(value));
  }, []);

  const setFocusedBacklogId = useCallback((id: string | null) => {
    dispatch(backlogActions.setFocusedBacklogId(id));
  }, []);

  // Reset síncrono no logoff: evita que o estado da conta sobreviva ao ciclo
  // e seja gravado como dado local (e reenviado no próximo login).
  useIdentityReset(user?.id, () => {
    backlogRef.current = [];
    dispatch(backlogActions.setBacklog([]));
    dispatch(backlogActions.setLoaded(false));
    dispatch(backlogActions.setFocusedBacklogId(null));
  });

  useEffect(() => {
    backlogRef.current = backlog;
  }, [backlog]);

  const persistText = useCallback(
    async (id: string, text: string) => {
      if (!user) return;

      markLocalMutation();
      const { error } = await updateBacklogItem(user.id, id, { text });
      if (error) {
        console.error("Error flushing pending backlog text update:", error);
      }
    },
    [user, markLocalMutation],
  );

  const debounced = useDebouncedUpdate<string>(
    BACKLOG_TEXT_UPDATE_DEBOUNCE_MS,
    persistText,
  );

  useAuthGatedInit(
    user,
    authReady,
    useCallback(
      (userId: string | null) => {
        setLoaded(false);

        if (userId) {
          const fetchBacklog = async () => {
            const { data, error } = await fetchBacklogByUser(userId);

            if (error) {
              console.error("Error fetching backlog:", error);
            } else if (data) {
              setBacklogState(data.map((item) => sanitizeBacklogItem(item)));
            } else {
              setBacklogState([]);
            }

            setLoaded(true);
          };

          fetchBacklog();
          return;
        }

        const localBacklog = loadLocalBacklog().map((item) =>
          sanitizeBacklogItem(item),
        );
        setBacklogState(localBacklog);
        setLoaded(true);
      },
      [setBacklogState, setLoaded],
    ),
  );

  useRealtimeChannel("backlog", (payload) => {
    if (!user?.id || isLocalMutation()) return;

    setBacklogState((previous) => {
      const next = reduceRealtimeEvent(
        previous,
        payload,
        (raw) =>
          sanitizeBacklogItem({
            id: raw.id as string | undefined,
            text: raw.text as string | undefined,
            completed: raw.completed as boolean | undefined,
            completedAt: (raw.completed_at as string | null | undefined) ?? undefined,
            subtasks: raw.subtasks as BacklogSubtask[] | undefined,
            projectId: (raw.project_id as string | null | undefined) ?? undefined,
            section: (raw.section as string | null | undefined) ?? undefined,
            scheduledDate:
              (raw.scheduled_date as string | null | undefined) ?? undefined,
            order:
              typeof raw.order === "number" ? (raw.order as number) : undefined,
          }),
        { dedupeOnInsert: true },
      );
      return next ?? previous;
    });
  });

  useLocalFallbackSync(STORAGE_KEYS.BACKLOG, backlog, !!user, isLoaded);

  const updateBacklog = useCallback(
    async (id: string, updates: Partial<BacklogItem>) => {
      const hasScheduledDateUpdate = Object.prototype.hasOwnProperty.call(
        updates,
        "scheduledDate",
      );
      const safeUpdates: Partial<BacklogItem> = {
        ...(updates.text !== undefined ? { text: String(updates.text) } : {}),
        ...(updates.completed !== undefined
          ? { completed: !!updates.completed }
          : {}),
        ...(updates.subtasks !== undefined
          ? { subtasks: sanitizeBacklogSubtasks(updates.subtasks) }
          : {}),
        ...(updates.projectId !== undefined
          ? { projectId: updates.projectId.trim() || undefined }
          : {}),
        ...(updates.section !== undefined
          ? { section: updates.section.trim() || undefined }
          : {}),
        ...(hasScheduledDateUpdate
          ? {
              scheduledDate:
                String(updates.scheduledDate ?? "").trim() || undefined,
            }
          : {}),
        ...(updates.order !== undefined ? { order: updates.order } : {}),
      };

      const previousItem = backlogRef.current.find((item) => item.id === id);
      const completedAt =
        safeUpdates.completed !== undefined
          ? resolveCompletedAt(safeUpdates.completed, previousItem?.completedAt)
          : undefined;
      if (safeUpdates.completed !== undefined) {
        safeUpdates.completedAt = completedAt;
      }

      setBacklogState((prev) =>
        prev.map((item) => (item.id === id ? { ...item, ...safeUpdates } : item)),
      );
      markLocalMutation();

      if (!user) return;

      const isTextOnly =
        safeUpdates.text !== undefined && safeUpdates.completed === undefined;

      if (!isTextOnly && debounced.hasPending(id)) {
        await debounced.flush(id);
      }

      if (isTextOnly && safeUpdates.text !== undefined) {
        debounced.schedule(id, safeUpdates.text);
        return;
      }

      debounced.clear(id);

      const dbUpdates: Partial<
        Pick<
          BacklogItem,
          | "text"
          | "completed"
          | "completedAt"
          | "subtasks"
          | "projectId"
          | "section"
          | "scheduledDate"
          | "order"
        >
      > = {};
      if (safeUpdates.text !== undefined) dbUpdates.text = safeUpdates.text;
      if (safeUpdates.completed !== undefined) {
        dbUpdates.completed = safeUpdates.completed;
        dbUpdates.completedAt = completedAt;
      }
      if (safeUpdates.subtasks !== undefined) {
        dbUpdates.subtasks = safeUpdates.subtasks;
      }
      if (safeUpdates.projectId !== undefined) {
        dbUpdates.projectId = safeUpdates.projectId;
      }
      if (safeUpdates.section !== undefined) dbUpdates.section = safeUpdates.section;
      if (hasScheduledDateUpdate) {
        dbUpdates.scheduledDate = safeUpdates.scheduledDate;
      }
      if (safeUpdates.order !== undefined) dbUpdates.order = safeUpdates.order;

      const { error } = await updateBacklogItem(user.id, id, {
        ...(dbUpdates.text !== undefined ? { text: dbUpdates.text } : {}),
        ...(dbUpdates.completed !== undefined
          ? { completed: dbUpdates.completed }
          : {}),
        ...(dbUpdates.completed !== undefined
          ? { completed_at: dbUpdates.completedAt ?? null }
          : {}),
        ...(dbUpdates.subtasks !== undefined
          ? { subtasks: dbUpdates.subtasks as unknown as Json }
          : {}),
        ...(dbUpdates.projectId !== undefined
          ? { project_id: dbUpdates.projectId ?? null }
          : {}),
        ...(dbUpdates.section !== undefined
          ? { section: dbUpdates.section ?? null }
          : {}),
        ...(hasScheduledDateUpdate
          ? { scheduled_date: dbUpdates.scheduledDate ?? null }
          : {}),
        ...(dbUpdates.order !== undefined ? { order: dbUpdates.order } : {}),
      });
      if (error) {
        console.error("Error updating backlog item:", error);
        notifyFeedback({
          level: "error",
          message: `Erro ao atualizar backlog: ${error.message || JSON.stringify(error)}`,
        });
      }
    },
    [user, markLocalMutation, debounced, setBacklogState, notifyFeedback],
  );

  const addBacklogItem = useCallback(
    (afterId?: string, initial?: Partial<BacklogItem>) => {
      const newItem: BacklogItem = sanitizeBacklogItem({
        id: generateId(),
        text: initial?.text,
        completed: initial?.completed,
        completedAt: initial?.completed ? new Date().toISOString() : undefined,
        subtasks: initial?.subtasks,
        projectId: initial?.projectId,
        section: initial?.section,
        scheduledDate: initial?.scheduledDate,
        order: initial?.order,
      });

      setBacklogState((prev) => {
        if (!afterId) return [newItem, ...prev];

        const index = prev.findIndex((item) => item.id === afterId);
        if (index < 0) return [newItem, ...prev];
        return [...prev.slice(0, index + 1), newItem, ...prev.slice(index + 1)];
      });
      markLocalMutation();

      if (user) {
        (async () => {
          const { error } = await insertBacklogItem({
            id: newItem.id,
            user_id: user.id,
            text: newItem.text,
            completed: newItem.completed,
            completedAt: newItem.completedAt,
            subtasks: newItem.subtasks,
            projectId: newItem.projectId,
            section: newItem.section,
            scheduledDate: newItem.scheduledDate,
            order: newItem.order,
          });

          if (error) {
            console.error("Error adding backlog item (DB Insert Failed):", error);
            notifyFeedback({
              level: "error",
              message: `Erro ao salvar item do backlog: ${error.message || JSON.stringify(error)}`,
            });
            setBacklogState((prev) =>
              prev.filter((item) => item.id !== newItem.id),
            );
          }
        })();
      }

      return newItem.id;
    },
    [user, markLocalMutation, setBacklogState, notifyFeedback],
  );

  const removeBacklogItem = useCallback(
    async (id: string) => {
      setBacklogState((prev) => prev.filter((item) => item.id !== id));
      debounced.clear(id);
      markLocalMutation();

      if (!user) return;

      const { error } = await deleteBacklogItem(user.id, id);
      if (error) {
        console.error("Error removing backlog item:", error);
      }
    },
    [user, debounced, markLocalMutation, setBacklogState],
  );

  const value = useMemo<BacklogContextValue>(
    () => ({
      backlog,
      isLoaded,
      focusedBacklogId,
      setBacklog: setBacklogState,
      setFocusedBacklogId,
      filterBacklog: (searchQuery: string) =>
        sortBacklogImportantFirst(filterByText(backlog, searchQuery)),
      updateBacklog,
      addBacklogItem,
      removeBacklogItem,
    }),
    [
      backlog,
      isLoaded,
      focusedBacklogId,
      setBacklogState,
      setFocusedBacklogId,
      updateBacklog,
      addBacklogItem,
      removeBacklogItem,
    ],
  );

  return (
    <BacklogContext.Provider value={value}>{children}</BacklogContext.Provider>
  );
}

export function useBacklogContext() {
  const context = useContext(BacklogContext);
  if (!context) {
    throw new Error("useBacklog must be used within a BacklogProvider");
  }
  return context;
}
