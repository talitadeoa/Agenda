import type { MoonPhase, Routine, RoutineWeekdayTime } from "@shared/types";
import { formatDateForURL } from "@shared/utils/dateUtils";
import {
  formatMinutesToTime,
  normalizeTimeValue,
  parseTimeToMinutes,
} from "@shared/utils/timeBlocking";

const MS_PER_DAY = 1000 * 60 * 60 * 24;

/**
 * Horário do bloco da rotina, quando houver. Rotina sem horário é válida: a
 * ocorrência nasce na régua "Sem horário" do Time blocking e pode ser agendada
 * pela grade — o horário fica salvo na rotina (com permanência).
 */
export function routineSchedule(routine: Routine): {
  startTime: string;
  endTime: string;
  startMin: number;
  endMin: number;
} | null {
  const startMin = parseTimeToMinutes(routine.startTime);
  if (startMin === null || startMin >= 24 * 60) return null;

  const rawEnd = parseTimeToMinutes(routine.endTime);
  const endMin =
    rawEnd === null || rawEnd <= startMin
      ? Math.min(24 * 60, startMin + 30)
      : rawEnd;

  return {
    startTime: formatMinutesToTime(startMin),
    endTime: formatMinutesToTime(endMin),
    startMin,
    endMin,
  };
}

/** Normaliza os horários informados pelo menu de rotinas. */
export function normalizeRoutineSchedule(
  startTime: string | null | undefined,
  endTime: string | null | undefined,
): { startTime?: string; endTime?: string } {
  const start = normalizeTimeValue(startTime);
  const end = normalizeTimeValue(endTime);
  if (!start) return {};
  // Término igual ou anterior ao início não é um intervalo: sem ele, a rotina
  // usa a duração padrão de 30 min.
  if (!end || end === start) return { startTime: start };

  const startMin = parseTimeToMinutes(start) ?? 0;
  const endMin = parseTimeToMinutes(end) ?? 0;
  if (endMin <= startMin) return { startTime: start };

  return { startTime: start, endTime: end };
}

/** Dia da semana (0..6) de uma data `YYYY-MM-DD`. */
export function weekdayOfDate(dateStr: string): number {
  return new Date(`${dateStr}T12:00:00`).getDay();
}

/** Horário resolvido de um dia da semana (override do dia ou padrão). */
export function routineWeekdaySchedule(
  routine: Routine,
  weekday: number | null | undefined,
): ReturnType<typeof routineSchedule> {
  const override =
    weekday === null || weekday === undefined
      ? undefined
      : routine.weekdayTimes?.[weekday];
  if (!override) return routineSchedule(routine);

  const resolved = routineSchedule({
    ...routine,
    startTime: override.startTime,
    endTime: override.endTime,
  });
  // Override inválido não apaga o horário padrão da rotina.
  return resolved ?? routineSchedule(routine);
}

/**
 * Horário do bloco da rotina num dia específico.
 *
 * A rotina pode ter um horário padrão (`startTime`/`endTime`) e horários
 * próprios por dia da semana (`weekdayTimes`). O do dia vence o padrão; sem
 * nenhum dos dois, o dia é "sem horário".
 */
export function routineScheduleOnDate(
  routine: Routine,
  dateStr: string,
): ReturnType<typeof routineSchedule> {
  return routineWeekdaySchedule(routine, weekdayOfDate(dateStr));
}

/** A rotina tem pelo menos um dia com horário próprio? */
export function hasRoutineWeekdayTimes(routine: Routine): boolean {
  return Object.keys(routine.weekdayTimes ?? {}).length > 0;
}

/**
 * Onde o ajuste de horário deve ser gravado ao editar um bloco na grade.
 *
 * Rotina com horários por dia: o ajuste vale para o dia do bloco (o padrão e os
 * outros dias ficam intactos). Rotina com horário único (ou sem horário): o
 * ajuste continua sendo o horário da rotina inteira, como antes.
 */
export function resolveRoutineScheduleTarget(
  routine: Routine,
  weekday: number | undefined,
): number | null {
  if (!hasRoutineWeekdayTimes(routine)) return null;
  if (weekday === undefined || !Number.isInteger(weekday)) return null;
  if (weekday < 0 || weekday > 6) return null;
  return weekday;
}

/**
 * Aplica um horário na rotina, no dia (`weekday` numérico) ou no padrão
 * (`weekday` = null). Devolve o patch a ser salvo em `Routine`.
 *
 * Limpar o horário de um dia remove aquele override: o dia volta ao padrão.
 * Limpar o horário padrão não toca nos horários por dia.
 */
export function applyRoutineScheduleChange(
  routine: Routine,
  weekday: number | null,
  schedule: { startTime?: string; endTime?: string },
): Partial<Routine> {
  const normalized = normalizeRoutineSchedule(
    schedule.startTime,
    schedule.endTime,
  );

  if (weekday === null) {
    return { startTime: normalized.startTime, endTime: normalized.endTime };
  }

  const weekdayTimes: Record<number, RoutineWeekdayTime | undefined> = {
    ...(routine.weekdayTimes ?? {}),
  };
  weekdayTimes[weekday] = normalized.startTime
    ? {
        startTime: normalized.startTime,
        ...(normalized.endTime ? { endTime: normalized.endTime } : {}),
      }
    : undefined;

  // `undefined` some na serialização, então a chave do dia "limpo" desaparece.
  const cleaned = Object.fromEntries(
    Object.entries(weekdayTimes).filter(([, value]) => Boolean(value)),
  ) as Record<number, RoutineWeekdayTime>;

  return { weekdayTimes: Object.keys(cleaned).length > 0 ? cleaned : undefined };
}

