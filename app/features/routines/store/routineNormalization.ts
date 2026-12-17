import type { Routine } from "@shared/types";
import { sanitizeRoutine } from "@shared/utils/validation";

const DEFAULT_DAYS = [1, 2, 3, 4, 5];

export function normalizeRoutineForType(input: Routine): Routine {
  const base = {
    id: input.id,
    text: input.text,
    type: input.type,
    startDate: input.startDate,
    subtasks: input.subtasks,
    order: input.order,
    startTime: input.startTime,
    endTime: input.endTime,
    weekdayTimes: input.weekdayTimes,
    projectId: input.projectId,
    paused: input.paused,
  };

  if (input.type === "daily") {
    const days = input.days?.length ? input.days : DEFAULT_DAYS;
    return sanitizeRoutine({ ...base, days });
  }

  if (input.type === "weekly") {
    const days = input.days?.length ? input.days : DEFAULT_DAYS;
    const weekInterval = Number.isFinite(input.weekInterval)
      ? input.weekInterval
      : 1;
    return sanitizeRoutine({ ...base, days, weekInterval });
  }

  if (input.type === "biweekly") {
    const days = input.days?.length ? input.days : DEFAULT_DAYS;
    return sanitizeRoutine({ ...base, days, weekInterval: 2 });
  }

  if (input.type === "monthly") {
    const monthDays = input.monthDays?.length
      ? input.monthDays
      : input.monthlyDay
        ? [input.monthlyDay]
        : [];
    return sanitizeRoutine({
      ...base,
      monthDays,
      lastDayOfMonth: !!input.lastDayOfMonth,
    });
  }

  if (input.type === "lunar") {
    return sanitizeRoutine({ ...base, moonPhase: input.moonPhase || "full" });
  }

  return sanitizeRoutine(base);
}

export function buildFrequencyConfig(routine: Routine): Record<string, unknown> {
  const time = {
    ...(routine.startTime ? { startTime: routine.startTime } : {}),
    ...(routine.startTime && routine.endTime ? { endTime: routine.endTime } : {}),
    ...(routine.weekdayTimes ? { weekdayTimes: routine.weekdayTimes } : {}),
    ...(routine.projectId ? { projectId: routine.projectId } : {}),
    ...(routine.paused ? { paused: true } : {}),
  };

  if (routine.type === "daily") {
    return { days: routine.days ?? DEFAULT_DAYS, ...time };
  }
  if (routine.type === "weekly") {
    return {
      days: routine.days ?? [],
      weekInterval: routine.weekInterval ?? 1,
      ...time,
    };
  }
  if (routine.type === "biweekly") {
    return { days: routine.days ?? [], weekInterval: 2, ...time };
  }
  if (routine.type === "monthly") {
    return {
      monthDays: routine.monthDays ?? [],
      lastDayOfMonth: !!routine.lastDayOfMonth,
      ...time,
    };
  }
  if (routine.type === "lunar") {
    return { moon_phase: routine.moonPhase ?? "full", ...time };
  }
  return {};
}
