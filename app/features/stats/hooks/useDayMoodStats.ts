import { useMemo } from "react";
import { useDayMood } from "@features/dayMood";
import {
  buildDayMoodTimeline,
  computeEmojiFrequency,
  dayMoodNotesWithText,
  filterTimelineByRange,
  emojiDistributionByMonth,
  type DayMoodNoteLink,
  type EmojiFrequency,
  type MonthEmojiDistribution,
} from "@features/dayMood/domain/dayMood";
import type { DayMoodHistoryEntry } from "@shared/types";

export interface DayMoodStatsData {
  loading: boolean;
  /** Eventos (seleções) dentro do período, mais novo primeiro. */
  timeline: DayMoodHistoryEntry[];
  frequency: EmojiFrequency[];
  notes: DayMoodNoteLink[];
  months: MonthEmojiDistribution[];
  totalSelections: number;
  /** Dias distintos com emoji registrado no período. */
  daysWithEmoji: number;
  /** Proporção de dias do período com nota escrita. */
  noteRate: number;
  uniqueEmojis: number;
}

interface UseDayMoodStatsParams {
  startDate: string | null;
  endDate: string;
  enabled?: boolean;
}

function countDaysInclusive(startDate: string | null, endDate: string): number {
  if (!startDate) return 0;
  const start = new Date(`${startDate}T12:00:00`);
  const end = new Date(`${endDate}T12:00:00`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 0;
  const diff = Math.round((end.getTime() - start.getTime()) / 86_400_000);
  return Math.max(0, diff + 1);
}

export function useDayMoodStats({
  startDate,
  endDate,
  enabled = true,
}: UseDayMoodStatsParams): DayMoodStatsData {
  const { byDate, history, isLoaded } = useDayMood();

  return useMemo(() => {
    const empty: DayMoodStatsData = {
      loading: enabled ? !isLoaded : false,
      timeline: [],
      frequency: [],
      notes: [],
      months: [],
      totalSelections: 0,
      daysWithEmoji: 0,
      noteRate: 0,
      uniqueEmojis: 0,
    };

    if (!enabled) return empty;

    const dayMoods = Object.values(byDate);
    const completeTimeline = buildDayMoodTimeline(dayMoods, history);
    const timeline = filterTimelineByRange(completeTimeline, startDate, endDate);
    const daysInWindow = countDaysInclusive(startDate, endDate);

    const dayMoodsInWindow = dayMoods.filter((day) => {
      if (startDate && day.date < startDate) return false;
      return day.date <= endDate;
    });

    const selectedDates = new Set(timeline.map((entry) => entry.date));
    // Nota "atual" do dia: o registro pode ter a nota editada depois da última
    // troca de emoji, então vale o registro do dia, não o evento de histórico.
    const daysWithNote = new Set(
      dayMoodsInWindow
        .filter((day) => day.note.trim().length > 0)
        .map((day) => day.date),
    );

    const notes = dayMoodNotesWithText(dayMoodsInWindow);

    const frequency = computeEmojiFrequency(timeline);

    return {
      loading: !isLoaded,
      timeline: timeline.slice(0, 120),
      frequency,
      notes,
      months: emojiDistributionByMonth(timeline),
      totalSelections: timeline.length,
      daysWithEmoji: selectedDates.size,
      noteRate:
        daysInWindow > 0 ? Math.min(1, daysWithNote.size / daysInWindow) : 0,
      uniqueEmojis: new Set(timeline.map((entry) => entry.emoji).filter(Boolean))
        .size,
    };
  }, [byDate, history, isLoaded, enabled, startDate, endDate]);
}
