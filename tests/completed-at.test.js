import test from "node:test";
import assert from "node:assert/strict";

import {
  normalizeCompletedAt,
  resolveCompletedAt,
} from "../app/shared/utils/completionTimestamp.ts";
import {
  sanitizeBacklogItem,
  sanitizeNoteBlock,
} from "../app/shared/utils/validation.ts";
import { mapDbNoteToNoteBlock, toDbRow } from "../app/api/notes.ts";
import { toDbBacklogRow } from "../app/api/backlog.ts";
import { applyCompletion } from "../app/features/notes/domain/subtasks.ts";
import {
  buildBacklogToNoteMove,
  buildNoteToBacklogMove,
} from "../app/routes/agenda/application/use-cases/taskTransferUseCases.ts";

const NOTE_ID = "3f4a1c62-9d5e-4c1a-8f2b-6a7c8d9e0f11";
const OTHER_ID = "8b7c6d5e-4f3a-4b2c-9d1e-0f1a2b3c4d5e";

test("resolveCompletedAt grava a data na primeira conclusão", () => {
  const now = new Date("2026-11-17T14:32:00.000Z");
  assert.equal(
    resolveCompletedAt(true, undefined, now),
    "2026-11-17T14:32:00.000Z",
  );
});

test("resolveCompletedAt preserva a data de uma tarefa já concluída", () => {
  const previous = "2026-11-10T08:00:00.000Z";
  assert.equal(
    resolveCompletedAt(true, previous, new Date("2026-11-17T14:32:00.000Z")),
    previous,
  );
});

test("resolveCompletedAt apaga a data ao desmarcar", () => {
  assert.equal(
    resolveCompletedAt(false, "2026-11-10T08:00:00.000Z"),
    undefined,
  );
});

test("normalizeCompletedAt ignora valores inválidos", () => {
  assert.equal(normalizeCompletedAt(undefined), undefined);
  assert.equal(normalizeCompletedAt(""), undefined);
  assert.equal(normalizeCompletedAt("ontem"), undefined);
  assert.equal(normalizeCompletedAt(123), undefined);
  assert.equal(
    normalizeCompletedAt("2026-11-17T14:32:00-03:00"),
    "2026-11-17T17:32:00.000Z",
  );
});

test("sanitizeNoteBlock só mantém completedAt em tarefa concluída", () => {
  const completed = sanitizeNoteBlock({
    id: NOTE_ID,
    text: "Tarefa",
    isCheckbox: true,
    completed: true,
    completedAt: "2026-11-17T14:32:00.000Z",
  });
  assert.equal(completed.completedAt, "2026-11-17T14:32:00.000Z");

  const reopened = sanitizeNoteBlock({
    id: NOTE_ID,
    text: "Tarefa",
    isCheckbox: true,
    completed: false,
    completedAt: "2026-11-17T14:32:00.000Z",
  });
  assert.equal(reopened.completedAt, undefined);
});

test("sanitizeBacklogItem só mantém completedAt em item concluído", () => {
  const completed = sanitizeBacklogItem({
    id: OTHER_ID,
    text: "Pendência",
    completed: true,
    completedAt: "2026-11-17T14:32:00.000Z",
  });
  assert.equal(completed.completedAt, "2026-11-17T14:32:00.000Z");

  const reopened = sanitizeBacklogItem({
    id: OTHER_ID,
    text: "Pendência",
    completed: false,
    completedAt: "2026-11-17T14:32:00.000Z",
  });
  assert.equal(reopened.completedAt, undefined);
});

test("mapDbNoteToNoteBlock lê completed_at do banco", () => {
  const note = mapDbNoteToNoteBlock({
    id: NOTE_ID,
    text: "Tarefa",
    is_checkbox: true,
    completed: true,
    completed_at: "2026-11-17T14:32:00.000Z",
  });
  assert.equal(note.completedAt, "2026-11-17T14:32:00.000Z");
});

test("toDbRow envia completed_at e usa null ao desmarcar", () => {
  const done = toDbRow(
    {
      id: NOTE_ID,
      text: "Tarefa",
      isCheckbox: true,
      completed: true,
      completedAt: "2026-11-17T14:32:00.000Z",
    },
    0,
    "user-1",
    "2026-11-17",
  );
  assert.equal(done.completed_at, "2026-11-17T14:32:00.000Z");

  const reopened = toDbRow(
    { id: NOTE_ID, text: "Tarefa", isCheckbox: true, completed: false },
    0,
    "user-1",
    "2026-11-17",
  );
  assert.equal(reopened.completed_at, null);
});

test("toDbBacklogRow envia completed_at e usa null ao desmarcar", () => {
  const done = toDbBacklogRow(
    {
      id: OTHER_ID,
      text: "Pendência",
      completed: true,
      completedAt: "2026-11-17T14:32:00.000Z",
    },
    "user-1",
  );
  assert.equal(done.completed_at, "2026-11-17T14:32:00.000Z");

  const reopened = toDbBacklogRow(
    { id: OTHER_ID, text: "Pendência", completed: false },
    "user-1",
  );
  assert.equal(reopened.completed_at, null);
});

test("applyCompletion grava a data ao concluir e apaga ao desmarcar", () => {
  const notes = [
    { id: NOTE_ID, text: "Tarefa", isCheckbox: true, completed: false },
  ];

  const done = applyCompletion(
    notes,
    NOTE_ID,
    true,
    "2026-11-17T14:32:00.000Z",
  );
  assert.equal(done[0].completedAt, "2026-11-17T14:32:00.000Z");

  const reopened = applyCompletion(done, NOTE_ID, false);
  assert.equal(reopened[0].completedAt, undefined);
  assert.equal(reopened[0].completed, false);
});

test("applyCompletion preserva a data original ao remarcar", () => {
  const notes = [
    {
      id: NOTE_ID,
      text: "Tarefa",
      isCheckbox: true,
      completed: true,
      completedAt: "2026-11-10T08:00:00.000Z",
    },
  ];

  const next = applyCompletion(notes, NOTE_ID, true);
  assert.equal(next[0].completedAt, "2026-11-10T08:00:00.000Z");
});

test("mover entre dia e pendências preserva o horário de conclusão", () => {
  const note = {
    id: NOTE_ID,
    text: "Tarefa",
    isCheckbox: true,
    completed: true,
    completedAt: "2026-11-17T14:32:00.000Z",
  };

  const toBacklog = buildNoteToBacklogMove([note], NOTE_ID);
  assert.equal(toBacklog?.draft?.completedAt, "2026-11-17T14:32:00.000Z");

  const toDay = buildBacklogToNoteMove(
    [
      {
        id: OTHER_ID,
        text: "Pendência",
        completed: true,
        completedAt: "2026-11-16T09:00:00.000Z",
      },
    ],
    OTHER_ID,
  );
  assert.equal(toDay?.completedAt, "2026-11-16T09:00:00.000Z");
});
