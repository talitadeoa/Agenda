import type { CalendarViewRange, PrimaryView } from "@shared/types";

export type AgendaViewMode = "day" | "week" | "month";

export interface AgendaViewSelection {
  primaryView: PrimaryView;
  calendarRange?: CalendarViewRange;
}

export const AGENDA_VIEW_MODES: readonly AgendaViewMode[] = ["day", "week", "month"];

export const AGENDA_VIEW_MODE_LABELS: Record<AgendaViewMode, string> = {
  day: "Dia",
  week: "Semana",
  month: "Mês",
};

export function selectionForMode(mode: AgendaViewMode): AgendaViewSelection {
  if (mode === "day") return { primaryView: "notes" };
  return {
    primaryView: "calendar",
    calendarRange: mode === "week" ? "week" : "month",
  };
}

export function resolveActiveMode(
  primaryView: PrimaryView,
  calendarRange: CalendarViewRange,
): AgendaViewMode {
  if (primaryView === "notes") return "day";
  return calendarRange === "week" ? "week" : "month";
}
