import { useEffect, useMemo, useState } from "react";
import type { Routine } from "@shared/types";
import { useAuth } from "@core/auth";
import { fetchRoutinesByUser, loadLocalRoutines } from "@api/routines";
import { fetchNotesForRange, loadLocalStatsNotes, type StatsNote } from "@api/stats";
import { sanitizeRoutine } from "@shared/utils/validation";
import {
  buildBuckets,
  bucketizeTasks,
  computeRoutineStats,
  computeRoutineSubtaskWeekday,
  computeRoutineWeekdayByRoutine,
  moonPhaseResolver,
  resolveAllGranularity,
  resolveWindow,
  splitNotes,
  taskWeekday,
  topWords,
  wordsByMoonPhase,
  wordsOverTime,
  type Bucket,
  type Granularity,
  type MoonPhaseWords,
  type PeriodPreset,
  type RoutineStat,
  type RoutineSubtaskWeekdaySeries,
  type RoutineWeekdaySeries,
  type WordCount,
  type WordTimeSeries,
} from "../domain/computeStats";
import {
  tasksByMoonPhase,
  type MoonPhaseProductivity,
} from "../domain/moonProductivity";

const TOP_WORDS_LIMIT = 12;
const TOP_WORDS_TRACKED = 5;
const MOON_WORDS_LIMIT = 20;
const ALL_TIME_START = "1970-01-01";

export interface UseStatsParams {
  granularity: Granularity;
  preset: PeriodPreset;
  offset: number;
  moonEnabled?: boolean;
}

export interface StatsData {
  loading: boolean;
  error: string | null;
  hasData: boolean;
  granularity: Granularity;
  startDate: string;
  endDate: string;
  bucketLabels: string[];
  taskBuckets: Bucket[];
  taskWeekday: number[];
  routineStats: RoutineStat[];
  routineWeekday: RoutineWeekdaySeries[];
  routineSubtaskWeekday: RoutineSubtaskWeekdaySeries[];
  words: WordCount[];
  wordEvolution: WordTimeSeries[];
  moonWords: MoonPhaseWords[];
  moonAllWords: WordCount[];
  moonProductivity: MoonPhaseProductivity[];
}

export function useStats({ granularity, preset, offset, moonEnabled = false }: UseStatsParams): StatsData {
  const { user } = useAuth();
  const userId = user?.id;
  const [notes, setNotes] = useState<StatsNote[]>([]);
  const [routines, setRoutines] = useState<Routine[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const anchor = useMemo(() => new Date(), []);
  const window = useMemo(
    () => resolveWindow(preset, offset, anchor),
    [preset, offset, anchor],
  );
  const fetchStart = window.startDate ?? ALL_TIME_START;
  const fetchEnd = window.endDate;

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

    const load = async () => {
      try {
        if (userId) {
          const [fetchedNotes, routinesResult] = await Promise.all([
            fetchNotesForRange(userId, fetchStart, fetchEnd),
            fetchRoutinesByUser(userId),
          ]);
          if (!active) return;
          setNotes(fetchedNotes);
          setRoutines((routinesResult.data ?? []).map((routine) => sanitizeRoutine(routine)));
        } else {
          const localNotes = loadLocalStatsNotes(fetchStart, fetchEnd);
          if (!active) return;
          setNotes(localNotes);
          setRoutines(loadLocalRoutines().map((routine) => sanitizeRoutine(routine)));
        }
      } catch (loadError) {
        console.error("Error loading stats:", loadError);
        if (active) setError("Erro ao carregar estatísticas.");
      } finally {
        if (active) setLoading(false);
      }
    };

    void load();
    return () => {
      active = false;
    };
  }, [userId, fetchStart, fetchEnd]);

  return useMemo(() => {
    const { taskNotes, routineNotes } = splitNotes(notes);

    const minDate = taskNotes.concat(routineNotes).reduce<string | null>((min, note) => {
      if (!note.date) return min;
      return min === null || note.date < min ? note.date : min;
    }, null);

    const startDate = window.startDate ?? minDate ?? fetchEnd;
    const effectiveGranularity =
      preset === "all"
        ? resolveAllGranularity(granularity, startDate, fetchEnd)
        : granularity;

    const buckets = buildBuckets(effectiveGranularity, startDate, fetchEnd);
    const words = topWords(taskNotes, TOP_WORDS_LIMIT);
    const routineStats = computeRoutineStats(routineNotes, routines, startDate, fetchEnd);
    const routineIds = routineStats.map((stat) => stat.routineId);

    return {
      loading,
      error,
      hasData: notes.length > 0,
      granularity: effectiveGranularity,
      startDate,
      endDate: fetchEnd,
      bucketLabels: buckets.map((bucket) => bucket.label),
      taskBuckets: bucketizeTasks(taskNotes, buckets, effectiveGranularity),
      taskWeekday: taskWeekday(taskNotes),
      routineStats,
      routineWeekday: computeRoutineWeekdayByRoutine(
        routineNotes,
        routines,
        routineIds,
      ),
      routineSubtaskWeekday: computeRoutineSubtaskWeekday(
        routineNotes,
        routines,
        routineIds,
      ),
      words,
      wordEvolution: wordsOverTime(
        taskNotes,
        buckets,
        effectiveGranularity,
        words.slice(0, TOP_WORDS_TRACKED).map((item) => item.word),
      ),
      moonWords: moonEnabled ? wordsByMoonPhase(taskNotes, MOON_WORDS_LIMIT) : [],
      moonAllWords: moonEnabled ? topWords(taskNotes, MOON_WORDS_LIMIT) : [],
      moonProductivity: moonEnabled
        ? tasksByMoonPhase(taskNotes, moonPhaseResolver)
        : [],
    };
  }, [notes, routines, loading, error, window.startDate, fetchEnd, granularity, preset, moonEnabled]);
}
