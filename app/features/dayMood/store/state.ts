import type { DayMood, DayMoodHistoryEntry } from "@shared/types";

export interface DayMoodState {
  /** Registro atual por dia (`YYYY-MM-DD`). */
  byDate: Record<string, DayMood>;
  /** Histórico de humores, mais novo primeiro. */
  history: DayMoodHistoryEntry[];
  isLoaded: boolean;
}

export const initialDayMoodState: DayMoodState = {
  byDate: {},
  history: [],
  isLoaded: false,
};
