import { useCalendarContext } from "@features/calendar/store";

export function useDateNavigation() {
  return useCalendarContext().dateNavigation;
}
