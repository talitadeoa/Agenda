import { formatDateForURL, parseDateFromURL } from "@shared/utils/dateUtils";

interface ResolveSelectedDateStateInput {
  dateParam?: string | null;
  now?: Date;
}

export function resolveSelectedDateState({
  dateParam,
  now = new Date(),
}: ResolveSelectedDateStateInput) {
  const selectedDateStr = dateParam || formatDateForURL(now);
  const selectedDate = parseDateFromURL(selectedDateStr);

  return {
    selectedDateStr,
    selectedDate,
  };
}

export function shiftDateByDays(baseDate: Date, days: number) {
  const shifted = new Date(baseDate);
  shifted.setDate(shifted.getDate() + days);
  return shifted;
}

