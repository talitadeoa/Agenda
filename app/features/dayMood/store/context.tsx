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
import type { RealtimePostgresChangesPayload } from "@supabase/supabase-js";
import type { DayMood, DayMoodHistoryEntry } from "@shared/types";
import { generateId } from "@shared/utils/dateUtils";
import { logError } from "@shared/utils/logger";
import { useAuth } from "@core/auth";
import { useRealtimeChannel } from "@core/realtime";
import { useAuthGatedInit } from "@shared/hooks/useAuthGatedInit";
import { useIdentityReset } from "@shared/hooks/useIdentityReset";
import {
  dayMoodRemote,
  loadLocalDayMoodHistory,
  loadLocalDayMoods,
  mapDbDayMoodHistoryRow,
  mapDbDayMoodRow,
  saveLocalDayMoodHistory,
  saveLocalDayMoods,
} from "@api/dayMood";
import { EMOJI_RECENTS_LIMIT } from "@shared/constants/emojiUsage";
import { STORAGE_KEYS } from "@shared/utils/localStorageSync";
import {
  recentEmojisFromTimeline,
  resolveDayMoodUpdate,
  type DayMoodRecordInput,
} from "../domain/dayMood";
import { dayMoodActions } from "./actions";
import { dayMoodReducer } from "./reducer";
import {
  selectDayMoodByDate,
  selectDayMoodHistory,
  selectDayMoodLoaded,
} from "./selectors";
import { initialDayMoodState } from "./state";

export interface SaveDayMoodInput extends DayMoodRecordInput {}

export interface DayMoodContextValue {
  /** Registro atual por dia. */
  byDate: Record<string, DayMood>;
  /** Histórico de humores, do mais novo para o mais antigo. */
  history: DayMoodHistoryEntry[];
  isLoaded: boolean;
  /** Emojis recentes (mais novo primeiro), sem repetição. */
  recentEmojis: string[];
  getDayMood: (date: string) => DayMood | null;
  /** Cria/atualiza o registro do dia e registra o histórico quando o humor muda. */
  saveDayMood: (input: SaveDayMoodInput) => Promise<boolean>;
}

const DayMoodContext = createContext<DayMoodContextValue | undefined>(
  undefined,
);

export interface DayMoodProviderProps {
  children: ReactNode;
}

