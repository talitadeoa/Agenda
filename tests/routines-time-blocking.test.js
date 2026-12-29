import test from "node:test";
import assert from "node:assert/strict";

import { read } from "./helpers/source.js";
import {
  applyRoutineScheduleChange,
  hasRoutineWeekdayTimes,
  normalizeRoutineSchedule,
  resolveRoutineEndChange,
  resolveRoutineScheduleTarget,
  resolveRoutineStartChange,
  routineSchedule,
  routineScheduleOnDate,
} from "../app/features/routines/domain/routineSchedule.ts";
import {
  applyRoutineScheduleToOccurrences,
  buildRoutineTimeBlockPreviews,
  mergeRoutineTimeBlockPreviews,
} from "../app/features/routines/domain/routineTimeBlocks.ts";
import {
  buildRoutineNotes,
  syncRoutineTemplateNotes,
} from "../app/features/notes/domain/routineGeneration.ts";
import { sanitizeRoutine } from "../app/shared/utils/validation.ts";
import {
  buildFrequencyConfig,
  normalizeRoutineForType,
} from "../app/features/routines/store/routineNormalization.ts";
import {
  mapDbRoutineRow,
  toDbRoutineRow,
  toRoutineFrequencyConfig,
} from "../app/api/routines.ts";
import {
  buildRoutinePreviewId,
  buildWeekTimeBlocks,
  isRoutinePreviewId,
  routineIdFromPreviewId,
  selectUnscheduledNotes,
} from "../app/shared/utils/timeBlocking.ts";
import {
  describeRoutine,
  describeRoutineTimeChip,
} from "../app/features/routines/domain/routineDescription.ts";
import { buildNotificationPlan } from "../app/features/notifications/domain/buildNotificationPlan.ts";
import { testGroup } from "./helpers/test.js";

const ROUTINE_ID = "d0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11";
const USER_ID = "e0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11";

const OTHER_ID = "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11";

testGroup("routines-time-blocking: sanitizeRoutine quantiza e exige início para guardar o horário (+2)", [
  ["sanitizeRoutine quantiza e exige início para guardar o horário", () => {
  const withTime = sanitizeRoutine({
    type: "weekly",
    text: "Alongar",
    startTime: "7:05:00",
    endTime: "08:00",
  });
  assert.equal(withTime.startTime, "07:05");
  assert.equal(withTime.endTime, "08:00");

  // Fim sem início é descartado (mesma regra de NoteBlock).
  const withoutStart = sanitizeRoutine({ type: "weekly", text: "x", endTime: "08:00" });
  assert.equal(withoutStart.startTime, undefined);
  assert.equal(withoutStart.endTime, undefined);

  const withoutTime = sanitizeRoutine({ type: "weekly", text: "x" });
  assert.equal(withoutTime.startTime, undefined);
  assert.equal(withoutTime.endTime, undefined);
}],
  ["routineSchedule completa a duração e ignora horário inválido", () => {
  const filled = routineSchedule({ id: "1", text: "x", type: "weekly", startTime: "09:00" });
  assert.equal(filled.startTime, "09:00");
  assert.equal(filled.endTime, "09:30");

  const explicit = routineSchedule({
    id: "1",
    text: "x",
    type: "weekly",
    startTime: "09:00",
    endTime: "11:15",
  });
  assert.equal(explicit.durationMin ?? explicit.endMin - explicit.startMin, 135);

  assert.equal(routineSchedule({ id: "1", text: "x", type: "weekly" }), null);
  assert.equal(routineSchedule({ id: "1", text: "x", type: "weekly", startTime: "24:00" }), null);
}],
  ["editar o horário pelo menu preserva a duração e permite remover", () => {
  const routine = { id: "1", text: "x", type: "weekly", startTime: "09:00", endTime: "10:00" };

  const moved = resolveRoutineStartChange(routine, "14:00");
  assert.deepEqual(moved, { startTime: "14:00", endTime: "15:00" });

  const resized = resolveRoutineEndChange(routine, "11:30");
  assert.deepEqual(resized, { startTime: "09:00", endTime: "11:30" });

  // Limpar o início tira o horário (volta para "Sem horário").
  assert.deepEqual(resolveRoutineStartChange(routine, ""), {
    startTime: undefined,
    endTime: undefined,
  });

  assert.deepEqual(normalizeRoutineSchedule("9:00", "9:00"), { startTime: "09:00" });
  assert.deepEqual(normalizeRoutineSchedule("", "10:00"), {});
}],
]);

