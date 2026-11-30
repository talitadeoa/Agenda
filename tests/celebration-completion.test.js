import test from "node:test";
import assert from "node:assert/strict";

import {
  buildCelebrationLabel,
  isDayComplete,
  isRoutineComplete,
  selectDayTasks,
  selectRoutineTasks,
  shouldPlayCelebration,
} from "../app/features/celebration/completion.ts";

function note(overrides) {
  return {
    id: overrides.id ?? "n",
    text: overrides.text ?? "Tarefa",
    isCheckbox: overrides.isCheckbox ?? true,
    completed: overrides.completed ?? false,
    ...(overrides.routineId ? { routineId: overrides.routineId } : {}),
  };
}

test("selectDayTasks ignores routine, non-checkbox and blank notes", () => {
  const notes = [
    note({ id: "n1", text: "Comprar pão" }),
    note({ id: "n2", text: "Academia", routineId: "r1" }),
    note({ id: "n3", text: "Anotação", isCheckbox: false }),
    note({ id: "n4", text: "   " }),
  ];

  assert.deepEqual(
    selectDayTasks(notes).map((item) => item.id),
    ["n1"],
  );
});

test("selectRoutineTasks keeps every routine checkbox, including blank rows", () => {
  const notes = [
    note({ id: "n1", text: "Comprar pão" }),
    note({ id: "n2", text: "Academia", routineId: "r1" }),
    note({ id: "n3", text: "Meditar", routineId: "r2" }),
    note({ id: "n4", text: "   ", routineId: "r3" }),
    note({ id: "n5", text: "Nota de rotina", isCheckbox: false, routineId: "r4" }),
  ];

  assert.deepEqual(
    selectRoutineTasks(notes).map((item) => item.id),
    ["n2", "n3", "n4"],
  );
});

test("isDayComplete ignores unfinished routine tasks", () => {
  const notes = [
    note({ id: "n1", completed: true }),
    note({ id: "n2", text: "Meditar", completed: false, routineId: "r1" }),
  ];

  assert.equal(isDayComplete(notes), true);
});

test("isRoutineComplete is true when every routine task is completed", () => {
  const notes = [
    note({ id: "n1", text: "Comprar pão", completed: false }),
    note({ id: "n2", text: "Academia", completed: true, routineId: "r1" }),
    note({ id: "n3", text: "Meditar", completed: true, routineId: "r2" }),
  ];

  assert.equal(isRoutineComplete(notes), true);
});

test("isRoutineComplete is false when a blank routine row is still unchecked", () => {
  assert.equal(
    isRoutineComplete([
      note({ id: "n1", text: "Academia", completed: true, routineId: "r1" }),
      note({ id: "n2", text: "", completed: false, routineId: "r2" }),
    ]),
    false,
  );
});

test("isRoutineComplete is false when a routine task is pending or absent", () => {
  assert.equal(
    isRoutineComplete([
      note({ id: "n1", text: "Academia", completed: false, routineId: "r1" }),
    ]),
    false,
  );
  assert.equal(isRoutineComplete([note({ id: "n1", completed: true })]), false);
});

test("buildCelebrationLabel describes the completed groups", () => {
  assert.equal(
    buildCelebrationLabel({ day: true, routine: false, backlog: false }),
    "Dia concluído!",
  );
  assert.equal(
    buildCelebrationLabel({ day: false, routine: true, backlog: false }),
    "Rotinas concluídas!",
  );
  assert.equal(
    buildCelebrationLabel({ day: false, routine: false, backlog: true }),
    "Pendências zeradas!",
  );
  assert.equal(
    buildCelebrationLabel({ day: true, routine: true, backlog: false }),
    "Dia e rotinas concluídos!",
  );
  assert.equal(
    buildCelebrationLabel({ day: true, routine: true, backlog: true }),
    "Dia, rotinas e pendências concluídos!",
  );
});

test("shouldPlayCelebration plays each event exactly once", () => {
  assert.equal(shouldPlayCelebration(0, 0), false);
  assert.equal(shouldPlayCelebration(1, 0), true);
  // Overlay remontado com o mesmo evento já exibido não repete o confete.
  assert.equal(shouldPlayCelebration(1, 1), false);
  // Nova celebração (id maior) volta a tocar.
  assert.equal(shouldPlayCelebration(2, 1), true);
});
