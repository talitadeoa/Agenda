import test from "node:test";
import assert from "node:assert/strict";

import { read } from "./helpers/source.js";
import { describeRoutine } from "../app/features/routines/domain/routineDescription.ts";
import {
  dropFutureRoutineNotes,
  isRoutineMaterializationDay,
  isRoutineSyncDay,
  selectFutureRoutineNoteIds,
} from "../app/features/notes/domain/routineOccurrencePolicy.ts";
import { sanitizeRoutine } from "../app/shared/utils/validation.ts";
import {
  matchesRoutine,
  matchesLunarRoutine,
  isLastDayOfMonth,
} from "../app/features/routines/domain/routineSchedule.ts";
import {
  normalizeRoutineForType,
  buildFrequencyConfig,
} from "../app/features/routines/store/routineNormalization.ts";
import {
  toRoutineFrequencyConfig,
  mapDbRoutineRow,
  toDbRoutineRow,
  routineFieldsFromFrequencyConfig,
} from "../app/api/routines.ts";
import { buildNotificationPlan } from "../app/features/notifications/domain/buildNotificationPlan.ts";
import {
  resolveIncomingRoutineSubtasks,
  routineSubtasksSignature,
} from "../app/features/routines/domain/routineSubtasks.ts";
import { updateRoutineLinkedNoteText } from "../app/routes/agenda/application/use-cases/routineNotesUseCases.ts";
import {
  buildRoutineNotes,
  buildRoutineTemplatesForDate,
  syncRoutineNotesForDate,
  syncRoutineTemplateNotes,
} from "../app/features/notes/domain/routineGeneration.ts";
import { testGroup } from "./helpers/test.js";

testGroup("routines-domain: describeRoutine descreve daily, weekly, monthly e lunar (+1)", [
  ["describeRoutine descreve daily, weekly, monthly e lunar", () => {
  assert.equal(
    describeRoutine({ id: "1", text: "x", type: "daily", days: [1, 2, 3, 4, 5] }),
    "toda semana · seg, ter, qua, qui, sex",
  );
  assert.equal(
    describeRoutine({ id: "1", text: "x", type: "weekly", days: [1, 3], weekInterval: 2 }),
    "a cada 2 semanas · seg, qua",
  );
  assert.equal(
    describeRoutine({ id: "1", text: "x", type: "monthly", monthDays: [5], lastDayOfMonth: true }),
    "todo mês · dia 5 e último dia",
  );
  assert.equal(
    describeRoutine({ id: "1", text: "x", type: "lunar", moonPhase: "full" }),
    "a cada lua cheia",
  );
}],
  ["sanitizeRoutine preserva lunar, monthDays e cai para daily em tipo desconhecido", () => {
  const lunar = sanitizeRoutine({ type: "lunar", text: "Lua", moonPhase: "full" });
  assert.equal(lunar.type, "lunar");
  assert.equal(lunar.moonPhase, "full");

  const monthly = sanitizeRoutine({
    type: "monthly",
    text: "x",
    monthDays: [5, 20, 40],
    lastDayOfMonth: true,
  });
  assert.deepEqual(monthly.monthDays, [5, 20]);
  assert.equal(monthly.lastDayOfMonth, true);

  assert.equal(sanitizeRoutine({ type: "nope", text: "x" }).type, "daily");
}],
]);

const TODAY = "2026-11-23";

const routineNote = (id, date, parentId = null) => ({
  id,
  date,
  text: "rotina",
  isCheckbox: true,
  completed: false,
  routineId: "r1",
  parentId,
});

const plainNote = (id, date) => ({
  id,
  date,
  text: "tarefa",
  isCheckbox: true,
  completed: false,
  parentId: null,
});

testGroup("routines-domain: rotina só materializa ocorrência e sincroniza template no dia corrente (+2)", [
  ["rotina só materializa ocorrência e sincroniza template no dia corrente", () => {
  assert.equal(isRoutineMaterializationDay({ currentDate: TODAY, today: TODAY }), true);
  assert.equal(isRoutineMaterializationDay({ currentDate: "2026-11-22", today: TODAY }), false);
  assert.equal(isRoutineMaterializationDay({ currentDate: "2026-11-24", today: TODAY }), false);
  assert.equal(isRoutineMaterializationDay({ currentDate: "2027-06-01", today: TODAY }), false);

  assert.equal(isRoutineSyncDay({ currentDate: TODAY, today: TODAY }), true);
  assert.equal(isRoutineSyncDay({ currentDate: "2026-11-21", today: TODAY }), false);
  assert.equal(isRoutineSyncDay({ currentDate: "2026-11-30", today: TODAY }), false);
}],
  ["seleciona apenas ocorrências de rotina em dias futuros", () => {
  const notes = [
    routineNote("passado", "2026-11-20"),
    routineNote("hoje", "2026-11-23"),
    routineNote("futuro-1", "2026-11-24"),
    routineNote("futuro-2", "2027-03-10"),
    routineNote("filha-futura", "2027-03-10", "futuro-2"),
    plainNote("tarefa-futura", "2027-03-10"),
  ];

  assert.deepEqual(selectFutureRoutineNoteIds(notes, TODAY), [
    "futuro-1",
    "futuro-2",
    "filha-futura",
  ]);
}],
  ["não seleciona nada quando só existe passado e hoje", () => {
  const notes = [
    routineNote("passado", "2026-11-20"),
    routineNote("hoje", "2026-11-23"),
    plainNote("tarefa", "2027-01-01"),
  ];

  assert.deepEqual(selectFutureRoutineNoteIds(notes, TODAY), []);
}],
]);

