import test from "node:test";
import assert from "node:assert/strict";

import {
  applyRoutineScheduleChange,
  hasRoutineWeekdayTimes,
  resolveRoutineScheduleTarget,
  routineSchedule,
  routineScheduleOnDate,
} from "../app/features/routines/domain/routineSchedule.ts";
import { sanitizeRoutine } from "../app/shared/utils/validation.ts";
import {
  mapDbRoutineRow,
  toDbRoutineRow,
  toRoutineFrequencyConfig,
} from "../app/api/routines.ts";
import {
  buildFrequencyConfig,
  normalizeRoutineForType,
} from "../app/features/routines/store/routineNormalization.ts";
import {
  buildRoutineNotes,
  syncRoutineTemplateNotes,
} from "../app/features/notes/domain/routineGeneration.ts";
import {
  applyRoutineScheduleToOccurrences,
  buildRoutineTimeBlockPreviews,
} from "../app/features/routines/domain/routineTimeBlocks.ts";
import {
  describeRoutine,
  describeRoutineTimeChip,
} from "../app/features/routines/domain/routineDescription.ts";
import {
  CSV_COLUMNS,
  buildDatabaseExportCsv,
  parseDatabaseImportCsv,
} from "../app/features/settings/services/databaseTransfer.ts";
import { buildNotificationPlan } from "../app/features/notifications/domain/buildNotificationPlan.ts";

// 2026-11-30 é segunda-feira (1); 2026-12-02 é quarta (3).
const MONDAY = "2026-11-30";
const WEDNESDAY = "2026-12-02";
const ROUTINE_ID = "d0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11";
const USER_ID = "e0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11";

const gymRoutine = (overrides = {}) => ({
  id: ROUTINE_ID,
  text: "Academia",
  type: "weekly",
  days: [1, 3],
  weekInterval: 1,
  startTime: "07:00",
  endTime: "08:00",
  ...overrides,
});

test("sanitizeRoutine normaliza horários por dia e descarta lixo", () => {
  const routine = sanitizeRoutine({
    type: "weekly",
    text: "Academia",
    days: [1, 3],
    startTime: "07:00",
    weekdayTimes: {
      1: { startTime: "6:00", endTime: "7:15" },
      3: { startTime: "19:00" },
      5: { startTime: "20:00", endTime: "19:00" }, // fim antes do início
      9: { startTime: "10:00" }, // dia inválido
    },
  });

  assert.deepEqual(routine.weekdayTimes, {
    1: { startTime: "06:00", endTime: "07:15" },
    3: { startTime: "19:00" },
    // Término antes do início cai fora; o início (com duração padrão) fica.
    5: { startTime: "20:00" },
  });

  // Sem nenhum dia válido, o mapa não existe (rotina segue com horário único).
  const withoutOverrides = sanitizeRoutine({
    type: "weekly",
    text: "Academia",
    weekdayTimes: { 9: { startTime: "10:00" } },
  });
  assert.equal(withoutOverrides.weekdayTimes, undefined);
});

test("routineScheduleOnDate usa o horário do dia e cai no padrão", () => {
  const routine = gymRoutine({
    weekdayTimes: { 3: { startTime: "19:00", endTime: "20:30" } },
  });

  assert.deepEqual(routineScheduleOnDate(routine, MONDAY), {
    startTime: "07:00",
    endTime: "08:00",
    startMin: 420,
    endMin: 480,
  });

  const wednesday = routineScheduleOnDate(routine, WEDNESDAY);
  assert.equal(wednesday?.startTime, "19:00");
  assert.equal(wednesday?.endTime, "20:30");

  // Sem horário base e sem override do dia: rotina sem horário.
  assert.equal(
    routineScheduleOnDate({ id: "r", text: "x", type: "weekly", days: [1] }, MONDAY),
    null,
  );
  // Só o override do dia cria bloco naquele dia.
  const onlyWednesday = {
    id: "r",
    text: "x",
    type: "weekly",
    days: [1, 3],
    weekdayTimes: { 3: { startTime: "19:00" } },
  };
  assert.equal(routineScheduleOnDate(onlyWednesday, MONDAY), null);
  assert.equal(routineScheduleOnDate(onlyWednesday, WEDNESDAY)?.endTime, "19:30");
  assert.equal(routineSchedule(onlyWednesday), null);
});

