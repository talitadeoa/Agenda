import test from "node:test";
import assert from "node:assert/strict";

import {
  computeBacklogProgress,
  computeDayProgress,
  computeRoutineProgress,
  countDayProgress,
  selectDayProgressTasks,
} from "../app/shared/utils/dayProgress.ts";
import { fixtureFactory } from "./helpers/fixtures.js";

const note = fixtureFactory({
  id: "n",
  text: "x",
  isCheckbox: true,
  completed: false,
});

test("tarefa do dia: topo, checkbox, sem rotina e com texto", () => {
  const notes = [
    note({ id: "top", text: "Lavar roupa" }),
    note({ id: "child", parentId: "top", text: "Separar" }),
    note({ id: "routine", routineId: "r1", text: "Meditar" }),
    note({ id: "empty", text: "   " }),
    note({ id: "plain", isCheckbox: false, text: "Nota solta" }),
  ];

  assert.deepEqual(
    selectDayProgressTasks(notes).map((item) => item.id),
    ["top"],
  );
});

test("progresso do dia conta só o pai e ignora rotina/linha vazia", () => {
  const notes = [
    note({ id: "a", text: "A", completed: true }),
    note({ id: "b", text: "B" }),
    note({ id: "b-child", parentId: "b", text: "B1" }),
    note({ id: "routine", routineId: "r", text: "Rotina" }),
    note({ id: "blank", text: "" }),
  ];

  assert.deepEqual(computeDayProgress(notes), {
    completedCount: 1,
    totalCheckboxes: 2,
    ratio: 0.5,
  });
});

test("dia sem tarefas tem ratio nulo (nunca 100% de graça)", () => {
  const progress = computeDayProgress([
    note({ id: "routine", routineId: "r", text: "Rotina" }),
  ]);

  assert.deepEqual(progress, {
    completedCount: 0,
    totalCheckboxes: 0,
    ratio: null,
  });
});

test("countDayProgress agrega várias datas com a mesma regra", () => {
  const notes = [
    note({ id: "a", text: "A", completed: true }),
    note({ id: "b", text: "B" }),
    note({ id: "c", text: "C", completed: true }),
    note({ id: "c-child", parentId: "c", text: "C1" }),
    note({ id: "routine", routineId: "r", text: "Rotina", completed: true }),
  ];

  assert.deepEqual(countDayProgress(notes), { completed: 2, total: 3 });
});

test("progresso de rotina conta o pai de cada ocorrência", () => {
  const notes = [
    note({ id: "r1", routineId: "r", text: "Meditar", completed: true }),
    note({ id: "r1-sub", routineId: "r", parentId: "r1", text: "Respirar" }),
    note({ id: "r2", routineId: "r", text: "Correr" }),
  ];

  assert.deepEqual(computeRoutineProgress(notes), {
    completedCount: 1,
    totalCheckboxes: 2,
    ratio: 0.5,
  });
});

test("pendências: abertas contra o total com texto", () => {
  assert.deepEqual(
    computeBacklogProgress([
      { id: "1", text: "A", completed: false },
      { id: "2", text: "B", completed: true },
      { id: "3", text: " ", completed: false },
    ]),
    { open: 1, total: 2 },
  );
});

test("progresso do dia ignora nota concluída sem texto", () => {
  const notes = [
    note({ id: "done-empty", text: "", completed: true }),
    note({ id: "real", text: "Real" }),
  ];

  assert.deepEqual(computeDayProgress(notes), {
    completedCount: 0,
    totalCheckboxes: 1,
    ratio: 0,
  });
});