test("remove ocorrências de rotina futuras e preserva as demais notas", () => {
  const notes = [
    routineNote("passado", "2026-11-20"),
    routineNote("hoje", "2026-11-23"),
    routineNote("futuro", "2026-11-30"),
    plainNote("tarefa-futura", "2026-11-30"),
  ];

  assert.deepEqual(
    dropFutureRoutineNotes(notes, TODAY).map((note) => note.id),
    ["passado", "hoje", "tarefa-futura"],
  );
});

const d = (y, m, day) => new Date(y, m - 1, day, 12);

testGroup("routines-domain: daily matches only selected weekdays (+2)", [
  ["daily matches only selected weekdays", () => {
  const r = { id: "1", text: "x", type: "daily", days: [1, 3] };
  assert.equal(matchesRoutine(r, d(2026, 10, 12)), true); // segunda
  assert.equal(matchesRoutine(r, d(2026, 10, 13)), false); // terça
}],
  ["weekly matches selected weekdays every 1 week", () => {
  const r = {
    id: "1",
    text: "x",
    type: "weekly",
    days: [1, 3],
    weekInterval: 1,
    startDate: "2026-10-12",
  };
  assert.equal(matchesRoutine(r, d(2026, 10, 12)), true); // seg (semana inicial)
  assert.equal(matchesRoutine(r, d(2026, 10, 14)), true); // qua
  assert.equal(matchesRoutine(r, d(2026, 10, 19)), true); // seg da semana seguinte
}],
  ["weekly interval=2 skips the off week", () => {
  const r = {
    id: "1",
    text: "x",
    type: "weekly",
    days: [1, 3],
    weekInterval: 2,
    startDate: "2026-10-12",
  };
  assert.equal(matchesRoutine(r, d(2026, 10, 12)), true); // semana 0 (on)
  assert.equal(matchesRoutine(r, d(2026, 10, 14)), true); // semana 0 (on)
  assert.equal(matchesRoutine(r, d(2026, 10, 19)), false); // semana 1 (off)
  assert.equal(matchesRoutine(r, d(2026, 10, 26)), true); // semana 2 (on)
}],
]);

testGroup("routines-domain: weekly without days falls back to startDate weekday (+2)", [
  ["weekly without days falls back to startDate weekday", () => {
  const r = {
    id: "1",
    text: "x",
    type: "weekly",
    weekInterval: 1,
    startDate: "2026-10-12",
  };
  assert.equal(matchesRoutine(r, d(2026, 10, 12)), true);
  assert.equal(matchesRoutine(r, d(2026, 10, 13)), false);
}],
  ["biweekly matches selected weekdays every 2 weeks", () => {
  const r = { id: "1", text: "x", type: "biweekly", days: [1], startDate: "2026-10-12" };
  assert.equal(matchesRoutine(r, d(2026, 10, 12)), true);
  assert.equal(matchesRoutine(r, d(2026, 10, 19)), false);
  assert.equal(matchesRoutine(r, d(2026, 10, 26)), true);
}],
  ["monthly matches multiple days and last day", () => {
  const multi = { id: "1", text: "x", type: "monthly", monthDays: [5, 20] };
  assert.equal(matchesRoutine(multi, d(2026, 10, 5)), true);
  assert.equal(matchesRoutine(multi, d(2026, 10, 6)), false);

  const last = { id: "2", text: "x", type: "monthly", lastDayOfMonth: true };
  assert.equal(matchesRoutine(last, d(2026, 10, 31)), true); // outubro tem 31
  assert.equal(matchesRoutine(last, d(2026, 11, 30)), true); // novembro tem 30
  assert.equal(matchesRoutine(last, d(2026, 11, 29)), false);
}],
]);

testGroup("routines-domain: monthly legacy monthlyDay still works (+2)", [
  ["monthly legacy monthlyDay still works", () => {
  const legacy = { id: "1", text: "x", type: "monthly", monthlyDay: 10 };
  assert.equal(matchesRoutine(legacy, d(2026, 10, 10)), true);
  assert.equal(matchesRoutine(legacy, d(2026, 10, 11)), false);
}],
  ["isLastDayOfMonth detects month end", () => {
  assert.equal(isLastDayOfMonth(d(2026, 2, 28)), true); // 2026 não é bissexto
  assert.equal(isLastDayOfMonth(d(2026, 2, 27)), false);
}],
  ["matchesLunarRoutine compares phase from lunar data", () => {
  const lunarData = { "2026-10-12": { emoji: "🌕" } };
  const r = { id: "1", text: "x", type: "lunar", moonPhase: "full" };
  assert.equal(matchesLunarRoutine(r, d(2026, 10, 12), lunarData), true);
  assert.equal(matchesLunarRoutine(r, d(2026, 10, 13), lunarData), false);
}],
]);

