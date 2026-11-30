import type { LunarDayInfo } from "@shared/types";

export interface CalendarState {
  lunarData: Record<string, LunarDayInfo>;
}

export const initialCalendarState: CalendarState = {
  lunarData: {},
};