test("editar horário na grade respeita o dia da rotina", () => {
  const routine = gymRoutine({
    weekdayTimes: { 3: { startTime: "19:00", endTime: "20:00" } },
  });

  assert.equal(hasRoutineWeekdayTimes(routine), true);
  assert.equal(hasRoutineWeekdayTimes(gymRoutine()), false);

  // Rotina com horários por dia: o ajuste vale para o dia do bloco.
  assert.equal(resolveRoutineScheduleTarget(routine, 1), 1);
  // Rotina com horário único continua com um horário só.
  assert.equal(resolveRoutineScheduleTarget(gymRoutine(), 1), null);
  assert.equal(resolveRoutineScheduleTarget(routine, undefined), null);

  assert.deepEqual(
    applyRoutineScheduleChange(routine, 1, { startTime: "06:00", endTime: "07:00" }),
    { weekdayTimes: { 1: { startTime: "06:00", endTime: "07:00" }, 3: { startTime: "19:00", endTime: "20:00" } } },
  );

  // Limpar o horário do dia devolve o dia ao horário padrão. Sem nenhum dia
  // com horário próprio, o mapa desaparece.
  assert.deepEqual(applyRoutineScheduleChange(routine, 3, {}), {
    weekdayTimes: undefined,
  });
});

test("editar o horário padrão não mexe nos horários por dia", () => {
  const routine = gymRoutine({
    weekdayTimes: { 3: { startTime: "19:00", endTime: "20:00" } },
  });

  assert.deepEqual(
    applyRoutineScheduleChange(routine, null, { startTime: "09:00", endTime: "10:00" }),
    { startTime: "09:00", endTime: "10:00" },
  );
  assert.deepEqual(applyRoutineScheduleChange(routine, null, {}), {
    startTime: undefined,
    endTime: undefined,
  });
});

test("horários por dia viajam no frequency_config", () => {
  const routine = gymRoutine({
    weekdayTimes: { 1: { startTime: "06:00", endTime: "07:00" }, 3: { startTime: "19:00" } },
  });

  const config = toRoutineFrequencyConfig(routine);
  assert.deepEqual(config.weekdayTimes, {
    1: { startTime: "06:00", endTime: "07:00" },
    3: { startTime: "19:00" },
  });

  const db = toDbRoutineRow(routine, USER_ID);
  const back = mapDbRoutineRow({
    id: ROUTINE_ID,
    text: "Academia",
    type: "weekly",
    frequency_config: db.frequency_config,
  });
  assert.deepEqual(back.weekdayTimes, {
    1: { startTime: "06:00", endTime: "07:00" },
    3: { startTime: "19:00" },
  });

  // Store local usa a mesma forma de configuração.
  assert.deepEqual(buildFrequencyConfig(routine).weekdayTimes, config.weekdayTimes);
  assert.deepEqual(
    normalizeRoutineForType(routine).weekdayTimes,
    config.weekdayTimes,
  );

  // Registros antigos seguem sem horário por dia.
  const legacy = mapDbRoutineRow({
    id: ROUTINE_ID,
    text: "Academia",
    type: "weekly",
    frequency_config: { days: [1], startTime: "07:00" },
  });
  assert.equal(legacy.weekdayTimes, undefined);
});

test("ocorrência do dia nasce no horário daquele dia da semana", () => {
  const routine = gymRoutine({
    weekdayTimes: { 3: { startTime: "19:00", endTime: "20:00" } },
  });

  const monday = buildRoutineNotes(routine, MONDAY);
  assert.equal(monday[0].startTime, "07:00");
  assert.equal(monday[0].endTime, "08:00");

  const wednesday = buildRoutineNotes(routine, WEDNESDAY);
  assert.equal(wednesday[0].startTime, "19:00");
  assert.equal(wednesday[0].endTime, "20:00");

  // Reconciliar o dia com o template daquele dia não muda o horário.
  const synced = syncRoutineTemplateNotes(wednesday, wednesday);
  assert.equal(synced.changed, false);
});

