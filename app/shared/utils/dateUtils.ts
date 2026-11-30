// Date Utilities

import {
  MONTH_LABELS_FULL,
  WEEKDAY_LABELS_FULL,
  WEEKDAY_LABELS_LOWER,
} from "@shared/constants/dates";

export function generateId(): string {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function (c) {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function formatDateForURL(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function parseDateFromURL(dateStr: string): Date {
  const date = new Date(dateStr + "T12:00:00");
  return isNaN(date.getTime()) ? new Date() : date;
}

export function isSameCalendarDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export function shouldShowGoToToday(selectedDate: Date, now = new Date()): boolean {
  return !isSameCalendarDay(selectedDate, now);
}

export function startOfWeek(date: Date): Date {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const diff = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - diff);
  return d;
}

export function forEachDayInRange(
  startDate: Date,
  endDate: Date,
  callback: (date: Date) => void,
): void {
  const cursor = new Date(startDate);
  while (cursor <= endDate) {
    callback(new Date(cursor));
    cursor.setDate(cursor.getDate() + 1);
  }
}

export function shiftDateString(dateStr: string, days: number): string {
  const date = parseDateFromURL(dateStr);
  date.setDate(date.getDate() + days);
  return formatDateForURL(date);
}

export function getWeekDateRange(
  date: Date,
  weekStartsOn: 0 | 1 = 1,
): {
  dates: string[];
  startDate: Date;
  endDate: Date;
} {
  const start = new Date(date);
  start.setDate(start.getDate() - ((start.getDay() - weekStartsOn + 7) % 7));
  start.setHours(12, 0, 0, 0);

  const dates: string[] = [];
  for (let i = 0; i < 7; i++) {
    const day = new Date(start);
    day.setDate(start.getDate() + i);
    day.setHours(12, 0, 0, 0);
    dates.push(formatDateForURL(day));
  }

  const endDate = new Date(start);
  endDate.setDate(start.getDate() + 6);
  endDate.setHours(12, 0, 0, 0);

  return { dates, startDate: start, endDate };
}

export function formatDateTime(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  const hours = date.getHours();
  const minutes = String(date.getMinutes()).padStart(2, "0");
  const ampm = hours >= 12 ? "pm" : "am";
  const displayHours = hours % 12 || 12;
  return `${month}/${day} ${displayHours}:${minutes} ${ampm}`;
}

export function formatMonthTitle(date: Date): string {
  return date.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
}

export function formatDayTitle(
  date: Date,
  { includeYear = true }: { includeYear?: boolean } = {},
): string {
  const weekday = WEEKDAY_LABELS_FULL[date.getDay()];
  const day = String(date.getDate()).padStart(2, "0");
  const month = MONTH_LABELS_FULL[date.getMonth()];
  const base = `${weekday}, ${day} de ${month}`;
  return includeYear ? `${base} de ${date.getFullYear()}` : base;
}

export function formatDayTitleCompact(date: Date): string {
  return `${WEEKDAY_LABELS_LOWER[date.getDay()]}, ${date.getDate()}`;
}

/**
 * Rótulo curto de um intervalo de 7 dias ("17 a 23 de Novembro"). Datas
 * `YYYY-MM-DD`; meses diferentes aparecem nos dois extremos.
 */
export function formatWeekRangeLabel(dates: string[]): string {
  if (dates.length === 0) return "";
  const start = parseDateFromURL(dates[0]);
  const end = parseDateFromURL(dates[dates.length - 1]);
  if (start.getMonth() === end.getMonth()) {
    return `${start.getDate()} a ${end.getDate()} de ${MONTH_LABELS_FULL[end.getMonth()]}`;
  }
  return `${start.getDate()} de ${MONTH_LABELS_FULL[start.getMonth()]} a ${end.getDate()} de ${MONTH_LABELS_FULL[end.getMonth()]}`;
}

/**
 * Data/hora legível para históricos (ex.: "24/11 14:32"). Aceita ISO 8601 ou
 * `YYYY-MM-DD` (ancorado ao meio-dia local para não voltar um dia).
 */
export function formatHistoryTimestamp(value: string): string {
  const isoDateOnly = /^\d{4}-\d{2}-\d{2}$/.test(value);
  const date = new Date(isoDateOnly ? `${value}T12:00:00` : value);
  if (Number.isNaN(date.getTime())) return value;

  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${day}/${month} ${hours}:${minutes}`;
}

function getMonthDates(year: number, monthIndex: number): string[] {
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const dates: string[] = [];
  for (let day = 1; day <= daysInMonth; day++) {
    dates.push(formatDateForURL(new Date(year, monthIndex, day, 12)));
  }
  return dates;
}

export interface UpcomingMonthRange {
  key: string;
  date: Date;
  dates: string[];
}

export interface UpcomingWindow {
  currentDates: string[];
  months: UpcomingMonthRange[];
  allDates: string[];
}

export function buildUpcomingWindow(
  today: Date,
  upcomingMonthCount = 5,
): UpcomingWindow {
  const base = new Date(today);
  base.setHours(12, 0, 0, 0);

  const currentDates: string[] = [];
  const lastDay = new Date(
    base.getFullYear(),
    base.getMonth() + 1,
    0,
  ).getDate();
  for (let day = base.getDate(); day <= lastDay; day++) {
    currentDates.push(
      formatDateForURL(new Date(base.getFullYear(), base.getMonth(), day, 12)),
    );
  }

  const months: UpcomingMonthRange[] = [];
  for (let offset = 1; offset <= upcomingMonthCount; offset++) {
    const monthDate = new Date(
      base.getFullYear(),
      base.getMonth() + offset,
      1,
      12,
    );
    months.push({
      key: formatDateForURL(monthDate).slice(0, 7),
      date: monthDate,
      dates: getMonthDates(monthDate.getFullYear(), monthDate.getMonth()),
    });
  }

  return {
    currentDates,
    months,
    allDates: [...currentDates, ...months.flatMap((month) => month.dates)],
  };
}

/**
 * Versão compacta do intervalo da semana, para cabeçalhos estreitos:
 * "17 – 23 nov" ou "30 nov – 6 dez". Datas `YYYY-MM-DD`.
 */
export function formatWeekRangeLabelCompact(dates: string[]): string {
  if (dates.length === 0) return "";
  const start = parseDateFromURL(dates[0]);
  const end = parseDateFromURL(dates[dates.length - 1]);
  const startMonth = MONTH_LABELS_FULL[start.getMonth()].slice(0, 3).toLowerCase();
  const endMonth = MONTH_LABELS_FULL[end.getMonth()].slice(0, 3).toLowerCase();
  if (start.getMonth() === end.getMonth()) {
    return `${start.getDate()} – ${end.getDate()} ${endMonth}`;
  }
  return `${start.getDate()} ${startMonth} – ${end.getDate()} ${endMonth}`;
}