testGroup("routines-domain: normalizeRoutineForType mantém weekly/monthly e migra monthlyDay legado (+2)", [
  ["normalizeRoutineForType mantém weekly/monthly e migra monthlyDay legado", () => {
  const weekly = normalizeRoutineForType({ id: "1", text: "x", type: "weekly" });
  assert.deepEqual(weekly.days, [1, 2, 3, 4, 5]);
  assert.equal(weekly.weekInterval, 1);

  const monthly = normalizeRoutineForType({
    id: "1",
    text: "x",
    type: "monthly",
    monthDays: [5],
    lastDayOfMonth: true,
  });
  assert.deepEqual(monthly.monthDays, [5]);
  assert.equal(monthly.lastDayOfMonth, true);

  const legacy = normalizeRoutineForType({
    id: "1",
    text: "x",
    type: "monthly",
    monthlyDay: 12,
  });
  assert.deepEqual(legacy.monthDays, [12]);
}],
  ["buildFrequencyConfig serializa monthly", () => {
  const cfg = buildFrequencyConfig({ id: "1", text: "x", type: "monthly", monthDays: [5, 20] });
  assert.deepEqual(cfg, { monthDays: [5, 20], lastDayOfMonth: false });
}],
  ["toRoutineFrequencyConfig serializa weekly, monthly e lunar", () => {
  assert.deepEqual(
    toRoutineFrequencyConfig({
      id: "1",
      text: "x",
      type: "weekly",
      days: [1, 3],
      weekInterval: 2,
    }),
    { days: [1, 3], weekInterval: 2 },
  );
  assert.deepEqual(
    toRoutineFrequencyConfig({
      id: "1",
      text: "x",
      type: "monthly",
      monthDays: [5, 20],
      lastDayOfMonth: true,
    }),
    { monthDays: [5, 20], lastDayOfMonth: true },
  );
  assert.deepEqual(
    toRoutineFrequencyConfig({ id: "1", text: "x", type: "lunar", moonPhase: "last-quarter" }),
    { moon_phase: "last-quarter" },
  );
}],
]);

testGroup("routines-domain: mapDbRoutineRow lê weekly, monthly legado e lunar (+2)", [
  ["mapDbRoutineRow lê weekly, monthly legado e lunar", () => {
  const legacy = mapDbRoutineRow({
    id: "1",
    text: "x",
    type: "monthly",
    frequency_config: { monthlyDay: 10 },
  });
  assert.deepEqual(legacy.monthDays, [10]);

  const weekly = { id: "1", text: "x", type: "weekly", days: [2], weekInterval: 3 };
  const backWeekly = mapDbRoutineRow({
    id: "1",
    text: "x",
    type: "weekly",
    frequency_config: toRoutineFrequencyConfig(weekly),
  });
  assert.deepEqual(backWeekly.days, [2]);
  assert.equal(backWeekly.weekInterval, 3);

  const backLunar = mapDbRoutineRow({
    id: "1",
    text: "x",
    type: "lunar",
    frequency_config: { moon_phase: "last-quarter" },
  });
  assert.equal(backLunar.moonPhase, "last-quarter");
}],
  ["routineFieldsFromFrequencyConfig maps moon_phase to moonPhase", () => {
  assert.deepEqual(routineFieldsFromFrequencyConfig({ moon_phase: "last-quarter" }), {
    moonPhase: "last-quarter",
  });
  assert.deepEqual(routineFieldsFromFrequencyConfig({ moonPhase: "new" }), {
    moonPhase: "new",
  });
}],
  ["sanitizeRoutine preserva paused apenas quando true", () => {
  assert.equal(sanitizeRoutine({ text: "x", paused: true }).paused, true);
  assert.equal(sanitizeRoutine({ text: "x", paused: false }).paused, undefined);
  assert.equal(sanitizeRoutine({ text: "x" }).paused, undefined);
}],
]);

testGroup("routines-domain: normalizeRoutineForType preserva paused e projectId (+2)", [
  ["normalizeRoutineForType preserva paused e projectId", () => {
  const projectId = "11111111-1111-4111-8111-111111111111";
  const normalized = normalizeRoutineForType({
    id: "11111111-1111-4111-8111-111111111112",
    text: "x",
    type: "weekly",
    paused: true,
    projectId,
  });
  assert.equal(normalized.paused, true);
  assert.equal(normalized.projectId, projectId);
}],
  ["paused sobrevive ao frequency_config (build e API)", () => {
  const routine = {
    id: "11111111-1111-4111-8111-111111111113",
    text: "x",
    type: "weekly",
    days: [1],
    paused: true,
  };

  assert.equal(buildFrequencyConfig(routine).paused, true);
  const apiConfig = toRoutineFrequencyConfig(routine);
  assert.equal(apiConfig.paused, true);
  assert.equal(routineFieldsFromFrequencyConfig(apiConfig).paused, true);

  const mapped = mapDbRoutineRow({
    id: routine.id,
    text: "x",
    type: "weekly",
    frequency_config: { days: [1], paused: true },
  });
  assert.equal(mapped.paused, true);

  assert.equal(
    routineFieldsFromFrequencyConfig({ paused: false }).paused,
    undefined,
  );
}],
  ["rotina pausada fica fora do plano de notificações", () => {
  const routine = {
    id: "r1",
    text: "Pausada",
    type: "weekly",
    days: [1, 2, 3, 4, 5, 6, 0],
    paused: true,
  };
  const plan = buildNotificationPlan({
    from: new Date(2026, 11, 14),
    settings: {
      enabled: true,
      windowDays: 3,
      dailyTasksTime: "08:00",
      routineTime: "09:00",
      lunarEnabled: false,
      lunarTime: "20:00",
    },
    routines: [routine],
    taskCountByDate: {},
    lunarDatesByPhase: {},
  });
  assert.equal(
    plan.some((item) => item.kind === "routine"),
    false,
  );
}],
]);