testGroup("routines-time-blocking: buildRoutineNotes agenda a ocorrência quando a rotina tem horário (+2)", [
  ["buildRoutineNotes agenda a ocorrência quando a rotina tem horário", () => {
  const scheduledNotes = buildRoutineNotes(
    {
      id: ROUTINE_ID,
      text: "Academia",
      type: "daily",
      days: [1],
      startTime: "06:00",
      endTime: "07:00",
      subtasks: [{ id: "sub", text: "Aquecer" }],
    },
    "2026-11-30",
  );
  assert.equal(scheduledNotes[0].startTime, "06:00");
  assert.equal(scheduledNotes[0].endTime, "07:00");
  // Subtarefas não são blocos: não herdam horário.
  assert.equal(scheduledNotes[1].startTime, undefined);

  const unscheduledNotes = buildRoutineNotes(
    { id: ROUTINE_ID, text: "Alongar", type: "daily", days: [1] },
    "2026-11-30",
  );
  assert.equal(unscheduledNotes[0].startTime, undefined);
}],
  ["template com horário move a ocorrência do dia (permanência)", () => {
  const generated = buildRoutineNotes(
    { id: ROUTINE_ID, text: "Academia", type: "daily", days: [1], startTime: "07:00" },
    "2026-11-30",
  );
  const current = [
    {
      id: "note-parent",
      text: "Academia",
      isCheckbox: true,
      completed: false,
      routineId: ROUTINE_ID,
      startTime: "06:00",
      endTime: "06:30",
    },
  ];

  const result = syncRoutineTemplateNotes(generated, current);
  assert.equal(result.changed, true);
  assert.equal(result.notes[0].startTime, "07:00");
  assert.equal(result.notes[0].endTime, "07:30");
}],
  ["rotina sem horário não apaga o horário dado no dia", () => {
  const generated = buildRoutineNotes(
    { id: ROUTINE_ID, text: "Academia", type: "daily", days: [1] },
    "2026-11-30",
  );
  const current = [
    {
      id: "note-parent",
      text: "Academia",
      isCheckbox: true,
      completed: false,
      routineId: ROUTINE_ID,
      startTime: "18:00",
      endTime: "19:00",
    },
  ];

  const result = syncRoutineTemplateNotes(generated, current);
  assert.equal(result.changed, false);
  assert.equal(result.notes[0].startTime, "18:00");
}],
]);

testGroup("routines-time-blocking: horário da rotina viaja no frequency_config (sem coluna nova) (+2)", [
  ["horário da rotina viaja no frequency_config (sem coluna nova)", () => {
  const routine = {
    id: ROUTINE_ID,
    text: "Academia",
    type: "weekly",
    days: [1],
    weekInterval: 1,
    startTime: "06:00",
    endTime: "07:00",
  };

  assert.deepEqual(toRoutineFrequencyConfig(routine), {
    days: [1],
    weekInterval: 1,
    startTime: "06:00",
    endTime: "07:00",
  });

  const db = toDbRoutineRow(routine, USER_ID);
  assert.equal(db.frequency_config.startTime, "06:00");

  const back = mapDbRoutineRow({
    id: ROUTINE_ID,
    text: "Academia",
    type: "weekly",
    frequency_config: db.frequency_config,
  });
  assert.equal(back.startTime, "06:00");
  assert.equal(back.endTime, "07:00");

  // Backups/registros antigos seguem sem horário.
  const legacy = mapDbRoutineRow({
    id: ROUTINE_ID,
    text: "Academia",
    type: "weekly",
    frequency_config: { days: [1] },
  });
  assert.equal(legacy.startTime, undefined);
}],
  ["normalizeRoutineForType preserva o horário ao trocar a recorrência", () => {
  const normalized = normalizeRoutineForType({
    id: ROUTINE_ID,
    text: "Academia",
    type: "monthly",
    monthDays: [5],
    startTime: "06:00",
    endTime: "07:00",
  });
  assert.equal(normalized.startTime, "06:00");
  assert.equal(normalized.endTime, "07:00");
}],
  ["ids de prévia de rotina são reconhecíveis e estáveis", () => {
  const id = buildRoutinePreviewId(ROUTINE_ID);
  assert.equal(isRoutinePreviewId(id), true);
  assert.equal(routineIdFromPreviewId(id), ROUTINE_ID);
  assert.equal(isRoutinePreviewId(ROUTINE_ID), false);
  assert.equal(routineIdFromPreviewId(ROUTINE_ID), null);
}],
]);

