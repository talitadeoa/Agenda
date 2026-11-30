import type { DayMoodState } from "./state";

export function selectDayMoodByDate(state: DayMoodState) {
  return state.byDate;
}

export function selectDayMoodHistory(state: DayMoodState) {
  return state.history;
}

export function selectDayMoodLoaded(state: DayMoodState) {
  return state.isLoaded;
}

export function selectDayMoodForDate(
  state: DayMoodState,
  date: string,
) {
  return state.byDate[date] ?? null;
}
