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
import type { Meta, MetaPeriod } from "@shared/types";
import { formatDateForURL, generateId } from "@shared/utils/dateUtils";
import { ensureMetaStartDates, isMetaExpired } from "../domain/metaPeriod";
import { STORAGE_KEYS } from "@shared/utils/localStorageSync";
import { sanitizeMeta } from "@shared/utils/validation";
import { useAuth } from "@core/auth";
import { useRealtimeChannel } from "@core/realtime";
import { useLocalFallbackSync } from "@shared/hooks/useLocalFallbackSync";
import { useAuthGatedInit } from "@shared/hooks/useAuthGatedInit";
import { useIdentityReset } from "@shared/hooks/useIdentityReset";
import { reduceRealtimeEvent } from "@shared/utils/realtimeEvents";
import { useFeatureRuntime } from "@features/providers/FeatureRuntime";
import {
  deleteMetaById,
  fetchMetasByUser,
  insertMeta,
  loadLocalMetas,
  updateMetaById,
  updateMetaOrders,
} from "@api/metas";

export interface MetasProviderProps {
  children: ReactNode;
}

export interface MetasContextValue {
  metas: Meta[];
  addMeta: (
    text: string,
    period: MetaPeriod,
    config?: Partial<Meta>,
  ) => Promise<void>;
  removeMeta: (id: string) => Promise<void>;
  updateMeta: (id: string, updates: Partial<Meta>) => Promise<void>;
  toggleMetaActive: (id: string) => Promise<void>;
  reorderMetas: (fromId: string, toId: string) => Promise<void>;
}

const MetasContext = createContext<MetasContextValue | undefined>(undefined);

function mapMetaFromPayload(row: Record<string, unknown>): Meta {
  return sanitizeMeta({
    id: String(row.id ?? ""),
    text: String(row.text ?? ""),
    period: row.period as MetaPeriod | undefined,
    startDate: row.start_date ? String(row.start_date) : undefined,
    endDate: row.end_date ? String(row.end_date) : undefined,
    months: Array.isArray(row.months) ? (row.months as number[]) : undefined,
    texture: row.texture ? String(row.texture) : undefined,
    active: typeof row.active === "boolean" ? row.active : undefined,
    order: typeof row.order === "number" ? row.order : undefined,
  });
}