test("botão de pausar existe na linha compartilhada por desktop e mobile", () => {
  const row = read("app/components/RoutineRow/RoutineRow.tsx");
  assert.equal(row.includes("routine-pause-btn"), true);
  assert.equal(row.includes("Pausar rotina"), true);
  assert.equal(row.includes("Retomar rotina"), true);
  assert.equal(row.includes("!isDraft && expanded &&"), true);
  assert.equal(row.includes("routine-paused-chip"), false);

  const modal = read("app/components/RoutinesModal/RoutinesModal.tsx");
  assert.equal(modal.includes('"screen"') || modal.includes("'screen'"), true);
  assert.equal(modal.includes("RoutineRow"), true);
});

const ROUTINE_ID = "d0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11";
const SUBTASK_ID = "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11";
const USER_ID = "e0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11";

testGroup("routines-domain: sanitizeRoutine keeps valid subtasks and drops empty ones (+2)", [
  ["sanitizeRoutine keeps valid subtasks and drops empty ones", () => {
  const routine = sanitizeRoutine({
    type: "daily",
    text: "Academia",
    subtasks: [
      { id: "not-a-uuid", text: "  Fazer <b>alongamento</b>  " },
      { id: SUBTASK_ID, text: "   " },
    ],
  });

  assert.equal(routine.subtasks.length, 1);
  assert.equal(routine.subtasks[0].text, "Fazer alongamento");
  assert.ok(routine.subtasks[0].id.length > 0);
}],
  ["sanitizeRoutine omits subtasks when none are valid", () => {
  const routine = sanitizeRoutine({ type: "daily", text: "x" });
  assert.equal(routine.subtasks, undefined);
}],
  ["normalizeRoutineForType preserves subtasks", () => {
  const normalized = normalizeRoutineForType({
    id: ROUTINE_ID,
    text: "Academia",
    type: "weekly",
    days: [1],
    weekInterval: 2,
    subtasks: [{ id: SUBTASK_ID, text: "Alongar" }],
  });

  assert.deepEqual(normalized.subtasks, [{ id: SUBTASK_ID, text: "Alongar" }]);
}],
]);

testGroup("routines-domain: mapDbRoutineRow reads subtasks from the row (+1)", [
  ["mapDbRoutineRow reads subtasks from the row", () => {
  const routine = mapDbRoutineRow({
    id: ROUTINE_ID,
    text: "Academia",
    type: "daily",
    frequency_config: { days: [1] },
    subtasks: [{ id: SUBTASK_ID, text: "Alongar" }],
  });

  assert.deepEqual(routine.subtasks, [{ id: SUBTASK_ID, text: "Alongar" }]);
}],
  ["toDbRoutineRow writes subtasks", () => {
  const db = toDbRoutineRow(
    {
      id: ROUTINE_ID,
      text: "Academia",
      type: "daily",
      days: [1],
      subtasks: [{ id: SUBTASK_ID, text: "Alongar" }],
    },
    USER_ID,
  );

  assert.deepEqual(db.subtasks, [{ id: SUBTASK_ID, text: "Alongar" }]);
}],
]);

const DAY = "2026-11-27";
const OTHER_DAY = "2026-11-28";

testGroup("routines-domain: buildRoutineNotes expands a routine into a parent plus subtasks (+1)", [
  ["buildRoutineNotes expands a routine into a parent plus subtasks", () => {
  const notes = buildRoutineNotes(
    {
      id: ROUTINE_ID,
      text: "Academia",
      type: "daily",
      subtasks: [
        { id: SUBTASK_ID, text: "Aquecer" },
        { id: "b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11", text: "Alongar" },
      ],
    },
    DAY,
  );

  assert.equal(notes.length, 3);
  const [parent, firstChild, secondChild] = notes;

  assert.equal(parent.routineId, ROUTINE_ID);
  assert.equal(parent.parentId, undefined);
  assert.equal(parent.isCheckbox, true);

  assert.equal(firstChild.text, "Aquecer");
  assert.equal(firstChild.parentId, parent.id);
  assert.equal(firstChild.routineId, ROUTINE_ID);
  assert.equal(secondChild.parentId, parent.id);
}],
  ["buildRoutineNotes returns a single parent when the routine has no subtasks", () => {
  const notes = buildRoutineNotes(
    { id: ROUTINE_ID, text: "Academia", type: "daily" },
    DAY,
  );

  assert.equal(notes.length, 1);
  assert.equal(notes[0].parentId, undefined);
}],
]);

function buildTemplateNotes(subtaskTexts) {
  return buildRoutineNotes(
    {
      id: ROUTINE_ID,
      text: "Academia",
      type: "daily",
      subtasks: subtaskTexts.map((text, index) => ({
        id: `a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a1${index}`,
        text,
      })),
    },
    DAY,
  );
}

const EXISTING_PARENT = {
  id: "note-parent",
  text: "Academia",
  isCheckbox: true,
  completed: false,
  routineId: ROUTINE_ID,
};