testGroup("routines-time-blocking: prévias de rotina cobrem todos os dias visíveis com ocorrência (+2)", [
  ["prévias de rotina cobrem todos os dias visíveis com ocorrência", () => {
  const previews = buildRoutineTimeBlockPreviews({
    routines: [
      {
        id: ROUTINE_ID,
        text: "Academia",
        type: "weekly",
        days: [1],
        startTime: "06:00",
        endTime: "07:00",
      },
      { id: OTHER_ID, text: "Sem horário", type: "weekly", days: [1] },
    ],
    dates: ["2026-11-23", "2026-11-24", "2026-11-30"],
    isVisible: () => true,
  });

  // Todos os dias da grade recebem o bloco; a prévia só some onde a ocorrência
  // real do dia existe (ver mergeRoutineTimeBlockPreviews).
  assert.equal(previews["2026-11-23"].length, 2);
  assert.equal(previews["2026-11-24"].length, 2);
  assert.equal(previews["2026-11-24"][0].startTime, "06:00");
  assert.equal(previews["2026-11-24"][1].startTime, undefined);
  assert.deepEqual(Object.keys(previews).sort(), [
    "2026-11-23",
    "2026-11-24",
    "2026-11-30",
  ]);
}],
  ["ocorrência do dia usa o horário atual da rotina (mesmo fora do dia corrente)", () => {
  const routines = [
    { id: ROUTINE_ID, text: "Academia", type: "daily", startTime: "07:00", endTime: "08:00" },
    { id: OTHER_ID, text: "Sem horário", type: "daily" },
  ];
  const notesByDate = {
    "2026-11-23": [
      { id: "parent", text: "Academia", isCheckbox: true, completed: false, routineId: ROUTINE_ID },
      { id: "child", text: "Aquecer", isCheckbox: true, completed: false, routineId: ROUTINE_ID, parentId: "parent" },
      { id: "free", text: "Livre", isCheckbox: true, completed: false, startTime: "10:00", endTime: "11:00" },
    ],
  };

  const applied = applyRoutineScheduleToOccurrences(notesByDate, routines);
  assert.equal(applied["2026-11-23"][0].startTime, "07:00");
  assert.equal(applied["2026-11-23"][0].endTime, "08:00");
  // Subtarefa e tarefa comum não herdam o horário.
  assert.equal(applied["2026-11-23"][1].startTime, undefined);
  assert.equal(applied["2026-11-23"][2].startTime, "10:00");

  // Rotina sem horário não apaga o horário dado no dia; sem mudanças, o mapa é
  // o mesmo objeto (evita re-render à toa).
  const untouched = applyRoutineScheduleToOccurrences(
    { "2026-11-23": [notesByDate["2026-11-23"][2]] },
    routines,
  );
  assert.equal(untouched["2026-11-23"][0].startTime, "10:00");
}],
  ["prévia de rotina vira bloco na grade e é descartada pela ocorrência real", () => {
  const previews = {
    "2026-11-24": [
      { id: buildRoutinePreviewId(ROUTINE_ID), text: "Academia", isCheckbox: true, completed: false, routineId: ROUTINE_ID, startTime: "06:00", endTime: "07:00" },
    ],
  };

  const withPreview = buildWeekTimeBlocks(mergeRoutineTimeBlockPreviews({}, previews));
  assert.equal(withPreview["2026-11-24"].length, 1);
  assert.equal(withPreview["2026-11-24"][0].isRoutinePreview, true);

  const withOccurrence = buildWeekTimeBlocks(
    mergeRoutineTimeBlockPreviews(
      {
        "2026-11-24": [
          { id: "note-parent", text: "Academia", isCheckbox: true, completed: false, routineId: ROUTINE_ID, startTime: "06:00", endTime: "07:00" },
        ],
      },
      previews,
    ),
  );
  assert.equal(withOccurrence["2026-11-24"].length, 1);
  assert.equal(withOccurrence["2026-11-24"][0].id, "note-parent");
}],
]);

