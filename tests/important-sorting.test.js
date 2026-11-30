import test from "node:test";
import assert from "node:assert/strict";

import {
  importantFirstComparator,
  sortImportantFirst,
} from "../app/shared/utils/importance.ts";
import {
  backlogImportantFirstComparator,
  sortBacklogImportantFirst,
} from "../app/features/backlog/domain/sorting.ts";
import {
  sortNotesByDateImportantFirst,
  sortPreviewNotesImportantFirst,
} from "../app/features/notes/domain/noteSorting.ts";

function note(id, text, overrides = {}) {
  return { id, text, isCheckbox: true, completed: false, ...overrides };
}

test("sortImportantFirst puts #importante first and is stable for the rest", () => {
  const notes = [
    note("a", "Comprar pão"),
    note("b", "Pagar conta #importante"),
    note("c", "Estudar"),
    note("d", "Consulta #IMPORTANTE"),
  ];

  assert.deepEqual(
    sortImportantFirst(notes).map((item) => item.id),
    ["b", "d", "a", "c"],
  );
  // A lista original não é mutada.
  assert.deepEqual(
    notes.map((item) => item.id),
    ["a", "b", "c", "d"],
  );
  assert.equal(importantFirstComparator(notes[1], notes[0]) < 0, true);
});

test("backlogImportantFirstComparator also honors #importante in subtasks", () => {
  const backlog = [
    { id: "1", text: "Lavar roupa", completed: false },
    {
      id: "2",
      text: "Organizar casa",
      completed: false,
      subtasks: [{ id: "s1", text: "Pagar aluguel #importante", completed: false }],
    },
    { id: "3", text: "Responder e-mails #importante", completed: false },
    { id: "4", text: "Comprar café", completed: false },
  ];

  assert.deepEqual(
    sortBacklogImportantFirst(backlog).map((item) => item.id),
    ["2", "3", "1", "4"],
  );
  assert.equal(backlogImportantFirstComparator(backlog[2], backlog[0]) < 0, true);
});

test("sortNotesByDateImportantFirst sorts every day and keeps empty days", () => {
  const notesByDate = {
    "2026-02-20": [note("a", "Sem tag"), note("b", "Com #importante")],
    "2026-02-21": [note("c", "Outra #importante"), note("d", "Normal")],
    "2026-02-22": [],
  };

  const sorted = sortNotesByDateImportantFirst(notesByDate);

  assert.deepEqual(sorted["2026-02-20"].map((item) => item.id), ["b", "a"]);
  assert.deepEqual(sorted["2026-02-21"].map((item) => item.id), ["c", "d"]);
  assert.deepEqual(sorted["2026-02-22"], []);
  // Não muta a origem.
  assert.deepEqual(
    notesByDate["2026-02-20"].map((item) => item.id),
    ["a", "b"],
  );
});

test("sortPreviewNotesImportantFirst prioritizes #importante within pending tasks", () => {
  const preview = [
    { text: "Nota simples", isCheckbox: false, completed: false },
    { text: "Tarefa feita", isCheckbox: true, completed: true },
    { text: "Tarefa pendente", isCheckbox: true, completed: false },
    { text: "Tarefa pendente #importante", isCheckbox: true, completed: false },
  ];

  assert.deepEqual(
    sortPreviewNotesImportantFirst(preview).map((item) => item.text),
    [
      "Tarefa pendente #importante",
      "Tarefa pendente",
      "Nota simples",
      "Tarefa feita",
    ],
  );
});