testGroup("routines-domain: syncRoutineTemplateNotes adds missing subtasks to an existing occurrence (+2)", [
  ["syncRoutineTemplateNotes adds missing subtasks to an existing occurrence", () => {
  const generated = buildTemplateNotes(["Aquecer", "Alongar"]);
  const existingChild = {
    id: "note-child",
    text: "Aquecer",
    isCheckbox: true,
    completed: true,
    completedAt: "2026-01-01T10:00:00.000Z",
    routineId: ROUTINE_ID,
    parentId: EXISTING_PARENT.id,
  };

  const result = syncRoutineTemplateNotes(
    generated,
    [EXISTING_PARENT, existingChild],
  );

  assert.equal(result.changed, true);
  assert.deepEqual(
    result.notes.map((note) => note.text),
    ["Academia", "Aquecer", "Alongar"],
  );

  const kept = result.notes.find((note) => note.text === "Aquecer");
  assert.equal(kept.id, existingChild.id);
  assert.equal(kept.completed, true);

  const added = result.notes.find((note) => note.text === "Alongar");
  assert.equal(added.parentId, EXISTING_PARENT.id);
  assert.equal(added.routineId, ROUTINE_ID);
  assert.equal(added.completed, false);
  assert.deepEqual(result.removedIds, []);
}],
  ["syncRoutineTemplateNotes removes subtasks that left the template", () => {
  const generated = buildTemplateNotes(["Aquecer"]);
  const keptChild = {
    id: "note-keep",
    text: "Aquecer",
    isCheckbox: true,
    completed: false,
    routineId: ROUTINE_ID,
    parentId: EXISTING_PARENT.id,
  };
  const removedChild = {
    id: "note-remove",
    text: "Removida",
    isCheckbox: true,
    completed: true,
    routineId: ROUTINE_ID,
    parentId: EXISTING_PARENT.id,
  };

  const result = syncRoutineTemplateNotes(
    generated,
    [EXISTING_PARENT, keptChild, removedChild],
  );

  assert.equal(result.changed, true);
  assert.deepEqual(
    result.notes.map((note) => note.id),
    [EXISTING_PARENT.id, keptChild.id],
  );
  assert.deepEqual(result.removedIds, [removedChild.id]);
}],
  ["syncRoutineTemplateNotes is a no-op when the occurrence is in sync", () => {
  const generated = buildTemplateNotes(["Aquecer"]);
  const current = [
    EXISTING_PARENT,
    {
      id: "note-child",
      text: "Aquecer",
      isCheckbox: true,
      completed: true,
      routineId: ROUTINE_ID,
      parentId: EXISTING_PARENT.id,
    },
  ];

  const result = syncRoutineTemplateNotes(generated, current);

  assert.equal(result.changed, false);
  assert.equal(result.notes, current);
  assert.deepEqual(result.removedIds, []);
}],
]);

testGroup("routines-domain: syncRoutineTemplateNotes removes all children when the template has none (+2)", [
  ["syncRoutineTemplateNotes removes all children when the template has none", () => {
  const generated = buildTemplateNotes([]);
  const orphan = {
    id: "note-orphan",
    text: "Antiga",
    isCheckbox: true,
    completed: false,
    routineId: ROUTINE_ID,
    parentId: EXISTING_PARENT.id,
  };

  const result = syncRoutineTemplateNotes(
    generated,
    [EXISTING_PARENT, orphan],
  );

  assert.equal(result.changed, true);
  assert.deepEqual(result.notes, [EXISTING_PARENT]);
  assert.deepEqual(result.removedIds, [orphan.id]);
}],
  ["syncRoutineTemplateNotes appends the whole group when the parent is missing", () => {
  const generated = buildTemplateNotes(["Aquecer", "Alongar"]);

  const result = syncRoutineTemplateNotes(generated, []);

  assert.equal(result.changed, true);
  assert.deepEqual(
    result.notes.map((note) => note.text),
    ["Academia", "Aquecer", "Alongar"],
  );
  assert.equal(result.notes[0].parentId, undefined);
  assert.equal(result.notes[1].parentId, result.notes[0].id);
  assert.deepEqual(result.removedIds, []);
}],
  ["syncRoutineTemplateNotes orders subtasks like the template", () => {
  const generated = buildTemplateNotes(["Aquecer", "Alongar"]);
  const alongar = {
    id: "note-alongar",
    text: "Alongar",
    isCheckbox: true,
    completed: true,
    routineId: ROUTINE_ID,
    parentId: EXISTING_PARENT.id,
  };
  const aquecer = {
    id: "note-aquecer",
    text: "Aquecer",
    isCheckbox: true,
    completed: true,
    routineId: ROUTINE_ID,
    parentId: EXISTING_PARENT.id,
  };

  const result = syncRoutineTemplateNotes(
    generated,
    [EXISTING_PARENT, alongar, aquecer],
  );

  assert.equal(result.changed, true);
  assert.deepEqual(
    result.notes.map((note) => note.text),
    ["Academia", "Aquecer", "Alongar"],
  );
  assert.equal(result.notes[1].completed, true);
  assert.equal(result.notes[2].completed, true);
  assert.deepEqual(result.removedIds, []);
}],
]);

