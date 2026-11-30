import type { CalendarState } from "./state";

export function selectLunarData(state: CalendarState) {
  return state.lunarData;
}
