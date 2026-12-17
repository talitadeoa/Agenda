import { createPersistenceAdapter } from "@api/persistence";
import type { DbInsert, DbRow, Json } from "@api/database.types";
import type { Routine } from "@shared/types";
import { STORAGE_KEYS } from "@shared/utils/localStorageSync";
import { formatDateForURL } from "@shared/utils/dateUtils";
import { sanitizeRoutine } from "@shared/utils/validation";
import { normalizeTimeValue } from "@shared/utils/timeBlocking";

export type DbRoutineRow = DbRow<"routines">;
export type DbRoutineInsert = DbInsert<"routines">;

/**
 * Data de criação da rotina no fuso local. `toISOString()` usa UTC e, à noite
 * no Brasil, já aponta para o dia seguinte — o que deslocaria toda a janela de
 * ocorrências e estatísticas da rotina.
 */
export function resolveRoutineStartDate(now: Date = new Date()): string {
  return formatDateForURL(now);
}

/**
 * Converte o `frequency_config` (JSON persistido) para os campos de `Routine`.
 * A recorrência lunar é gravada como `moon_phase` (snake, formato legado do
 * banco), então precisa ser mapeada de volta para `moonPhase` no domínio.
 */
export function routineFieldsFromFrequencyConfig(
  config: unknown,
): Partial<Routine> {
  if (!config || typeof config !== "object" || Array.isArray(config)) {
    return {};
  }
  const raw = config as Record<string, unknown>;
  const fields: Partial<Routine> = {};

  if (Array.isArray(raw.days)) {
    fields.days = raw.days.filter((day): day is number => typeof day === "number");
  }
  if (typeof raw.weekInterval === "number") fields.weekInterval = raw.weekInterval;
  if (typeof raw.monthlyDay === "number") fields.monthlyDay = raw.monthlyDay;
  if (Array.isArray(raw.monthDays)) {
    fields.monthDays = raw.monthDays.filter((day): day is number => typeof day === "number");
  }
  if (typeof raw.lastDayOfMonth === "boolean") {
    fields.lastDayOfMonth = raw.lastDayOfMonth;
  }

  const phase = raw.moonPhase ?? raw.moon_phase;
  if (typeof phase === "string") fields.moonPhase = phase as Routine["moonPhase"];

  // Horário do bloco da rotina: guardado no próprio frequency_config, então não
  // exige coluna nova na tabela `routines` (a migração fica opcional).
  const startTime = normalizeTimeValue(
    typeof raw.startTime === "string"
      ? raw.startTime
      : typeof raw.start_time === "string"
        ? raw.start_time
        : undefined,
  );
  const endTime = normalizeTimeValue(
    typeof raw.endTime === "string"
      ? raw.endTime
      : typeof raw.end_time === "string"
        ? raw.end_time
        : undefined,
  );
  if (startTime) {
    fields.startTime = startTime;
    if (endTime && endTime !== startTime) fields.endTime = endTime;
  }

  const weekdayTimes = normalizeRoutineWeekdayTimes(raw.weekdayTimes ?? raw.weekday_times);
  if (weekdayTimes) fields.weekdayTimes = weekdayTimes;

  // Projeto da rotina: também vive no frequency_config para não exigir coluna
  // nova. Rotina sem projeto continua igual.
  const projectId = raw.projectId ?? raw.project_id;
  if (typeof projectId === "string" && projectId.trim()) {
    fields.projectId = projectId.trim();
  }

  // Pausa também vive no frequency_config para não exigir migração da tabela.
  if (raw.paused === true) fields.paused = true;

  return fields;
}

/** Normaliza o mapa de horários por dia vindo do banco/JSON. */
function normalizeRoutineWeekdayTimes(
  raw: unknown,
): Routine["weekdayTimes"] {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined;

  const entries: Array<[number, { startTime: string; endTime?: string }]> = [];
  for (const [rawDay, rawTime] of Object.entries(raw as Record<string, unknown>)) {
    const day = Number(rawDay);
    if (!Number.isInteger(day) || day < 0 || day > 6) continue;
    if (!rawTime || typeof rawTime !== "object" || Array.isArray(rawTime)) continue;

    const time = rawTime as Record<string, unknown>;
    const startTime = normalizeTimeValue(
      typeof time.startTime === "string" ? time.startTime : undefined,
    );
    if (!startTime) continue;
    const endTime = normalizeTimeValue(
      typeof time.endTime === "string" ? time.endTime : undefined,
    );

    entries.push([day, { startTime, ...(endTime ? { endTime } : {}) }]);
  }

  if (entries.length === 0) return undefined;
  return Object.fromEntries(entries.sort(([a], [b]) => a - b));
}

export const routinesPersistence = createPersistenceAdapter<Routine, DbRoutineRow>(
  "routines",
  STORAGE_KEYS.ROUTINES,
  {
    sanitizeLocal: sanitizeRoutine,
  },
);

export function mapDbRoutineRow(row: Partial<DbRoutineRow>): Routine {
  const mapped = sanitizeRoutine({
    id: row.id,
    text: row.text,
    type:
      row.type === "daily" ||
      row.type === "weekly" ||
      row.type === "biweekly" ||
      row.type === "monthly" ||
      row.type === "lunar"
        ? row.type
        : "daily",
    startDate: row.start_date ?? undefined,
    subtasks: Array.isArray(row.subtasks)
      ? (row.subtasks as unknown as Routine["subtasks"])
      : undefined,
    order: typeof row.order === "number" ? row.order : undefined,
    ...routineFieldsFromFrequencyConfig(row.frequency_config),
  });

  if (mapped.type === "monthly" && !mapped.monthDays && mapped.monthlyDay) {
    return { ...mapped, monthDays: [mapped.monthlyDay] };
  }
  return mapped;
}