test("grade da semana mostra cada dia no seu horário", () => {
  const routine = gymRoutine({
    weekdayTimes: { 3: { startTime: "19:00", endTime: "20:00" } },
  });

  const previews = buildRoutineTimeBlockPreviews({
    routines: [routine],
    dates: [MONDAY, WEDNESDAY],
    isVisible: () => true,
  });

  assert.equal(previews[MONDAY][0].startTime, "07:00");
  assert.equal(previews[WEDNESDAY][0].startTime, "19:00");

  // Ocorrências materializadas seguem o horário do dia, não o padrão.
  const applied = applyRoutineScheduleToOccurrences(
    {
      [MONDAY]: [
        {
          id: "n1",
          text: "Academia",
          isCheckbox: true,
          completed: false,
          routineId: ROUTINE_ID,
          startTime: "08:00",
          endTime: "09:00",
        },
      ],
      [WEDNESDAY]: [
        {
          id: "n2",
          text: "Academia",
          isCheckbox: true,
          completed: false,
          routineId: ROUTINE_ID,
          startTime: "08:00",
          endTime: "09:00",
        },
      ],
    },
    [routine],
  );
  assert.equal(applied[MONDAY][0].startTime, "07:00");
  assert.equal(applied[WEDNESDAY][0].startTime, "19:00");
});

test("chip de horário avisa quando a rotina tem horários por dia", () => {
  assert.equal(describeRoutineTimeChip(gymRoutine()), "07:00–08:00");
  assert.equal(
    describeRoutineTimeChip(gymRoutine({ weekdayTimes: { 3: { startTime: "19:00" } } })),
    "horário por dia",
  );
  assert.equal(describeRoutineTimeChip({ id: "r", text: "x", type: "weekly" }), "");

  // O resumo do editor avisa o modo, sem repetir sete horários.
  assert.equal(
    describeRoutine(gymRoutine({ weekdayTimes: { 3: { startTime: "19:00" } } })),
    "toda semana · seg, qua · horário por dia",
  );
  assert.equal(describeRoutine(gymRoutine()), "toda semana · seg, qua");
});

test("CSV export/import preserva os horários por dia", () => {
  const routine = gymRoutine({
    weekdayTimes: { 3: { startTime: "19:00", endTime: "20:00" } },
  });
  assert.ok(CSV_COLUMNS.includes("routineWeekdayTimes"));

  const csv = buildDatabaseExportCsv({ routines: [routine], backlog: [], notesByDate: {} });
  const parsed = parseDatabaseImportCsv(csv);
  assert.deepEqual(parsed.routines[0].weekdayTimes, {
    3: { startTime: "19:00", endTime: "20:00" },
  });

  // Backups antigos (sem a coluna) continuam válidos.
  const legacyCsv = [
    CSV_COLUMNS.filter((column) => column !== "routineWeekdayTimes").join(","),
    "routine,r1,Academia,,,weekly,[1],1,,,,,,",
  ].join("\n");
  assert.equal(parseDatabaseImportCsv(legacyCsv).routines[0].weekdayTimes, undefined);
});

test("applyRoutineScheduleChange sempre devolve um par válido", () => {
  const routine = gymRoutine();

  // Término antes do início não passa: a duração padrão de 30 min assume.
  assert.deepEqual(
    applyRoutineScheduleChange(routine, 1, { startTime: "09:00", endTime: "08:00" }),
    {
      weekdayTimes: { 1: { startTime: "09:00" } },
    },
  );
});

test("notificação da rotina usa o horário do dia quando existe", () => {
  const routine = gymRoutine({
    weekdayTimes: { 3: { startTime: "19:00", endTime: "20:00" } },
  });

  const plan = buildNotificationPlan({
    from: new Date(2026, 10, 30), // segunda 2026-11-30
    settings: {
      enabled: true,
      windowDays: 3,
      dailyTasksTime: "20:00",
      routineTime: "08:00",
      lunarTime: "20:00",
      lunarEnabled: false,
    },
    routines: [routine],
    taskCountByDate: {},
    lunarDatesByPhase: {},
  });

  const byDate = Object.fromEntries(
    plan.filter((item) => item.kind === "routine").map((item) => [item.dateStr, item.time]),
  );
  assert.deepEqual(byDate, {
    "2026-11-30": "07:00", // segunda: horário padrão da rotina
    "2026-12-02": "19:00", // quarta: horário do dia
  });
});