export function MetasProvider({ children }: MetasProviderProps) {
  const { user, authReady } = useAuth();
  const { notifyFeedback } = useFeatureRuntime();
  const [metas, setMetas] = useState<Meta[]>([]);
  const metasRef = useRef(metas);
  const isLoadedRef = useRef(false);

  // Reset síncrono no logoff: evita persistir as metas da conta como dado local.
  useIdentityReset(user?.id, () => {
    metasRef.current = [];
    isLoadedRef.current = false;
    setMetas([]);
  });

  useEffect(() => {
    metasRef.current = metas;
  }, [metas]);

  useAuthGatedInit(
    user,
    authReady,
    useCallback((userId: string | null) => {
      isLoadedRef.current = false;

      if (userId) {
        const fetchMetas = async () => {
          const { data, error } = await fetchMetasByUser(userId);

          if (error) {
            console.error("Error fetching metas:", error);
          } else if (data) {
            const today = formatDateForURL(new Date());
            const mapped = ensureMetaStartDates(
              data.map((meta) => sanitizeMeta(meta)),
              today,
            );
            mapped.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
            setMetas(mapped);
          }
          isLoadedRef.current = true;
        };

        fetchMetas();
        return;
      }

      const localMetas = loadLocalMetas();
      setMetas(
        ensureMetaStartDates(
          localMetas.map((meta) => sanitizeMeta(meta)),
          formatDateForURL(new Date()),
        ),
      );
      isLoadedRef.current = true;
    }, []),
  );

  useRealtimeChannel("metas", (payload) => {
    if (!user?.id) return;

    setMetas((previous) => {
      const next = reduceRealtimeEvent(
        previous,
        payload,
        mapMetaFromPayload,
        {
          dedupeOnInsert: true,
          sort: (a, b) => (a.order ?? 0) - (b.order ?? 0),
        },
      );
      return next ?? previous;
    });
  });

  useLocalFallbackSync(STORAGE_KEYS.METAS, metas, !!user, isLoadedRef);

  const addMeta = useCallback(
    async (text: string, period: MetaPeriod, config: Partial<Meta> = {}) => {
      const newMetaConfig = { ...config };
      delete newMetaConfig.id;
      delete newMetaConfig.text;
      delete newMetaConfig.period;
      delete newMetaConfig.order;

      const tempId = generateId();
      const nextOrder =
        metasRef.current.reduce(
          (max, meta) => Math.max(max, meta.order ?? 0),
          -1,
        ) + 1;
      const startsWindow = period !== "custom" && period !== "forever";
      const optimisticMeta = sanitizeMeta({
        id: tempId,
        text,
        period,
        order: nextOrder,
        active: true,
        ...newMetaConfig,
        ...(startsWindow && !newMetaConfig.startDate
          ? { startDate: formatDateForURL(new Date()) }
          : {}),
      });

      setMetas((previous) => [...previous, optimisticMeta]);

      if (!user) return;

      const { data, error } = await insertMeta({
        user_id: user.id,
        text: optimisticMeta.text,
        period: optimisticMeta.period,
        start_date: optimisticMeta.startDate ?? null,
        end_date: optimisticMeta.endDate ?? null,
        months: optimisticMeta.months,
        texture: optimisticMeta.texture,
        active: optimisticMeta.active,
        order: nextOrder,
      });

      if (error) {
        console.error("Error adding meta:", error);
        setMetas((previous) =>
          previous.filter((meta) => meta.id !== tempId),
        );
        notifyFeedback({
          level: "error",
          message: "Erro ao criar meta. Tente novamente.",
        });
      } else if (data) {
        setMetas((previous) =>
          previous.map((meta) =>
            meta.id === tempId ? { ...meta, id: data.id } : meta,
          ),
        );
      }
    },
    [user, notifyFeedback],
  );

  const removeMeta = useCallback(
    async (id: string) => {
      const previousMetas = [...metasRef.current];
      setMetas((previous) => previous.filter((meta) => meta.id !== id));

      if (!user) return;

      const { error } = await deleteMetaById(user.id, id);

      if (error) {
        console.error("Error deleting meta:", error);
        notifyFeedback({
          level: "error",
          message: "Erro ao excluir meta. Tente novamente.",
        });
        setMetas(previousMetas);
      }
    },
    [user, notifyFeedback],
  );

  const updateMeta = useCallback(
    async (id: string, updates: Partial<Meta>) => {
      const previousMetas = [...metasRef.current];
      const existing = previousMetas.find((meta) => meta.id === id);
      if (!existing) return;

      const normalized = sanitizeMeta({ ...existing, ...updates, id });

      setMetas((previous) =>
        previous.map((meta) => (meta.id === id ? normalized : meta)),
      );

      if (!user) return;

      const { error } = await updateMetaById(user.id, id, normalized);

      if (error) {
        console.error("Error updating meta:", error);
        notifyFeedback({
          level: "error",
          message: "Erro ao atualizar meta. Tente novamente.",
        });
        setMetas(previousMetas);
      }
    },
    [user, notifyFeedback],
  );

  const toggleMetaActive = useCallback(
    async (id: string) => {
      const existing = metasRef.current.find((meta) => meta.id === id);
      if (!existing) return;

      const today = formatDateForURL(new Date());
      const activating = !existing.active;
      const renewsWindow =
        activating && existing.period !== "custom" && isMetaExpired(existing, today);

      await updateMeta(id, {
        active: activating,
        ...(renewsWindow ? { startDate: today } : {}),
      });
    },
    [updateMeta],
  );

  const reorderMetas = useCallback(
    async (fromId: string, toId: string) => {
      const previousMetas = [...metasRef.current];
      const fromIndex = previousMetas.findIndex((meta) => meta.id === fromId);
      const toIndex = previousMetas.findIndex((meta) => meta.id === toId);
      if (fromIndex < 0 || toIndex < 0 || fromIndex === toIndex) return;

      const next = [...previousMetas];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      const ordered = next.map((meta, index) => ({ ...meta, order: index }));

      setMetas(ordered);

      if (!user) return;

      const { error } = await updateMetaOrders(
        user.id,
        ordered.map((meta) => ({ id: meta.id, order: meta.order as number })),
      );

      if (error) {
        console.error("Error reordering metas:", error);
        notifyFeedback({
          level: "error",
          message: "Erro ao reordenar metas. Tente novamente.",
        });
        setMetas(previousMetas);
      }
    },
    [user, notifyFeedback],
  );

  const value = useMemo<MetasContextValue>(
    () => ({
      metas,
      addMeta,
      removeMeta,
      updateMeta,
      toggleMetaActive,
      reorderMetas,
    }),
    [metas, addMeta, removeMeta, updateMeta, toggleMetaActive, reorderMetas],
  );

  return (
    <MetasContext.Provider value={value}>{children}</MetasContext.Provider>
  );
}

export function useMetasContext() {
  const context = useContext(MetasContext);
  if (!context) {
    throw new Error("useMetas must be used within a MetasProvider");
  }
  return context;
}
