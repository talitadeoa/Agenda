import test from "node:test";
import assert from "node:assert/strict";

import {
  addSubtask,
  removeSubtask,
  updateSubtask,
} from "../app/features/backlog/domain/subtasks.ts";
import {
  sanitizeBacklogItem,
  sanitizeBacklogSubtasks,
} from "../app/shared/utils/validation.ts";
import { mapDbBacklogRow, toDbBacklogRow } from "../app/api/backlog.ts";

const ITEM_ID = "b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11";
const SUB_ID = "c0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11";
const USER_ID = "e0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11";

test("addSubtask cria subtarefa vazia e mantém as anteriores", () => {
  const next = addSubtask([{ id: SUB_ID, text: "Balões", completed: true }]);

  assert.equal(next.length, 2);
  assert.equal(next[0].text, "Balões");
  assert.equal(next[1].text, "");
  assert.equal(next[1].completed, false);
  assert.ok(next[1].id);
});

test("updateSubtask grava e limpa o horário de conclusão", () => {
  const subtasks = [{ id: SUB_ID, text: "Balões", completed: false }];

  const done = updateSubtask(subtasks, SUB_ID, { completed: true });
  assert.equal(done[0].completed, true);
  assert.ok(done[0].completedAt);

  const reopened = updateSubtask(done, SUB_ID, { completed: false });
  assert.equal(reopened[0].completed, false);
  assert.equal(reopened[0].completedAt, undefined);
});

test("updateSubtask preserva a data original ao remarcar", () => {
  const subtasks = [
    {
      id: SUB_ID,
      text: "Balões",
      completed: true,
      completedAt: "2026-11-10T08:00:00.000Z",
    },
  ];

  const next = updateSubtask(subtasks, SUB_ID, { completed: true });
  assert.equal(next[0].completedAt, "2026-11-10T08:00:00.000Z");
});

test("updateSubtask altera só a subtarefa indicada", () => {
  const subtasks = [
    { id: SUB_ID, text: "Balões", completed: false },
    { id: "c0eebc99-9c0b-4ef8-bb6d-6bb9bd380a12", text: "Bolo", completed: false },
  ];

  const next = updateSubtask(subtasks, SUB_ID, { text: "Balões azuis" });
  assert.equal(next[0].text, "Balões azuis");
  assert.equal(next[1].text, "Bolo");
});

test("removeSubtask tira apenas a subtarefa indicada", () => {
  const subtasks = [
    { id: SUB_ID, text: "Balões", completed: false },
    { id: "c0eebc99-9c0b-4ef8-bb6d-6bb9bd380a12", text: "Bolo", completed: false },
  ];

  assert.deepEqual(
    removeSubtask(subtasks, SUB_ID).map((subtask) => subtask.text),
    ["Bolo"],
  );
});

test("sanitizeBacklogSubtasks mantém ordem e texto vazio editável", () => {
  const subtasks = sanitizeBacklogSubtasks([
    { id: SUB_ID, text: "<b>Balões</b>", completed: true },
    { text: "", completed: false },
  ]);

  assert.equal(subtasks.length, 2);
  assert.equal(subtasks[0].text, "Balões");
  assert.equal(subtasks[0].completed, true);
  assert.equal(subtasks[1].text, "");
  assert.ok(subtasks[1].id);
});

test("sanitizeBacklogItem preserva quebras de linha do texto", () => {
  const item = sanitizeBacklogItem({
    id: ITEM_ID,
    text: "Comprar pão\n- leite\n- café",
    completed: false,
  });
  assert.equal(item.text, "Comprar pão\n- leite\n- café");
});

test("sanitizeBacklogItem guarda as subtarefas da pendência", () => {
  const item = sanitizeBacklogItem({
    id: ITEM_ID,
    text: "Festa",
    completed: false,
    subtasks: [{ id: SUB_ID, text: "Balões", completed: true }],
  });

  assert.equal(item.subtasks.length, 1);
  assert.equal(item.subtasks[0].text, "Balões");
});

test("mapDbBacklogRow lê as subtarefas do jsonb", () => {
  const item = mapDbBacklogRow({
    id: ITEM_ID,
    text: "Festa",
    completed: false,
    completed_at: null,
    subtasks: [{ id: SUB_ID, text: "Balões", completed: true }],
    created_at: "2026-11-17T10:00:00.000Z",
  });

  assert.deepEqual(item.subtasks, [
    { id: SUB_ID, text: "Balões", completed: true },
  ]);
});

test("toDbBacklogRow envia as subtarefas", () => {
  const row = toDbBacklogRow(
    {
      id: ITEM_ID,
      text: "Festa",
      completed: false,
      subtasks: [{ id: SUB_ID, text: "Balões", completed: true }],
    },
    USER_ID,
  );

  assert.deepEqual(row.subtasks, [
    { id: SUB_ID, text: "Balões", completed: true },
  ]);
});
