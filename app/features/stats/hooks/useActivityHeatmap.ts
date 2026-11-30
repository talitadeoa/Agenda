import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@core/auth";
import {
  fetchAllNotesForRange,
  loadLocalAllNotesForRange,
  type StatsNote,
} from "@api/stats";
import { formatDateForURL } from "@shared/utils/dateUtils";
import {
  buildActivityHeatmap,
  resolveActivityHeatmapRange,
  type ActivityHeatmap,
} from "../domain/activityHeatmap";

const HEATMAP_WEEKS = 53;

export interface ActivityHeatmapData {
  heatmap: ActivityHeatmap;
  loading: boolean;
  error: string | null;
}

export function useActivityHeatmap(): ActivityHeatmapData {
  const { user } = useAuth();
  const userId = user?.id;
  const anchor = useMemo(() => new Date(), []);
  const endDate = formatDateForURL(anchor);
  const range = useMemo(
    () => resolveActivityHeatmapRange(endDate, HEATMAP_WEEKS),
    [endDate],
  );

  const [notes, setNotes] = useState<StatsNote[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

    const load = async () => {
      try {
        const fetched = userId
          ? await fetchAllNotesForRange(userId, range.startDate, range.endDate)
          : loadLocalAllNotesForRange(range.startDate, range.endDate);

        if (!active) return;
        setNotes(fetched);
      } catch (loadError) {
        console.error("Error loading activity heatmap:", loadError);
        if (active) setError("Erro ao carregar o mapa de atividade.");
      } finally {
        if (active) setLoading(false);
      }
    };

    void load();
    return () => {
      active = false;
    };
  }, [userId, range.startDate, range.endDate]);

  const heatmap = useMemo(
    () => buildActivityHeatmap(notes, endDate, HEATMAP_WEEKS),
    [notes, endDate],
  );

  return { heatmap, loading, error };
}
