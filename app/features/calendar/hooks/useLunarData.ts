import { useCalendarContext } from "@features/calendar/store";
export { getLunarDay, getLunarDays } from "@features/calendar/store";

export function useLunarData() {
  return useCalendarContext().lunarDataState;
}
