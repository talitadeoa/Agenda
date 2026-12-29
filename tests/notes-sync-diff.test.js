import test from "node:test";
import assert from "node:assert/strict";

import { diffNotesForSync } from "../app/features/notes/domain/noteSyncDiff.ts";
import { toDbNoteContentUpdate } from "../app/api/notes.ts";

function note(overrides = {}) {
  return {
    id: overrides.id ?? "n1",
    text: "Tarefa",
    isCheckbox: true,
    completed: false,
    ...overrides,
  };
}

test("diff: nota nova entra em `creates` com a posição no dia", () => {
  const previous = [note({ id: "a" })];
  const next = [note({ id: "a" }), note({ id: "b", parentId: "a" })];

  const plan = diffNotesForSync(previous, next);
  assert.deepEqual(plan.updates, []);
  assert.deepEqual(plan.orderChanges, []);
  assert.equal(plan.creates.length, 1);
  assert.equal(plan.creates[0].note.id, "b");
  assert.equal(plan.creates[0].order, 1);
});

test("diff: mudar só `completed` não gera escrita de linha nem de ordem", () => {
  const previous = [note({ id: "a", completed: false })];
  const next = [note({ id: "a", completed: true, completedAt: "2026-12-29T10:00:00.000Z" })];

  const plan = diffNotesForSync(previous, next);
  assert.deepEqual(plan.creates, []);
  assert.deepEqual(plan.updates, []);
  assert.deepEqual(plan.orderChanges, []);
});

test("diff: conteúdo alterado manda só os campos alterados (sem completed)", () => {
  const previous = [
    note({
      id: "a",
      text: "Antigo",
      completed: true,
      parentId: "p1",
      startTime: "06:30",
    }),
  ];
  const next = [
    note({
      id: "a",
      text: "Novo",
      completed: false,
      parentId: "p2",
      startTime: "06:30",
      endTime: "07:00",
    }),
  ];

  const plan = diffNotesForSync(previous, next);
  assert.equal(plan.creates.length, 0);
  assert.equal(plan.updates.length, 1);
  assert.equal(plan.updates[0].id, "a");
  assert.deepEqual(plan.updates[0].fields, {
    text: "Novo",
    parentId: "p2",
    endTime: "07:00",
  });
  assert.equal("completed" in plan.updates[0].fields, false);
  assert.equal("completedAt" in plan.updates[0].fields, false);
});

test("diff: reordenação vira `orderChanges` só com id/order", () => {
  const previous = [note({ id: "a" }), note({ id: "b" }), note({ id: "c" })];
  const next = [note({ id: "a" }), note({ id: "c" }), note({ id: "b" })];

  const plan = diffNotesForSync(previous, next);
  assert.deepEqual(plan.creates, []);
  assert.deepEqual(plan.updates, []);
  assert.deepEqual(plan.orderChanges, [
    { id: "c", order: 1 },
    { id: "b", order: 2 },
  ]);
});

test("diff: inserir subtarefa desloca irmãs existentes e mantém conteúdo", () => {
  const previous = [
    note({ id: "parent" }),
    note({ id: "s1", parentId: "parent", text: "Um" }),
    note({ id: "s3", parentId: "parent", text: "Três" }),
  ];
  const next = [
    note({ id: "parent" }),
    note({ id: "s1", parentId: "parent", text: "Um" }),
    note({ id: "s2", parentId: "parent", text: "Dois" }),
    note({ id: "s3", parentId: "parent", text: "Três" }),
  ];

  const plan = diffNotesForSync(previous, next);
  assert.deepEqual(
    plan.creates.map((entry) => ({ id: entry.note.id, order: entry.order })),
    [{ id: "s2", order: 2 }],
  );
  assert.deepEqual(plan.updates, []);
  assert.deepEqual(plan.orderChanges, [{ id: "s3", order: 3 }]);
});

test("toDbNoteContentUpdate: mapeia campos de conteúdo e nunca inclui completed", () => {
  const db = toDbNoteContentUpdate({
    text: "Novo",
    isCheckbox: true,
    parentId: undefined,
    startTime: "06:30",
    endTime: undefined,
    projectId: "proj",
  });

  assert.deepEqual(db, {
    text: "Novo",
    is_checkbox: true,
    parent_id: null,
    start_time: "06:30",
    end_time: null,
    project_id: "proj",
  });
  assert.equal("completed" in db, false);
  assert.equal("completed_at" in db, false);
});

test("toDbNoteContentUpdate: sem campos devolve objeto vazio", () => {
  assert.deepEqual(toDbNoteContentUpdate({}), {});
});
