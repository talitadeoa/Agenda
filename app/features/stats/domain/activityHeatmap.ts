import type { StatsNote } from "@api/stats";
import { formatDateForURL, parseDateFromURL } from "@shared/utils/dateUtils";

export type ActivityHeatmapNote = StatsNote & {
  createdAt?: string | null;
};

export interface ActivityHeatmapDay {
  date: string;
  count: number;
  created: number;
  completed: number;
  level: number;
  isFuture: boolean;
}

export interface ActivityHeatmapWeek {
  days: ActivityHeatmapDay[];
}

export interface ActivityHeatmap {
  startDate: string;
  endDate: string;
  weeks: ActivityHeatmapWeek[];
  total: number;
  maxCount: number;
}

interface DayActivity {
  created: number;
  completed: number;
}

const DEFAULT_WEEKS = 53;

function datePart(value: string | null | undefined): string | null {
  const match = String(value ?? "").match(/^\d{4}-\d{2}-\d{2}/);
  return match ? match[0] : null;
}

function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

function startOfSunday(date: Date): Date {
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  start.setDate(start.getDate() - start.getDay());
  return start;
}

export function activityLevel(count: number): number {
  if (count <= 0) return 0;
  if (count === 1) return 1;
  if (count <= 3) return 2;
  if (count <= 6) return 3;
  return 4;
}

export interface ActivityHeatmapRange {
  startDate: string;
  endDate: string;
  gridStart: Date;
  weeks: number;
}

export function resolveActivityHeatmapRange(
  endDate: string,
  weeks: number = DEFAULT_WEEKS,
): ActivityHeatmapRange {
  const safeWeeks = Math.max(1, Math.floor(weeks));
  const end = parseDateFromURL(endDate);
  const gridEnd = addDays(startOfSunday(end), 6);
  const gridStart = addDays(gridEnd, -(safeWeeks * 7 - 1));

  return {
    startDate: formatDateForURL(gridStart),
    endDate: formatDateForURL(gridEnd),
    gridStart,
    weeks: safeWeeks,
  };
}

export function buildActivityHeatmap(
  notes: ActivityHeatmapNote[],
  endDate: string,
  weeks: number = DEFAULT_WEEKS,
): ActivityHeatmap {
  const range = resolveActivityHeatmapRange(endDate, weeks);
  const { gridStart, startDate, endDate: gridEndDate, weeks: safeWeeks } = range;

  const activityByDate = new Map<string, DayActivity>();
  const touchDay = (date: string): DayActivity => {
    const existing = activityByDate.get(date);
    if (existing) return existing;
    const next = { created: 0, completed: 0 };
    activityByDate.set(date, next);
    return next;
  };

  for (const note of notes) {
    if (!note.routineId) {
      const createdDate = datePart(note.createdAt) ?? datePart(note.date);
      if (createdDate && createdDate >= startDate && createdDate <= gridEndDate) {
        touchDay(createdDate).created += 1;
      }
    }

    if (note.completed) {
      const completedDate = datePart(note.completedAt) ?? datePart(note.date);
      if (completedDate && completedDate >= startDate && completedDate <= gridEndDate) {
        touchDay(completedDate).completed += 1;
      }
    }
  }

  const resultWeeks: ActivityHeatmapWeek[] = [];
  let total = 0;
  let maxCount = 0;

  for (let weekIndex = 0; weekIndex < safeWeeks; weekIndex += 1) {
    const days: ActivityHeatmapDay[] = [];

    for (let dayIndex = 0; dayIndex < 7; dayIndex += 1) {
      const dateStr = formatDateForURL(
        addDays(gridStart, weekIndex * 7 + dayIndex),
      );
      const activity = activityByDate.get(dateStr);
      const created = activity?.created ?? 0;
      const completed = activity?.completed ?? 0;
      const count = created + completed;

      total += count;
      maxCount = Math.max(maxCount, count);

      days.push({
        date: dateStr,
        count,
        created,
        completed,
        level: activityLevel(count),
        isFuture: dateStr > endDate,
      });
    }

    resultWeeks.push({ days });
  }

  return {
    startDate,
    endDate: gridEndDate,
    weeks: resultWeeks,
    total,
    maxCount,
  };
}