testGroup("routines-time-blocking: prévia é descartada quando a ocorrência real já existe (+1)", [
  ["prévia é descartada quando a ocorrência real já existe", () => {
  const previews = {
    "2026-11-24": [
      { id: buildRoutinePreviewId(ROUTINE_ID), text: "Academia", startTime: "06:00" },
    ],
  };
  const materialized = mergeRoutineTimeBlockPreviews(
    {
      "2026-11-24": [
        {
          id: "note-parent",
          text: "Academia",
          isCheckbox: true,
          completed: false,
          routineId: ROUTINE_ID,
          startTime: "06:00",
        },
      ],
    },
    previews,
  );
  assert.equal(materialized["2026-11-24"].length, 1);
  assert.equal(materialized["2026-11-24"][0].id, "note-parent");

  const empty = mergeRoutineTimeBlockPreviews({}, previews);
  assert.equal(empty["2026-11-24"].length, 1);
  assert.equal(isRoutinePreviewId(empty["2026-11-24"][0].id), true);
}],
  ["prévia de rotina não entra na régua 'Sem horário'", () => {
  const unscheduled = selectUnscheduledNotes([
    {
      id: buildRoutinePreviewId(ROUTINE_ID),
      text: "Academia",
      isCheckbox: true,
      completed: false,
      routineId: ROUTINE_ID,
    },
    { id: OTHER_ID, text: "Tarefa", isCheckbox: true, completed: false },
  ]);
  assert.deepEqual(unscheduled.map((note) => note.id), [OTHER_ID]);
}],
]);

const MONDAY = "2026-11-30";
const WEDNESDAY = "2026-12-02";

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

testGroup("routines-time-blocking: sanitizeRoutine normaliza horários por dia e descarta lixo (+2)", [
  ["sanitizeRoutine normaliza horários por dia e descarta lixo", () => {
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
}],
  ["routineScheduleOnDate usa o horário do dia e cai no padrão", () => {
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
}],
  ["editar horário na grade respeita o dia da rotina", () => {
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
}],
]);

testGroup("routines-time-blocking: editar o horário padrão não mexe nos horários por dia (+2)", [
  ["editar o horário padrão não mexe nos horários por dia", () => {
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
}],
  ["horários por dia viajam no frequency_config", () => {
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
}],
  ["ocorrência do dia nasce no horário daquele dia da semana", () => {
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
}],
]);

testGroup("routines-time-blocking: grade da semana mostra cada dia no seu horário (+2)", [
  ["grade da semana mostra cada dia no seu horário", () => {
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
}],
  ["chip de horário avisa quando a rotina tem horários por dia", () => {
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
}],
  ["applyRoutineScheduleChange sempre devolve um par válido", () => {
  const routine = gymRoutine();

  // Término antes do início não passa: a duração padrão de 30 min assume.
  assert.deepEqual(
    applyRoutineScheduleChange(routine, 1, { startTime: "09:00", endTime: "08:00" }),
    {
      weekdayTimes: { 1: { startTime: "09:00" } },
    },
  );
}],
]);

testGroup("routines-time-blocking: notificação da rotina usa o horário do dia quando existe (+2)", [
  ["notificação da rotina usa o horário do dia quando existe", () => {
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
}],
  ["editor de rotina oferece horário por dia da semana", () => {
  const editor = read("app/components/RoutineRow/RoutineEditor.tsx");

  assert.equal(
    editor.includes("routine-weekday-times"),
    true,
    "lista de horários por dia ausente no editor",
  );
  assert.equal(editor.includes("applyRoutineScheduleChange"), true);
  assert.equal(
    editor.includes("routineWeekdaySchedule"),
    true,
    "editor precisa ler o horário efetivo do dia",
  );
}],
  ["grade do Time blocking informa o dia do bloco ao agendar a rotina", () => {
  const view = read("app/components/TimeBlockingView/TimeBlockingView.tsx");

  // Arrastar/redimensionar, régua "Sem horário" e diálogo passam o dia.
  const calls = view.match(/onScheduleRoutine\?\.\([^;]*\);/g) ?? [];
  assert.equal(calls.length >= 3, true, "chamadas de onScheduleRoutine não encontradas");
  for (const call of calls) {
    assert.equal(
      /date:\s*(state\.targetDate|dateStr|draft\.date)/.test(call),
      true,
      `chamada sem o dia do bloco: ${call}`,
    );
  }
}],
]);

testGroup("routines-time-blocking: controlador grava o horário no dia quando a rotina tem horários por dia (+1)", [
  ["controlador grava o horário no dia quando a rotina tem horários por dia", () => {
  const controller = read("app/routes/agenda/useAgendaController.ts");

  assert.equal(controller.includes("applyRoutineScheduleChange"), true);
  assert.equal(controller.includes("resolveRoutineScheduleTarget"), true);
  assert.equal(controller.includes("weekdayOfDate"), true);
}],
  ["CSS do horário por dia existe no system de componentes", () => {
  const css = read("app/styles/components.css");

  for (const className of [
    ".routine-weekday-times",
    ".routine-weekday-time-row",
    ".routine-weekday-time-day",
    ".routine-weekday-time-clear",
  ]) {
    assert.equal(css.includes(className), true, `classe ausente: ${className}`);
  }
}],
]);