export function toRoutineFrequencyConfig(
  routine: Routine,
): Record<string, Json> {
  const safe = sanitizeRoutine(routine);

  if (safe.type === "daily") {
    return { days: safe.days ?? [1, 2, 3, 4, 5], ...routineTimeConfig(safe) };
  }
  if (safe.type === "weekly") {
    return {
      days: safe.days ?? [],
      weekInterval: safe.weekInterval ?? 1,
      ...routineTimeConfig(safe),
    };
  }
  if (safe.type === "biweekly") {
    return { days: safe.days ?? [], weekInterval: 2, ...routineTimeConfig(safe) };
  }
  if (safe.type === "monthly") {
    const monthDays =
      safe.monthDays ?? (safe.monthlyDay ? [safe.monthlyDay] : []);
    return {
      monthDays,
      lastDayOfMonth: !!safe.lastDayOfMonth,
      ...routineTimeConfig(safe),
    };
  }
  if (safe.type === "lunar") {
    return { moon_phase: safe.moonPhase ?? "full", ...routineTimeConfig(safe) };
  }
  return {};
}

/** Horário do bloco dentro do `frequency_config` (vazio quando não há). */
function routineTimeConfig(routine: Routine): Record<string, Json> {
  const weekdayTimes = routine.weekdayTimes ?? {};
  const weekdayConfig = Object.fromEntries(
    Object.entries(weekdayTimes)
      .filter(([, time]) => Boolean(time?.startTime))
      .map(([day, time]) => [
        day,
        {
          startTime: time.startTime,
          ...(time.endTime ? { endTime: time.endTime } : {}),
        },
      ]),
  );

  return {
    ...(routine.startTime ? { startTime: routine.startTime } : {}),
    ...(routine.startTime && routine.endTime ? { endTime: routine.endTime } : {}),
    ...(Object.keys(weekdayConfig).length > 0 ? { weekdayTimes: weekdayConfig } : {}),
    ...(routine.projectId ? { projectId: routine.projectId } : {}),
    ...(routine.paused ? { paused: true } : {}),
  };
}

export function toDbRoutineRow(
  routine: Routine,
  userId: string,
  fallbackStartDate: string = resolveRoutineStartDate(),
): DbRoutineInsert {
  const safe = sanitizeRoutine(routine);
  return {
    id: safe.id,
    user_id: userId,
    text: safe.text,
    type: safe.type,
    start_date: safe.startDate ?? fallbackStartDate,
    frequency_config: toRoutineFrequencyConfig(safe),
    subtasks: (safe.subtasks ?? []) as unknown as Json,
    order: safe.order ?? 0,
  };
}

export function loadLocalRoutines(): Routine[] {
  return routinesPersistence.local.load();
}

export function saveLocalRoutines(routines: Routine[]): void {
  routinesPersistence.local.save(routines);
}

export async function fetchRoutinesByUser(userId: string) {
  const { data, error } = await routinesPersistence.remote.fetchByUser(userId, {
    orderBy: { column: "created_at", ascending: true },
  });

  return {
    data: data ? data.map((row) => mapDbRoutineRow(row)) : null,
    error,
  };
}

export async function insertRoutine(row: {
  user_id: string;
  text: string;
  type: Routine["type"];
  start_date: string;
  frequency_config: Record<string, unknown>;
  subtasks?: Routine["subtasks"];
  order?: number;
}) {
  const parsedRoutine = sanitizeRoutine({
    text: row.text,
    type: row.type,
    startDate: row.start_date,
    subtasks: row.subtasks,
    ...routineFieldsFromFrequencyConfig(row.frequency_config),
  });

  const baseRow = {
    user_id: row.user_id,
    text: parsedRoutine.text,
    type: parsedRoutine.type,
    start_date: parsedRoutine.startDate ?? row.start_date,
    frequency_config: toRoutineFrequencyConfig(parsedRoutine),
    subtasks: (parsedRoutine.subtasks ?? []) as unknown as Json,
  };

  let { data, error } = await routinesPersistence.remote.insertOne(
    { ...baseRow, order: row.order ?? 0 },
    { select: "single" },
  );

  // Graceful fallback while the routines "order" migration has not been applied.
  if (error && /\border\b/i.test(error.message)) {
    const retry = await routinesPersistence.remote.insertOne(baseRow, { select: "single" });
    data = retry.data;
    error = retry.error;
  }

  return {
    data: data ? mapDbRoutineRow(data) : null,
    error,
  };
}

export async function updateRoutineById(
  userId: string,
  routineId: string,
  updates: {
    text: string;
    type: Routine["type"];
    start_date: string | null;
    frequency_config: Record<string, unknown>;
    subtasks?: Routine["subtasks"];
  },
) {
  const parsedRoutine = sanitizeRoutine({
    text: updates.text,
    type: updates.type,
    startDate: updates.start_date ?? undefined,
    subtasks: updates.subtasks,
    ...routineFieldsFromFrequencyConfig(updates.frequency_config),
  });

  return routinesPersistence.remote.updateById(userId, routineId, {
    text: parsedRoutine.text,
    type: parsedRoutine.type,
    start_date: parsedRoutine.startDate ?? updates.start_date,
    frequency_config: toRoutineFrequencyConfig(parsedRoutine),
    subtasks: (parsedRoutine.subtasks ?? []) as unknown as Json,
  });
}

export async function deleteRoutineById(userId: string, routineId: string) {
  return routinesPersistence.remote.deleteById(userId, routineId);
}

export async function updateRoutineOrders(
  userId: string,
  orders: { id: string; order: number }[],
) {
  return routinesPersistence.remote.upsertMany(
    orders.map(({ id, order }) => ({ id, user_id: userId, order })),
  );
}
