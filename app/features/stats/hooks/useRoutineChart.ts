import { useEffect, useMemo, useState } from "react";
import type { Routine } from "@shared/types";
import { useAuth } from "@core/auth";
import { fetchRoutinesByUser, loadLocalRoutines } from "@api/routines";
import { fetchNotesForRange, loadLocalStatsNotes, type StatsNote } from "@api/stats";
import { sanitizeRoutine } from "@shared/utils/validation";
import {
  buildRoutineChartBuckets,
  computeRoutineBucketSeries,
  computeRoutineSubtaskBucketSeries,
  resolveRoutineChartWindow,
  routineChartBucketGranularity,
  type Granularity,
  type RoutineBucketSeries,
  type RoutineChartMode,
  type RoutineSubtaskSeries,
} from "../domain/computeStats";

export interface UseRoutineChartParams {
  mode: RoutineChartMode;
  /** Semanas para trás a partir da semana atual (0 = semana corrente). */
  weekOffset: number;
  /** Quantas semanas agregar quando `mode === "range"`. */
  rangeWeeks: number;
}

export interface RoutineChartData {
  loading: boolean;
  error: string | null;
  startDate: string;
  endDate: string;
  /** Granularidade dos buckets: dia na semana, semana ou mês no range. */
  bucketGranularity: Granularity;
  bucketLabels: string[];
  series: RoutineBucketSeries[];
  /** Uma série por subtarefa concluída (mesmos buckets de `series`). */
  subtaskSeries: RoutineSubtaskSeries[];
  hasData: boolean;
}

/**
 * Série semanal de rotinas isolada da tela de estatísticas: busca as notas do
 * range do gráfico e separa ocorrências pai de subtarefas por bucket.
 */
export function useRoutineChart({
  mode,
  weekOffset,
  rangeWeeks,
}: UseRoutineChartParams): RoutineChartData {
  const { user } = useAuth();
  const userId = user?.id;
  const anchor = useMemo(() => new Date(), []);
  const window = useMemo(
    () => resolveRoutineChartWindow(mode, weekOffset, rangeWeeks, anchor),
    [mode, weekOffset, rangeWeeks, anchor],
  );

  const [notes, setNotes] = useState<StatsNote[]>([]);
  const [routines, setRoutines] = useState<Routine[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // As rotinas mudam pouco: carrega uma vez e só recarrega ao trocar de usuário.
  useEffect(() => {
    let active = true;

    const loadRoutines = async () => {
      try {
        const loaded = userId
          ? ((await fetchRoutinesByUser(userId)).data ?? [])
          : loadLocalRoutines();
        if (active) setRoutines(loaded.map((routine) => sanitizeRoutine(routine)));
      } catch (loadError) {
        console.error("Error loading routine chart routines:", loadError);
        if (active) setError("Erro ao carregar o gráfico de rotinas.");
      }
    };

    void loadRoutines();
    return () => {
      active = false;
    };
  }, [userId]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

    const loadNotes = async () => {
      try {
        const fetched = userId
          ? await fetchNotesForRange(userId, window.startDate, window.endDate)
          : loadLocalStatsNotes(window.startDate, window.endDate);
        if (active) setNotes(fetched);
      } catch (loadError) {
        console.error("Error loading routine chart notes:", loadError);
        if (active) setError("Erro ao carregar o gráfico de rotinas.");
      } finally {
        if (active) setLoading(false);
      }
    };

    void loadNotes();
    return () => {
      active = false;
    };
  }, [userId, window.startDate, window.endDate]);

  return useMemo(() => {
    const routineNotes = notes.filter((note) => note.routineId);
    const bucketGranularity = routineChartBucketGranularity(mode, rangeWeeks);
    const buckets = buildRoutineChartBuckets(
      mode,
      window.startDate,
      window.endDate,
      rangeWeeks,
    );
    const series = computeRoutineBucketSeries(
      routineNotes,
      routines,
      buckets,
      bucketGranularity,
    );
    const subtaskSeries = computeRoutineSubtaskBucketSeries(
      routineNotes,
      routines,
      buckets,
      bucketGranularity,
    );

    return {
      loading,
      error,
      startDate: window.startDate,
      endDate: window.endDate,
      bucketGranularity,
      bucketLabels: buckets.map((bucket) => bucket.label),
      series,
      subtaskSeries,
      hasData: series.length > 0 || subtaskSeries.length > 0,
    };
  }, [
    notes,
    routines,
    loading,
    error,
    mode,
    rangeWeeks,
    window.startDate,
    window.endDate,
  ]);
}
