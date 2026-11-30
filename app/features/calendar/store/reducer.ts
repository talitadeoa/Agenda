import type { CalendarAction } from "./actions";
import type { CalendarState } from "./state";
import { initialCalendarState } from "./state";

export function calendarReducer(
  state: CalendarState,
  action: CalendarAction,
): CalendarState {
  switch (action.type) {
    case "calendar/setLunarData":
      return {
        ...state,
        lunarData: action.payload,
      };
    case "calendar/mergeLunarData":
      return {
        ...state,
        lunarData: {
          ...state.lunarData,
          ...action.payload,
        },
      };
    case "calendar/mergeMissingLunarData": {
      const nextLunarData = { ...state.lunarData };
      let changed = false;

      for (const [dateStr, dayInfo] of Object.entries(action.payload)) {
        if (nextLunarData[dateStr]) continue;
        nextLunarData[dateStr] = dayInfo;
        changed = true;
      }

      if (!changed) return state;

      return {
        ...state,
        lunarData: nextLunarData,
      };
    }
    case "calendar/reset":
      return initialCalendarState;
    default:
      return state;
  }
}
