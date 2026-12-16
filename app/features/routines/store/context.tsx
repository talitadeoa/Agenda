import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { Routine } from "@shared/types";
import { generateId } from "@shared/utils/dateUtils";
import { STORAGE_KEYS } from "@shared/utils/localStorageSync";
import { sanitizeRoutine } from "@shared/utils/validation";
import { useAuth } from "@core/auth";
import { useRealtimeChannel } from "@core/realtime";
import { useLocalFallbackSync } from "@shared/hooks/useLocalFallbackSync";
import { useAuthGatedInit } from "@shared/hooks/useAuthGatedInit";
import { useIdentityReset } from "@shared/hooks/useIdentityReset";
import { reduceRealtimeEvent } from "@shared/utils/realtimeEvents";
import { useFeatureRuntime } from "@features/providers/FeatureRuntime";
import { useLunarData } from "@features/calendar";
import { matchesLunarRoutine, matchesRoutine } from "../domain/routineSchedule";
import {
  buildFrequencyConfig,
  normalizeRoutineForType,
} from "./routineNormalization";
import {
  deleteRoutineById,
  fetchRoutinesByUser,
  insertRoutine,
  loadLocalRoutines,
  resolveRoutineStartDate,
  routineFieldsFromFrequencyConfig,
  updateRoutineById,
  updateRoutineOrders,
} from "@api/routines";

export interface RoutinesProviderProps {
  children: ReactNode;
}

export interface RoutinesContextValue {
  routines: Routine[];
  isLoaded: boolean;
  addRoutine: (
    text: string,
    type: Routine["type"],
    config?: Partial<Routine>,
  ) => Promise<void>;
  removeRoutine: (id: string) => Promise<void>;
  updateRoutine: (id: string, updates: Partial<Routine>) => Promise<void>;
  reorderRoutines: (fromId: string, toId: string) => Promise<void>;
  shouldShowRoutine: (routine: Routine, checkDate: Date) => boolean;
}

const RoutinesContext = createContext<RoutinesContextValue | undefined>(
  undefined,
);

function mapRoutineFromPayload(row: Record<string, unknown>): Routine {
  return sanitizeRoutine({
    id: String(row.id ?? ""),
    text: String(row.text ?? ""),
    type: String(row.type ?? "daily") as Routine["type"],
    startDate: String(row.start_date ?? ""),
    subtasks: row.subtasks as Routine["subtasks"],
    order: typeof row.order === "number" ? row.order : undefined,
    ...routineFieldsFromFrequencyConfig(row.frequency_config),
  });
}

