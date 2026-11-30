import type { DayMood, DayMoodHistoryEntry } from "@shared/types";

export type DayMoodAction =
  | {
      type: "dayMood/setAll";
      payload: {
        dayMoods: DayMood[];
        history: DayMoodHistoryEntry[];
      };
    }
  | {
      type: "dayMood/upsert";
      payload: {
        dayMood: DayMood;
        historyEntry: DayMoodHistoryEntry | null;
      };
    }
  | {
      type: "dayMood/setHistory";
      payload: DayMoodHistoryEntry[];
    }
  | { type: "dayMood/setLoaded"; payload: boolean };

export const dayMoodActions = {
  setAll(
    dayMoods: DayMood[],
    history: DayMoodHistoryEntry[],
  ): DayMoodAction {
    return { type: "dayMood/setAll", payload: { dayMoods, history } };
  },
  upsert(
    dayMood: DayMood,
    historyEntry: DayMoodHistoryEntry | null,
  ): DayMoodAction {
    return { type: "dayMood/upsert", payload: { dayMood, historyEntry } };
  },
  setHistory(history: DayMoodHistoryEntry[]): DayMoodAction {
    return { type: "dayMood/setHistory", payload: history };
  },
  setLoaded(isLoaded: boolean): DayMoodAction {
    return { type: "dayMood/setLoaded", payload: isLoaded };
  },
};
