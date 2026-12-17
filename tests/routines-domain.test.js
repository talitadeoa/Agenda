import test from "node:test";
import assert from "node:assert/strict";

import { describeRoutine } from "../app/features/routines/domain/routineDescription.ts";
import {
  dropFutureRoutineNotes,
  isRoutineMaterializationDay,
  isRoutineSyncDay,
  selectFutureRoutineNoteIds,
} from "../app/features/notes/domain/routineOccurrencePolicy.ts";
import { sanitizeRoutine } from "../app/shared/utils/validation.ts";

test("describeRoutine descreve daily, weekly, monthly e lunar", () => {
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
});

test("sanitizeRoutine preserva lunar, monthDays e cai para daily em tipo desconhecido", () => {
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
});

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

test("rotina só materializa ocorrência e sincroniza template no dia corrente", () => {
  assert.equal(isRoutineMaterializationDay({ currentDate: TODAY, today: TODAY }), true);
  assert.equal(isRoutineMaterializationDay({ currentDate: "2026-11-22", today: TODAY }), false);
  assert.equal(isRoutineMaterializationDay({ currentDate: "2026-11-24", today: TODAY }), false);
  assert.equal(isRoutineMaterializationDay({ currentDate: "2027-06-01", today: TODAY }), false);

  assert.equal(isRoutineSyncDay({ currentDate: TODAY, today: TODAY }), true);
  assert.equal(isRoutineSyncDay({ currentDate: "2026-11-21", today: TODAY }), false);
  assert.equal(isRoutineSyncDay({ currentDate: "2026-11-30", today: TODAY }), false);
});

test("seleciona apenas ocorrências de rotina em dias futuros", () => {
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
});

test("não seleciona nada quando só existe passado e hoje", () => {
  const notes = [
    routineNote("passado", "2026-11-20"),
    routineNote("hoje", "2026-11-23"),
    plainNote("tarefa", "2027-01-01"),
  ];

  assert.deepEqual(selectFutureRoutineNoteIds(notes, TODAY), []);
});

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
