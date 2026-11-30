import test from "node:test";
import assert from "node:assert/strict";

import {
  normalizeRoutineSchedule,
  resolveRoutineEndChange,
  resolveRoutineStartChange,
  routineSchedule,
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
import { normalizeRoutineForType } from "../app/features/routines/store/routineNormalization.ts";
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

const ROUTINE_ID = "d0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11";
const OTHER_ID = "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11";
const USER_ID = "e0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11";

test("sanitizeRoutine quantiza e exige início para guardar o horário", () => {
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
});

test("routineSchedule completa a duração e ignora horário inválido", () => {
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
});

test("editar o horário pelo menu preserva a duração e permite remover", () => {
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
});

test("buildRoutineNotes agenda a ocorrência quando a rotina tem horário", () => {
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
});

test("template com horário move a ocorrência do dia (permanência)", () => {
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
});

test("rotina sem horário não apaga o horário dado no dia", () => {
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
});

test("horário da rotina viaja no frequency_config (sem coluna nova)", () => {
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
});

test("normalizeRoutineForType preserva o horário ao trocar a recorrência", () => {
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
});

test("ids de prévia de rotina são reconhecíveis e estáveis", () => {
  const id = buildRoutinePreviewId(ROUTINE_ID);
  assert.equal(isRoutinePreviewId(id), true);
  assert.equal(routineIdFromPreviewId(id), ROUTINE_ID);
  assert.equal(isRoutinePreviewId(ROUTINE_ID), false);
  assert.equal(routineIdFromPreviewId(ROUTINE_ID), null);
});

test("prévias de rotina cobrem todos os dias visíveis com ocorrência", () => {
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
});

test("ocorrência do dia usa o horário atual da rotina (mesmo fora do dia corrente)", () => {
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
});

test("prévia de rotina vira bloco na grade e é descartada pela ocorrência real", () => {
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
});

test("prévia é descartada quando a ocorrência real já existe", () => {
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
});

test("prévia de rotina não entra na régua 'Sem horário'", () => {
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
});

test("CSV de backup leva o horário da rotina (compatível com backups antigos)", async () => {
  const { buildDatabaseExportCsv, parseDatabaseImportCsv } = await import(
    "../app/features/settings/services/databaseTransfer.ts"
  );

  const csv = buildDatabaseExportCsv({
    routines: [
      {
        id: ROUTINE_ID,
        text: "Academia",
        type: "weekly",
        days: [1],
        startTime: "06:00",
        endTime: "07:00",
      },
      { id: OTHER_ID, text: "Sem horário", type: "weekly", days: [2] },
    ],
    backlog: [],
    notesByDate: {},
  });

  const parsed = parseDatabaseImportCsv(csv);
  const scheduled = parsed.routines.find((routine) => routine.id === ROUTINE_ID);
  const unscheduled = parsed.routines.find((routine) => routine.id === OTHER_ID);

  assert.equal(scheduled.startTime, "06:00");
  assert.equal(scheduled.endTime, "07:00");
  assert.equal(unscheduled.startTime, undefined);
  assert.equal(unscheduled.endTime, undefined);
});