testGroup("routines-domain: syncRoutineNotesForDate syncs several routines of the same day (+2)", [
  ["syncRoutineNotesForDate syncs several routines of the same day", () => {
  const OTHER_ROUTINE_ID = "d0eebc99-9c0b-4ef8-bb6d-6bb9bd380b22";

  const templates = [
    ...buildTemplateNotes(["Aquecer", "Alongar"]),
    ...buildRoutineNotes(
      {
        id: OTHER_ROUTINE_ID,
        text: "Estudo",
        type: "daily",
        subtasks: [{ id: "b0eebc99-9c0b-4ef8-bb6d-6bb9bd380c11", text: "Ler" }],
      },
      DAY,
    ),
  ];

  const current = [
    EXISTING_PARENT,
    {
      id: "note-parent-2",
      text: "Estudo",
      isCheckbox: true,
      completed: false,
      routineId: OTHER_ROUTINE_ID,
    },
  ];

  const result = syncRoutineNotesForDate(templates, current);

  assert.equal(result.changed, true);
  assert.deepEqual(
    result.notes.map((note) => note.text),
    ["Academia", "Aquecer", "Alongar", "Estudo", "Ler"],
  );
  assert.deepEqual(result.removedIds, []);
}],
  ["syncRoutineNotesForDate is a no-op when every routine is in sync", () => {
  const templates = buildTemplateNotes(["Aquecer"]);
  const current = [
    EXISTING_PARENT,
    {
      id: "note-child",
      text: "Aquecer",
      isCheckbox: true,
      completed: true,
      routineId: ROUTINE_ID,
      parentId: EXISTING_PARENT.id,
    },
  ];

  const result = syncRoutineNotesForDate(templates, current);

  assert.equal(result.changed, false);
  assert.equal(result.notes, current);
}],
  ["resolveIncomingRoutineSubtasks adota subtarefas externas quando mudam", () => {
  const incoming = [{ id: SUBTASK_ID, text: "Alongar" }];
  const adopted = resolveIncomingRoutineSubtasks({
    incoming,
    local: [],
    lastEmittedSignature: null,
  });

  assert.deepEqual(adopted, incoming);
  assert.notEqual(adopted, incoming);
}],
]);

testGroup("routines-domain: resolveIncomingRoutineSubtasks ignora o eco da própria emissão (+2)", [
  ["resolveIncomingRoutineSubtasks ignora o eco da própria emissão", () => {
  const emitted = [{ id: SUBTASK_ID, text: "Alongar" }];
  const result = resolveIncomingRoutineSubtasks({
    incoming: emitted,
    local: [{ id: SUBTASK_ID, text: "Alongar" }, { id: "empty", text: "" }],
    lastEmittedSignature: routineSubtasksSignature(emitted),
  });

  assert.equal(result, null);
}],
  ["resolveIncomingRoutineSubtasks não re-renderiza quando o conteúdo é igual", () => {
  const subtasks = [{ id: SUBTASK_ID, text: "Alongar" }];
  const result = resolveIncomingRoutineSubtasks({
    incoming: subtasks.map((item) => ({ ...item })),
    local: subtasks,
    lastEmittedSignature: null,
  });

  assert.equal(result, null);
}],
  ["RoutineRow sincroniza subtarefas quando a rotina chega depois de abrir", () => {
  const row = read("app/components/RoutineRow/RoutineRow.tsx");

  assert.match(row, /\[routine\.id, routine\.subtasks\]/);
  assert.equal(row.includes("resolveIncomingRoutineSubtasks"), true);
  assert.equal(row.includes("lastEmittedSubtasksRef"), true);
}],
]);

test("updateRoutineLinkedNoteText leaves subtasks untouched", () => {
  const result = updateRoutineLinkedNoteText(
    [
      { id: "p", text: "Old", isCheckbox: true, completed: false, routineId: ROUTINE_ID },
      {
        id: "c",
        text: "sub",
        isCheckbox: true,
        completed: false,
        routineId: ROUTINE_ID,
        parentId: "p",
      },
    ],
    ROUTINE_ID,
    "New",
  );

  assert.equal(result[0].text, "New");
  assert.equal(result[1].text, "sub");
});


const OTHER_ROUTINE_ID = "d0eebc99-9c0b-4ef8-bb6d-6bb9bd380b22";
const SUB_A = "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11";
const SUB_B = "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380b11";

const ROUTINE = {
  id: ROUTINE_ID,
  text: "Academia",
  type: "daily",
  days: [1, 2, 3, 4, 5],
  subtasks: [
    { id: SUB_A, text: "Aquecer" },
    { id: SUB_B, text: "Alongar" },
  ],
};