export function DayMoodProvider({ children }: DayMoodProviderProps) {
  const { user, authReady } = useAuth();
  const userId = user?.id ?? null;
  const [state, dispatch] = useReducer(dayMoodReducer, initialDayMoodState);

  const byDate = selectDayMoodByDate(state);
  const history = selectDayMoodHistory(state);
  const isLoaded = selectDayMoodLoaded(state);

  const byDateRef = useRef(byDate);
  byDateRef.current = byDate;
  const historyRef = useRef(history);
  historyRef.current = history;
  const userIdRef = useRef(userId);
  userIdRef.current = userId;
  const pendingSavesRef = useRef(0);
  const refreshInFlightRef = useRef(false);

  const loadMoods = useCallback(async (currentUserId: string | null) => {
    if (currentUserId && dayMoodRemote.isAvailable()) {
      const [dayMoods, remoteHistory] = await Promise.all([
        dayMoodRemote.loadAll(currentUserId),
        dayMoodRemote.loadHistory(currentUserId),
      ]);
      if (userIdRef.current !== currentUserId) return;
      dispatch(dayMoodActions.setAll(dayMoods, remoteHistory));
      return;
    }

    if (userIdRef.current !== currentUserId) return;
    dispatch(
      dayMoodActions.setAll(loadLocalDayMoods(), loadLocalDayMoodHistory()),
    );
  }, []);

  // Reset síncrono no logoff: o estado da conta não pode virar dado local.
  useIdentityReset(userId, () => {
    dispatch(dayMoodActions.setAll([], []));
    dispatch(dayMoodActions.setLoaded(false));
  });

  useAuthGatedInit(
    user,
    authReady,
    useCallback(
      (currentUserId: string | null) => {
        void loadMoods(currentUserId);
      },
      [loadMoods],
    ),
  );

  /**
   * Revalida ao voltar o foco/visibilidade para o app (PWA em segundo plano
   * pode perder o websocket do realtime) e ao recuperar a rede. Também escuta
   * `storage` no modo local para refletir mudanças feitas em outra aba.
   */
  useEffect(() => {
    const refresh = () => {
      if (pendingSavesRef.current > 0 || refreshInFlightRef.current) return;
      refreshInFlightRef.current = true;
      void loadMoods(userIdRef.current).finally(() => {
        refreshInFlightRef.current = false;
      });
    };
    const handleVisibility = () => {
      if (document.visibilityState === "visible") refresh();
    };
    const handleStorage = (event: StorageEvent) => {
      if (userIdRef.current) return;
      if (
        event.key !== STORAGE_KEYS.DAY_MOODS &&
        event.key !== STORAGE_KEYS.DAY_MOOD_HISTORY
      ) {
        return;
      }
      void loadMoods(null);
    };

    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("focus", refresh);
    window.addEventListener("online", refresh);
    window.addEventListener("storage", handleStorage);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("online", refresh);
      window.removeEventListener("storage", handleStorage);
    };
  }, [loadMoods]);

  useRealtimeChannel(
    "day_moods",
    useCallback(
      (payload: RealtimePostgresChangesPayload<Record<string, unknown>>) => {
        if (!userIdRef.current) return;

        if (payload.eventType === "DELETE") {
          const deletedDate = (payload.old as { date?: string })?.date;
          if (!deletedDate) return;
          dispatch(
            dayMoodActions.setAll(
              Object.values(byDateRef.current).filter(
                (day) => day.date !== deletedDate,
              ),
              historyRef.current,
            ),
          );
          return;
        }

        const incoming = mapDbDayMoodRow(
          payload.new as Parameters<typeof mapDbDayMoodRow>[0],
        );
        if (!incoming.date) return;
        dispatch(dayMoodActions.upsert(incoming, null));
      },
      [],
    ),
  );

  useRealtimeChannel(
    "day_mood_history",
    useCallback(
      (payload: RealtimePostgresChangesPayload<Record<string, unknown>>) => {
        if (!userIdRef.current) return;

        if (payload.eventType === "INSERT") {
          const entry = mapDbDayMoodHistoryRow(
            payload.new as Parameters<typeof mapDbDayMoodHistoryRow>[0],
          );
          const next = [
            entry,
            ...historyRef.current.filter((item) => item.id !== entry.id),
          ];
          dispatch(dayMoodActions.setHistory(next));
          return;
        }

        if (payload.eventType === "DELETE") {
          const deletedId = (payload.old as { id?: string })?.id;
          if (!deletedId) return;
          dispatch(
            dayMoodActions.setHistory(
              historyRef.current.filter((item) => item.id !== deletedId),
            ),
          );
        }
      },
      [],
    ),
  );

  const getDayMood = useCallback(
    (date: string) => byDateRef.current[date] ?? null,
    [],
  );

  const saveDayMood = useCallback(
    async ({ date, emoji, note }: SaveDayMoodInput) => {
      if (!date.trim()) return false;

      const previousDay = byDateRef.current[date];
      const plan = resolveDayMoodUpdate({
        current: previousDay,
        input: { date, emoji, note },
        now: new Date(),
        createId: generateId,
      });

      const nextByDate = { ...byDateRef.current, [date]: plan.dayMood };
      const nextHistory = plan.historyEntry
        ? [plan.historyEntry, ...historyRef.current]
        : historyRef.current;

      byDateRef.current = nextByDate;
      historyRef.current = nextHistory;
      dispatch(dayMoodActions.upsert(plan.dayMood, plan.historyEntry));

      const currentUserId = userIdRef.current;
      if (!currentUserId || !dayMoodRemote.isAvailable()) {
        saveLocalDayMoods(Object.values(nextByDate));
        saveLocalDayMoodHistory(nextHistory);
        return true;
      }

      pendingSavesRef.current += 1;
      try {
        const saved = await dayMoodRemote.save(plan.dayMood, currentUserId);
        if (!saved) {
          // Reverte o registro do dia e o histórico otimistas.
          const revertedByDate = { ...byDateRef.current };
          if (previousDay) revertedByDate[date] = previousDay;
          else delete revertedByDate[date];

          byDateRef.current = revertedByDate;
          historyRef.current = historyRef.current.filter(
            (entry) => entry.id !== plan.historyEntry?.id,
          );
          dispatch(
            dayMoodActions.setAll(
              Object.values(revertedByDate),
              historyRef.current,
            ),
          );
          logError("Error saving day mood:", { date });
          return false;
        }

        if (plan.historyEntry) {
          const appended = await dayMoodRemote.appendHistory(
            plan.historyEntry,
            currentUserId,
          );
          if (!appended) {
            logError("Error saving day mood history:", {
              date,
              emoji: plan.historyEntry.emoji,
            });
          }
        }

        return true;
      } finally {
        pendingSavesRef.current = Math.max(0, pendingSavesRef.current - 1);
      }
    },
    [],
  );

  const recentEmojis = useMemo(
    () =>
      recentEmojisFromTimeline(
        history,
        EMOJI_RECENTS_LIMIT,
      ),
    [history],
  );

  const value = useMemo<DayMoodContextValue>(
    () => ({
      byDate,
      history,
      isLoaded,
      recentEmojis,
      getDayMood,
      saveDayMood,
    }),
    [
      byDate,
      history,
      isLoaded,
      recentEmojis,
      getDayMood,
      saveDayMood,
    ],
  );

  return (
    <DayMoodContext.Provider value={value}>
      {children}
    </DayMoodContext.Provider>
  );
}

export function useDayMoodContext(): DayMoodContextValue {
  const context = useContext(DayMoodContext);
  if (!context) {
    throw new Error("useDayMood must be used within a DayMoodProvider");
  }
  return context;
}

/** Versão tolerante: a UI pode optar por não renderizar sem provider. */
export function useOptionalDayMoodContext(): DayMoodContextValue | null {
  return useContext(DayMoodContext) ?? null;
}