/** 30 min: mesma duração padrão de um bloco no Time blocking. */
export const ROUTINE_DEFAULT_DURATION_MIN = 30;

/**
 * Troca o início preservando a duração atual (mínimo de 15 min). Limpar o
 * início remove o horário da rotina (volta para "Sem horário").
 */
export function resolveRoutineStartChange(
  routine: Routine,
  value: string,
): { startTime?: string; endTime?: string } {
  const current = routineSchedule(routine);
  const startMin = parseTimeToMinutes(value);
  if (startMin === null || startMin >= 24 * 60) {
    return { startTime: undefined, endTime: undefined };
  }

  const duration =
    current && current.endMin > current.startMin
      ? current.endMin - current.startMin
      : ROUTINE_DEFAULT_DURATION_MIN;
  const endMin = Math.min(24 * 60, startMin + duration);

  return {
    startTime: formatMinutesToTime(startMin),
    endTime: formatMinutesToTime(endMin),
  };
}

/** Troca o término mantendo o início (término ausente usa 30 min). */
export function resolveRoutineEndChange(
  routine: Routine,
  value: string,
): { startTime?: string; endTime?: string } {
  const current = routineSchedule(routine);
  if (!current) return {};

  const endMin = parseTimeToMinutes(value);
  if (endMin === null || endMin <= current.startMin) {
    return {
      startTime: current.startTime,
      endTime: formatMinutesToTime(
        Math.min(24 * 60, current.startMin + ROUTINE_DEFAULT_DURATION_MIN),
      ),
    };
  }

  return {
    startTime: current.startTime,
    endTime: formatMinutesToTime(endMin),
  };
}


function startOfRoutine(routine: Routine): Date {
  return routine.startDate
    ? new Date(`${routine.startDate}T12:00:00`)
    : new Date("2026-01-01");
}

/**
 * Uma rotina só existe da data de criação em diante. Sem `startDate` (registros
 * legados) não há limite inferior conhecido, então nada é bloqueado.
 */
export function isRoutineActiveOn(routine: Routine, dateStr: string): boolean {
  return !routine.startDate || dateStr >= routine.startDate;
}

export function isLastDayOfMonth(date: Date): boolean {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);
  return next.getDate() === 1;
}

function resolveWeekdays(routine: Routine, start: Date): number[] {
  if (routine.days && routine.days.length > 0) return routine.days;
  return [start.getDay()];
}

/**
 * Avalia a recorrência de rotinas não-lunares (daily/weekly/biweekly/monthly).
 * A recorrência lunar depende de dados externos e é avaliada no provider.
 */
export function matchesRoutine(routine: Routine, checkDate: Date): boolean {
  if (!isRoutineActiveOn(routine, formatDateForURL(checkDate))) return false;

  if (routine.type === "daily") {
    return routine.days?.includes(checkDate.getDay()) ?? false;
  }

  const start = startOfRoutine(routine);
  const checkTime = new Date(checkDate.toDateString()).getTime();
  const startTime = new Date(start.toDateString()).getTime();
  if (checkTime < startTime) return false;

  const diffDays = Math.floor((checkTime - startTime) / MS_PER_DAY);
  const weekIndex = Math.floor(diffDays / 7);

  if (routine.type === "weekly") {
    const interval =
      routine.weekInterval && routine.weekInterval > 0 ? routine.weekInterval : 1;
    return (
      weekIndex % interval === 0 &&
      resolveWeekdays(routine, start).includes(checkDate.getDay())
    );
  }

  if (routine.type === "biweekly") {
    return (
      weekIndex % 2 === 0 &&
      resolveWeekdays(routine, start).includes(checkDate.getDay())
    );
  }

  if (routine.type === "monthly") {
    if (routine.lastDayOfMonth && isLastDayOfMonth(checkDate)) return true;
    const monthDays =
      routine.monthDays && routine.monthDays.length > 0
        ? routine.monthDays
        : routine.monthlyDay
          ? [routine.monthlyDay]
          : [];
    return monthDays.includes(checkDate.getDate());
  }

  return false;
}

const MOON_EMOJI_TO_PHASE: Record<string, MoonPhase> = {
  "🌑": "new",
  "🌒": "waxing-crescent",
  "🌓": "first-quarter",
  "🌔": "waxing-gibbous",
  "🌕": "full",
  "🌖": "waning-gibbous",
  "🌗": "last-quarter",
  "🌘": "waning-crescent",
};

export function matchesLunarRoutine(
  routine: Routine,
  checkDate: Date,
  lunarData: Record<string, { emoji?: string }>,
): boolean {
  const dateStr = formatDateForURL(checkDate);
  if (!isRoutineActiveOn(routine, dateStr)) return false;
  const emoji = lunarData[dateStr]?.emoji;
  if (!emoji) return false;
  return MOON_EMOJI_TO_PHASE[emoji] === routine.moonPhase;
}
