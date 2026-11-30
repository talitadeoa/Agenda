import type { DayMood, DayMoodHistoryEntry } from "@shared/types";
import type { DayMoodAction } from "./actions";
import type { DayMoodState } from "./state";

function sortHistory(
  history: DayMoodHistoryEntry[],
): DayMoodHistoryEntry[] {
  return [...history].sort((a, b) => {
    if (b.selectedAt !== a.selectedAt) {
      return b.selectedAt < a.selectedAt ? -1 : 1;
    }
    return b.date < a.date ? -1 : b.date > a.date ? 1 : 0;
  });
}

export function dayMoodReducer(
  state: DayMoodState,
  action: DayMoodAction,
): DayMoodState {
  switch (action.type) {
    case "dayMood/setAll": {
      const byDate: Record<string, DayMood> = {};
      for (const day of action.payload.dayMoods) {
        if (!day.date) continue;
        byDate[day.date] = day;
      }
      return {
        byDate,
        history: sortHistory(action.payload.history),
        isLoaded: true,
      };
    }
    case "dayMood/upsert": {
      const { dayMood, historyEntry } = action.payload;
      const history = historyEntry
        ? sortHistory([
            historyEntry,
            ...state.history.filter((entry) => entry.id !== historyEntry.id),
          ])
        : state.history;

      return {
        ...state,
        byDate: {
          ...state.byDate,
          [dayMood.date]: dayMood,
        },
        history,
      };
    }
    case "dayMood/setHistory":
      return { ...state, history: sortHistory(action.payload) };
    case "dayMood/setLoaded":
      return { ...state, isLoaded: action.payload };
    default:
      return state;
  }
}