testGroup("routines-domain: buildRoutineNotes é idempotente: gerar de novo devolve os mesmos ids (+2)", [
  ["buildRoutineNotes é idempotente: gerar de novo devolve os mesmos ids", () => {
  const first = buildRoutineNotes(ROUTINE, DAY);
  const second = buildRoutineNotes(ROUTINE, DAY);

  assert.deepEqual(
    first.map((note) => note.id),
    second.map((note) => note.id),
  );
  assert.equal(new Set(first.map((note) => note.id)).size, first.length);
}],
  ["buildRoutineNotes do mesmo dia nunca gera ids aleatórios", () => {
  const id = buildRoutineNotes(ROUTINE, DAY)[0].id;
  for (let i = 0; i < 5; i++) {
    assert.equal(buildRoutineNotes(ROUTINE, DAY)[0].id, id);
  }
  // Formato UUID derivado da semente (não do `generateId` aleatório).
  assert.match(id, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
}],
  ["dias diferentes têm ocorrências diferentes", () => {
  const today = buildRoutineNotes(ROUTINE, DAY);
  const tomorrow = buildRoutineNotes(ROUTINE, "2026-11-28");

  assert.notDeepEqual(
    today.map((note) => note.id),
    tomorrow.map((note) => note.id),
  );
}],
]);

testGroup("routines-domain: rotinas diferentes no mesmo dia têm ocorrências diferentes (+2)", [
  ["rotinas diferentes no mesmo dia têm ocorrências diferentes", () => {
  const a = buildRoutineNotes(ROUTINE, DAY);
  const b = buildRoutineNotes(
    { ...ROUTINE, id: OTHER_ROUTINE_ID, text: "Estudo" },
    DAY,
  );

  assert.notEqual(a[0].id, b[0].id);
  assert.ok(!b.some((note) => a.some((other) => other.id === note.id)));
}],
  ["subtarefas usam o id do template, não um id novo", () => {
  const notes = buildRoutineNotes(ROUTINE, DAY);
  const parent = notes[0];
  const children = notes.slice(1);

  assert.equal(children.length, 2);
  assert.ok(children.every((child) => child.parentId === parent.id));
  // Ids determinísticos e distintos entre subtarefas.
  assert.equal(new Set(children.map((child) => child.id)).size, 2);
}],
  ["syncRoutineNotesForDate colapsa duplicatas antigas em uma ocorrência", () => {
  const templates = buildRoutineTemplatesForDate([ROUTINE], DAY, () => true);

  // Base legada: três pais da mesma rotina no mesmo dia, cada um com uma
  // subtarefa diferente (e um sem subtarefa nenhuma).
  const current = [
    {
      id: "legacy-1",
      text: "Academia",
      isCheckbox: true,
      completed: false,
      routineId: ROUTINE_ID,
    },
    {
      id: "legacy-2",
      text: "",
      isCheckbox: true,
      completed: false,
      routineId: ROUTINE_ID,
    },
    {
      id: "legacy-3",
      text: "Academia",
      isCheckbox: true,
      completed: false,
      routineId: ROUTINE_ID,
    },
    {
      id: "legacy-sub-a",
      text: "Aquecer",
      isCheckbox: true,
      completed: true,
      routineId: ROUTINE_ID,
      parentId: "legacy-3",
    },
  ];

  const result = syncRoutineNotesForDate(templates, current);

  const parents = result.notes.filter(
    (note) => note.routineId === ROUTINE_ID && !note.parentId,
  );
  assert.equal(parents.length, 1);
  assert.equal(parents[0].id, "legacy-1");

  const children = result.notes.filter(
    (note) => note.routineId === ROUTINE_ID && note.parentId,
  );
  assert.equal(children.length, 2);
  assert.ok(children.every((child) => child.parentId === "legacy-1"));

  // A subtarefa concluída que vivia no pai descartado foi reaproveitada.
  const aquecer = children.find((child) => child.text === "Aquecer");
  assert.equal(aquecer.id, "legacy-sub-a");
  assert.equal(aquecer.completed, true);

  assert.ok(result.removedIds.includes("legacy-2"));
  assert.ok(result.removedIds.includes("legacy-3"));
}],
]);

testGroup("routines-domain: subtarefa nova no template ganha id estável e não vaza para o dia seguinte (+1)", [
  ["subtarefa nova no template ganha id estável e não vaza para o dia seguinte", () => {
  const templates = buildRoutineTemplatesForDate([ROUTINE], DAY, () => true);
  const updatedTemplate = buildRoutineTemplatesForDate(
    [
      {
        ...ROUTINE,
        subtasks: [...ROUTINE.subtasks, { id: SUB_B, text: "Correr" }],
      },
    ],
    DAY,
    () => true,
  );
  const current = syncRoutineNotesForDate(templates, []).notes;

  const first = syncRoutineNotesForDate(updatedTemplate, current);
  const second = syncRoutineNotesForDate(updatedTemplate, first.notes);
  const third = syncRoutineNotesForDate(updatedTemplate, second.notes);

  assert.equal(third.changed, false);
  assert.equal(
    third.notes.filter((note) => note.parentId).length,
    3,
  );
}],
  ["templates não incluem rotina que não ocorre no dia", () => {
  const routines = [
    ROUTINE,
    {
      id: OTHER_ROUTINE_ID,
      text: "Mensal",
      type: "monthly",
      monthDays: [1],
    },
  ];

  const templates = buildRoutineTemplatesForDate(
    routines,
    DAY,
    (routine) => routine.id === ROUTINE_ID,
  );

  assert.equal(templates.filter((note) => !note.parentId).length, 1);
  assert.equal(templates[0].routineId, ROUTINE_ID);
}],
]);

// ─── Colapso de duplicatas legadas (qualquer dia carregado) ────────────────
const { collapseRoutineOccurrences } = await import(
  "../app/features/notes/domain/routineOccurrenceDedupe.ts"
);

function legacyParent(id, overrides = {}) {
  return {
    id,
    text: "Academia",
    isCheckbox: true,
    completed: false,
    routineId: ROUTINE_ID,
    ...overrides,
  };
}

testGroup("routines-domain: collapseRoutineOccurrences mantém uma ocorrência e apaga as outras (+2)", [
  ["collapseRoutineOccurrences mantém uma ocorrência e apaga as outras", () => {
  const result = collapseRoutineOccurrences([
    legacyParent("p1"),
    legacyParent("p2", { text: "" }),
    legacyParent("p3"),
  ]);

  assert.equal(result.changed, true);
  assert.deepEqual(
    result.notes.map((note) => note.id),
    ["p1"],
  );
  assert.deepEqual(result.removedIds.sort(), ["p2", "p3"]);
}],
  ["collapseRoutineOccurrences prefere o pai com texto e mais subtarefas", () => {
  const result = collapseRoutineOccurrences([
    legacyParent("sem-texto", { text: "" }),
    legacyParent("vazio"),
    legacyParent("cheio"),
    {
      id: "cheio-sub",
      text: "Aquecer",
      isCheckbox: true,
      completed: false,
      routineId: ROUTINE_ID,
      parentId: "cheio",
    },
  ]);

  assert.deepEqual(
    result.notes.map((note) => note.id),
    ["cheio", "cheio-sub"],
  );
  assert.deepEqual(result.removedIds.sort(), ["sem-texto", "vazio"]);
}],
  ["collapseRoutineOccurrences herda subtarefas únicas dos pais descartados", () => {
  const result = collapseRoutineOccurrences([
    legacyParent("keeper"),
    {
      id: "keeper-sub",
      text: "Aquecer",
      isCheckbox: true,
      completed: false,
      routineId: ROUTINE_ID,
      parentId: "keeper",
    },
    legacyParent("dup"),
    {
      id: "dup-sub-aquecer",
      text: "Aquecer",
      isCheckbox: true,
      completed: true,
      routineId: ROUTINE_ID,
      parentId: "dup",
    },
    {
      id: "dup-sub-alongar",
      text: "Alongar",
      isCheckbox: true,
      completed: true,
      routineId: ROUTINE_ID,
      parentId: "dup",
    },
    {
      id: "dup-sub-vazia",
      text: "   ",
      isCheckbox: true,
      completed: false,
      routineId: ROUTINE_ID,
      parentId: "dup",
    },
  ]);

  // A subtarefa vazia pertence ao pai que ficou (o "dup"), então permanece.

  // Vence o pai com mais subtarefas; a subtarefa repetida ("Aquecer") do
  // perdedor não é duplicada.
  const parents = result.notes.filter((note) => !note.parentId);
  assert.equal(parents.length, 1);
  assert.equal(parents[0].id, "dup");

  const children = result.notes.filter((note) => note.parentId);
  assert.deepEqual(
    children.map((child) => child.id),
    ["dup-sub-aquecer", "dup-sub-alongar", "dup-sub-vazia"],
  );
  assert.ok(children.every((child) => child.parentId === parents[0].id));
  assert.ok(result.removedIds.includes("keeper-sub"));
  assert.ok(result.removedIds.includes("keeper"));
}],
]);

testGroup("routines-domain: collapseRoutineOccurrences reaproveita subtarefa única do pai descartado (+2)", [
  ["collapseRoutineOccurrences reaproveita subtarefa única do pai descartado", () => {
  const result = collapseRoutineOccurrences([
    legacyParent("keeper"),
    {
      id: "keeper-sub",
      text: "Aquecer",
      isCheckbox: true,
      completed: false,
      routineId: ROUTINE_ID,
      parentId: "keeper",
    },
    legacyParent("dup"),
    {
      id: "dup-sub-alongar",
      text: "Alongar",
      isCheckbox: true,
      completed: true,
      routineId: ROUTINE_ID,
      parentId: "dup",
    },
  ]);

  // Empate em quantidade de subtarefas: fica o primeiro da lista.
  const parents = result.notes.filter((note) => !note.parentId);
  assert.equal(parents.length, 1);
  assert.equal(parents[0].id, "keeper");

  const children = result.notes.filter((note) => note.parentId);
  // A subtarefa herdada entra no bloco do pai oficial, sem duplicar.
  assert.deepEqual(
    children.map((child) => [child.id, child.parentId]),
    [
      ["keeper-sub", "keeper"],
      ["dup-sub-alongar", "keeper"],
    ],
  );
}],
  ["collapseRoutineOccurrences preserva notas que não são rotina", () => {
  const notes = [
    { id: "livre", text: "Comprar pão", isCheckbox: true, completed: false },
    legacyParent("p1"),
    legacyParent("p2"),
  ];

  const result = collapseRoutineOccurrences(notes);
  assert.deepEqual(
    result.notes.map((note) => note.id),
    ["livre", "p1"],
  );
}],
  ["collapseRoutineOccurrences é no-op quando não há duplicata", () => {
  const notes = buildRoutineNotes(ROUTINE, DAY);
  const result = collapseRoutineOccurrences(notes);

  assert.equal(result.changed, false);
  assert.equal(result.notes, notes);
  assert.deepEqual(result.removedIds, []);
}],
]);

test("collapseRoutineOccurrences não mexe em rotinas diferentes", () => {
  const notes = [
    ...buildRoutineNotes(ROUTINE, DAY),
    ...buildRoutineNotes({ ...ROUTINE, id: OTHER_ROUTINE_ID, text: "Estudo" }, DAY),
  ];

  const result = collapseRoutineOccurrences(notes);
  assert.equal(result.changed, false);
  assert.equal(result.notes.length, notes.length);
});

// ─── Materialização do dia (qualquer dia carregado) ────────────────────────
const { appendMissingRoutineOccurrences } = await import(
  "../app/features/notes/domain/routineOccurrencePolicy.ts"
);

testGroup("routines-domain: appendMissingRoutineOccurrences adiciona o dia vazio uma única vez (+1)", [
  ["appendMissingRoutineOccurrences adiciona o dia vazio uma única vez", () => {
  const templates = buildRoutineTemplatesForDate([ROUTINE], DAY, () => true);
  const once = appendMissingRoutineOccurrences([], templates);
  const twice = appendMissingRoutineOccurrences(once, templates);

  assert.equal(once.length, 3);
  assert.equal(twice, once);
}],
  ["appendMissingRoutineOccurrences não recria rotina já no dia", () => {
  const templates = buildRoutineTemplatesForDate([ROUTINE], DAY, () => true);
  const current = [
    {
      id: "editada-pelo-usuario",
      text: "Academia (editada)",
      isCheckbox: true,
      completed: true,
      routineId: ROUTINE_ID,
    },
  ];

  const merged = appendMissingRoutineOccurrences(current, templates);
  assert.equal(merged, current);
}],
]);
