import type { Routine, MoonPhase } from "@shared/types";
import { WEEKDAY_LABELS_LOWER, WEEKDAY_LABELS_SHORT } from "@shared/constants";
import { routineSchedule } from "./routineSchedule";

const MOON_CHIP: Record<MoonPhase, string> = {
  new: "🌑 Nova",
  "waxing-crescent": "🌒 Crescente",
  "first-quarter": "🌓 Q. crescente",
  "waxing-gibbous": "🌔 Gibosa",
  full: "🌕 Cheia",
  "waning-gibbous": "🌖 Gibosa",
  "last-quarter": "🌗 Q. minguante",
  "waning-crescent": "🌘 Minguante",
};

const MOON: Record<MoonPhase, string> = {
  new: "lua nova",
  "waxing-crescent": "lua crescente",
  "first-quarter": "quarto crescente",
  "waxing-gibbous": "gibosa crescente",
  full: "lua cheia",
  "waning-gibbous": "gibosa minguante",
  "last-quarter": "quarto minguante",
  "waning-crescent": "lua minguante",
};

function daysLabel(days?: number[]): string {
  return (days ?? []).map((d) => WEEKDAY_LABELS_LOWER[d] ?? "").filter(Boolean).join(", ");
}

export function describeRoutine(routine: Routine): string {
  const perDay = Object.keys(routine.weekdayTimes ?? {}).length > 0;
  const base = describeRoutineRecurrence(routine);
  return perDay && base ? `${base} · horário por dia` : base;
}

function describeRoutineRecurrence(routine: Routine): string {
  if (routine.type === "daily") {
    return `toda semana · ${daysLabel(routine.days)}`;
  }
  if (routine.type === "weekly") {
    const interval =
      routine.weekInterval && routine.weekInterval > 1
        ? `a cada ${routine.weekInterval} semanas`
        : "toda semana";
    return `${interval} · ${daysLabel(routine.days)}`;
  }
  if (routine.type === "biweekly") {
    return `a cada 2 semanas · ${daysLabel(routine.days)}`;
  }
  if (routine.type === "monthly") {
    const parts: string[] = [];
    if (routine.monthDays?.length) parts.push(`dia ${routine.monthDays.join(", ")}`);
    if (routine.lastDayOfMonth) parts.push("último dia");
    return `todo mês · ${parts.join(" e ") || "—"}`;
  }
  if (routine.type === "lunar") {
    return `a cada ${MOON[routine.moonPhase ?? "full"]}`;
  }
  return "";
}

function compactDays(days?: number[]): string {
  const sorted = [...new Set(days ?? [])].sort((a, b) => a - b);
  if (sorted.length === 0) return "";
  if (sorted.length === 7) return "Todos os dias";
  if (sorted.length === 5 && [1, 2, 3, 4, 5].every((d) => sorted.includes(d))) {
    return "Seg a Sex";
  }
  if (sorted.length === 2 && sorted[0] === 0 && sorted[1] === 6) {
    return "Fim de semana";
  }
  return sorted.map((d) => WEEKDAY_LABELS_SHORT[d] ?? "").filter(Boolean).join(", ");
}

/**
 * Rótulo curto de horário para o chip da linha da rotina ("" quando não há).
 * Rotina sem horário aparece em "Sem horário" no Time blocking.
 */
export function describeRoutineTimeChip(routine: Routine): string {
  // Com horário por dia o chip não cabe (sete horários possíveis); o detalhe
  // aparece no editor da rotina.
  if (Object.keys(routine.weekdayTimes ?? {}).length > 0) return "horário por dia";
  const schedule = routineSchedule(routine);
  return schedule ? `${schedule.startTime}–${schedule.endTime}` : "";
}

/**
 * Rótulo curto de recorrência para o chip da linha da rotina.
 */
export function describeRoutineChip(routine: Routine): string {
  if (routine.type === "daily") {
    return compactDays(routine.days) || "Diária";
  }
  if (routine.type === "weekly") {
    const every =
      routine.weekInterval && routine.weekInterval > 1
        ? `a cada ${routine.weekInterval} sem`
        : "Semanal";
    const days = compactDays(routine.days);
    return days ? `${every} · ${days}` : every;
  }
  if (routine.type === "biweekly") {
    const days = compactDays(routine.days);
    return days ? `2 em 2 sem · ${days}` : "2 em 2 sem";
  }
  if (routine.type === "monthly") {
    const parts: string[] = [];
    if (routine.monthDays?.length) parts.push(`dia ${routine.monthDays.join(", ")}`);
    if (routine.lastDayOfMonth) parts.push("último dia");
    return parts.join(" e ") || "Mensal";
  }
  if (routine.type === "lunar") {
    return MOON_CHIP[routine.moonPhase ?? "full"];
  }
  return "";
}
