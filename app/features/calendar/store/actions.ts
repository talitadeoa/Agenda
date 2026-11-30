import type { LunarDayInfo } from "@shared/types";

export type CalendarAction =
  | { type: "calendar/setLunarData"; payload: Record<string, LunarDayInfo> }
  | { type: "calendar/mergeLunarData"; payload: Record<string, LunarDayInfo> }
  | {
      type: "calendar/mergeMissingLunarData";
      payload: Record<string, LunarDayInfo>;
    }
  | { type: "calendar/reset" };

export const calendarActions = {
  setLunarData(lunarData: Record<string, LunarDayInfo>): CalendarAction {
    return { type: "calendar/setLunarData", payload: lunarData };
  },
  mergeLunarData(lunarData: Record<string, LunarDayInfo>): CalendarAction {
    return { type: "calendar/mergeLunarData", payload: lunarData };
  },
  mergeMissingLunarData(
    lunarData: Record<string, LunarDayInfo>,
  ): CalendarAction {
    return { type: "calendar/mergeMissingLunarData", payload: lunarData };
  },
  reset(): CalendarAction {
    return { type: "calendar/reset" };
  },
};