export function RoutinesProvider({ children }: RoutinesProviderProps) {
  const { user, authReady } = useAuth();
  const { notifyFeedback } = useFeatureRuntime();
  const lunarData = useLunarData();
  const [routines, setRoutines] = useState<Routine[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);
  const routinesRef = useRef(routines);
  const isLoadedRef = useRef(false);

  // Reset síncrono no logoff: sem isso o NotesProvider (filho, efeito antes do
  // pai) ainda enxerga as rotinas da conta e materializa ocorrências novas.
  useIdentityReset(user?.id, () => {
    routinesRef.current = [];
    isLoadedRef.current = false;
    setIsLoaded(false);
    setRoutines([]);
  });

  useEffect(() => {
    routinesRef.current = routines;
  }, [routines]);

  useAuthGatedInit(
    user,
    authReady,
    useCallback((userId: string | null) => {
      isLoadedRef.current = false;
      setIsLoaded(false);

      if (userId) {
        const fetchRoutines = async () => {
          const { data, error } = await fetchRoutinesByUser(userId);

          if (error) {
            console.error("Error fetching routines:", error);
          } else if (data) {
            const mapped: Routine[] = data.map((routine) =>
              sanitizeRoutine(routine),
            );
            mapped.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
            setRoutines(mapped);
          }
          isLoadedRef.current = true;
          setIsLoaded(true);
        };

        fetchRoutines();
        return;
      }

      const localRoutines = loadLocalRoutines();
      setRoutines(localRoutines.map((routine) => sanitizeRoutine(routine)));
      isLoadedRef.current = true;
      setIsLoaded(true);
    }, []),
  );

  useRealtimeChannel("routines", (payload) => {
    if (!user?.id) return;

    setRoutines((previous) => {
      const next = reduceRealtimeEvent(
        previous,
        payload,
        mapRoutineFromPayload,
        {
          dedupeOnInsert: true,
          sort: (a, b) => (a.order ?? 0) - (b.order ?? 0),
        },
      );
      return next ?? previous;
    });
  });

  useLocalFallbackSync(STORAGE_KEYS.ROUTINES, routines, !!user, isLoadedRef);

  const addRoutine = useCallback(
    async (
      text: string,
      type: Routine["type"],
      config: Partial<Routine> = {},
    ) => {
      const newRoutineConfig = { ...config };
      delete newRoutineConfig.id;
      delete newRoutineConfig.text;
      delete newRoutineConfig.type;
      delete newRoutineConfig.startDate;
      delete newRoutineConfig.subtasks;

      const startDate = resolveRoutineStartDate();
      const tempId = generateId();
      const nextOrder =
        routinesRef.current.reduce(
          (max, routine) => Math.max(max, routine.order ?? 0),
          -1,
        ) + 1;
      const optimisticRoutine: Routine = sanitizeRoutine({
        id: tempId,
        text,
        type,
        startDate,
        order: nextOrder,
        ...config,
      });

      setRoutines((previous) => [...previous, optimisticRoutine]);

      if (!user) return;

      const dbRoutine = {
        user_id: user.id,
        text: optimisticRoutine.text,
        type: optimisticRoutine.type,
        start_date: startDate,
        frequency_config: buildFrequencyConfig(optimisticRoutine),
        subtasks: optimisticRoutine.subtasks ?? [],
        order: nextOrder,
      };

      const { data, error } = await insertRoutine(dbRoutine);

      if (error) {
        console.error("Error adding routine:", error);
        setRoutines((previous) =>
          previous.filter((routine) => routine.id !== tempId),
        );
      } else if (data) {
        setRoutines((previous) =>
          previous.map((routine) =>
            routine.id === tempId ? { ...routine, id: data.id } : routine,
          ),
        );
      }
    },
    [user],
  );

  const removeRoutine = useCallback(
    async (id: string) => {
      const previousRoutines = [...routinesRef.current];
      setRoutines((previous) => previous.filter((routine) => routine.id !== id));

      if (!user) return;

      const { error } = await deleteRoutineById(user.id, id);

      if (error) {
        console.error("Error deleting routine:", error);
        notifyFeedback({
          level: "error",
          message: "Erro ao excluir rotina. Tente novamente.",
        });
        setRoutines(previousRoutines);
      }
    },
    [user, notifyFeedback],
  );

  const updateRoutine = useCallback(
    async (id: string, updates: Partial<Routine>) => {
      const previousRoutines = [...routinesRef.current];
      const existing = previousRoutines.find((routine) => routine.id === id);
      if (!existing) return;

      const merged: Routine = { ...existing, ...updates, id };
      const normalized = normalizeRoutineForType(merged);

      setRoutines((previous) =>
        previous.map((routine) => (routine.id === id ? normalized : routine)),
      );

      if (!user) return;

      const frequencyConfig = buildFrequencyConfig(normalized);
      const { error } = await updateRoutineById(user.id, id, {
        text: normalized.text,
        type: normalized.type,
        start_date: normalized.startDate ?? null,
        frequency_config: frequencyConfig,
        subtasks: normalized.subtasks ?? [],
      });

      if (error) {
        console.error("Error updating routine:", error);
        notifyFeedback({
          level: "error",
          message: "Erro ao atualizar rotina. Tente novamente.",
        });
        setRoutines(previousRoutines);
      }
    },
    [user, notifyFeedback],
  );

  const reorderRoutines = useCallback(
    async (fromId: string, toId: string) => {
      const previousRoutines = [...routinesRef.current];
      const fromIndex = previousRoutines.findIndex((routine) => routine.id === fromId);
      const toIndex = previousRoutines.findIndex((routine) => routine.id === toId);
      if (fromIndex < 0 || toIndex < 0 || fromIndex === toIndex) return;

      const next = [...previousRoutines];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      const ordered = next.map((routine, index) => ({ ...routine, order: index }));

      setRoutines(ordered);

      if (!user) return;

      const { error } = await updateRoutineOrders(
        user.id,
        ordered.map((routine) => ({ id: routine.id, order: routine.order as number })),
      );

      if (error) {
        console.error("Error reordering routines:", error);
        notifyFeedback({
          level: "error",
          message: "Erro ao reordenar rotinas. Tente novamente.",
        });
        setRoutines(previousRoutines);
      }
    },
    [user, notifyFeedback],
  );

  const shouldShowRoutine = useCallback(
    (routine: Routine, checkDate: Date): boolean => {
      if (routine.type === "lunar") {
        return matchesLunarRoutine(routine, checkDate, lunarData.lunarData);
      }
      return matchesRoutine(routine, checkDate);
    },
    [lunarData.lunarData],
  );

  const value = useMemo<RoutinesContextValue>(
    () => ({
      routines,
      isLoaded,
      addRoutine,
      removeRoutine,
      updateRoutine,
      reorderRoutines,
      shouldShowRoutine,
    }),
    [
      routines,
      isLoaded,
      addRoutine,
      removeRoutine,
      updateRoutine,
      reorderRoutines,
      shouldShowRoutine,
    ],
  );

  return (
    <RoutinesContext.Provider value={value}>{children}</RoutinesContext.Provider>
  );
}

export function useRoutinesContext() {
  const context = useContext(RoutinesContext);
  if (!context) {
    throw new Error("useRoutines must be used within a RoutinesProvider");
  }
  return context;
}
