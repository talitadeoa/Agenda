import test from "node:test";
import assert from "node:assert/strict";

import { fixtureFactory } from "./helpers/fixtures.js";
import {
  isDayNotesReady,
  resolveDayNotesLoaded,
  resolveVisibleDayNotes,
} from "../app/features/notes/domain/dayNotesCache.ts";
import { notesReducer } from "../app/features/notes/store/reducer.ts";
import { notesActions } from "../app/features/notes/store/actions.ts";
import { initialNotesState } from "../app/features/notes/store/state.ts";
import { selectNotesDate } from "../app/features/notes/store/selectors.ts";
import {
  overlayLiveDayNotes,
  selectLiveDayNotes,
} from "../app/features/notes/domain/liveDayNotes.ts";
import {
  addSubtask,
  removeSubtask,
  updateSubtask,
} from "../app/features/backlog/domain/subtasks.ts";
import {
  normalizeCompletedAt,
  resolveCompletedAt,
} from "../app/shared/utils/completionTimestamp.ts";
import {
  sanitizeBacklogItem,
  sanitizeBacklogSubtasks,
  sanitizeNoteBlock,
} from "../app/shared/utils/validation.ts";
import { mapDbNoteToNoteBlock, toDbRow } from "../app/api/notes.ts";
import { mapDbBacklogRow, toDbBacklogRow } from "../app/api/backlog.ts";
import {
  buildBacklogToNoteMove,
  buildNoteToBacklogMove,
} from "../app/routes/agenda/application/use-cases/taskTransferUseCases.ts";
import {
  applyCompletion,
  collectDescendantIds,
  groupNotesByParent,
  resolveChildInsertIndex,
  resolveCollapsedParentId,
  resolveIndentParent,
} from "../app/features/notes/domain/subtasks.ts";
import { testGroup } from "./helpers/test.js";

const note = fixtureFactory({
  id: "n1",
  text: "Task",
  isCheckbox: true,
  completed: false,
});

function noteWithText(id, text = "Tarefa") {
  return { id, text, isCheckbox: true, completed: false };
}

testGroup("notes: resolveVisibleDayNotes keeps the loaded notes when the state belongs to the current day (+2)", [
  ["resolveVisibleDayNotes keeps the loaded notes when the state belongs to the current day", () => {
  const stateNotes = [noteWithText("n1")];

  const visible = resolveVisibleDayNotes({
    stateDate: "2026-02-21",
    stateNotes,
    currentDate: "2026-02-21",
    cachedNotes: [noteWithText("cached")],
  });

  assert.deepEqual(visible.map((item) => item.id), ["n1"]);
}],
  ["resolveVisibleDayNotes never renders the previous day's notes for the new day", () => {
  const visible = resolveVisibleDayNotes({
    stateDate: "2026-02-20",
    stateNotes: [noteWithText("ontem")],
    currentDate: "2026-02-21",
  });

  assert.deepEqual(visible, []);
}],
  ["resolveVisibleDayNotes uses the cached notes of the new day when available", () => {
  const visible = resolveVisibleDayNotes({
    stateDate: "2026-02-20",
    stateNotes: [noteWithText("ontem")],
    currentDate: "2026-02-21",
    cachedNotes: [noteWithText("hoje")],
  });

  assert.deepEqual(visible.map((item) => item.id), ["hoje"]);
}],
]);

testGroup("notes: resolveDayNotesLoaded is false while a day without cache is loading (+2)", [
  ["resolveDayNotesLoaded is false while a day without cache is loading", () => {
  assert.equal(
    resolveDayNotesLoaded({
      stateDate: "2026-02-20",
      isLoaded: true,
      currentDate: "2026-02-21",
      hasCachedNotes: false,
    }),
    false,
  );

  assert.equal(
    resolveDayNotesLoaded({
      stateDate: "2026-02-20",
      isLoaded: false,
      currentDate: "2026-02-21",
      hasCachedNotes: true,
    }),
    true,
  );

  assert.equal(
    resolveDayNotesLoaded({
      stateDate: "2026-02-21",
      isLoaded: false,
      currentDate: "2026-02-21",
      hasCachedNotes: true,
    }),
    false,
  );
}],
  ["notes reducer tags the notes with the day they belong to", () => {
  const state = notesReducer(
    initialNotesState,
    notesActions.setNotesForDate("2026-02-21", [noteWithText("n1")]),
  );

  assert.equal(selectNotesDate(state), "2026-02-21");
  assert.deepEqual(state.notes.map((item) => item.id), ["n1"]);
}],
  ["notes reducer keeps the day when only the notes list changes", () => {
  const withDate = notesReducer(
    initialNotesState,
    notesActions.setNotesForDate("2026-02-21", [noteWithText("n1")]),
  );
  const updated = notesReducer(withDate, notesActions.setNotes([noteWithText("n2")]));

  assert.equal(selectNotesDate(updated), "2026-02-21");
  assert.deepEqual(updated.notes.map((item) => item.id), ["n2"]);
}],
]);

testGroup("notes: isDayNotesReady blocks writes until the selected day is the loaded one (+2)", [
  ["isDayNotesReady blocks writes until the selected day is the loaded one", () => {
  assert.equal(
    isDayNotesReady({ stateDate: "2026-02-20", currentDate: "2026-02-21" }),
    false,
  );
  assert.equal(
    isDayNotesReady({ stateDate: "2026-02-21", currentDate: "2026-02-21" }),
    true,
  );
  assert.equal(isDayNotesReady({ stateDate: null, currentDate: "2026-02-21" }), false);
}],
  ["selectLiveDayNotes drops empty notes and routines when excluded", () => {
  const notes = [
    note({ id: "keep", text: "Nota" }),
    note({ id: "empty", text: "   " }),
    note({ id: "routine", text: "Rotina", routineId: "r1" }),
    note({ id: "focused-empty", text: "" }),
  ];

  assert.deepEqual(
    selectLiveDayNotes(notes, { includeRoutines: false }).map((n) => n.id),
    ["keep"],
  );
  assert.deepEqual(
    selectLiveDayNotes(notes, {
      includeRoutines: true,
      focusedNoteId: "focused-empty",
    }).map((n) => n.id),
    ["keep", "routine", "focused-empty"],
  );
}],
  ["selectLiveDayNotes mantém rascunho vazio visível depois que o foco sai", () => {
  const notes = [
    note({ id: "keep", text: "Nota" }),
    note({ id: "draft", text: "" }),
    note({ id: "hidden", text: "   " }),
  ];

  assert.deepEqual(
    selectLiveDayNotes(notes, {
      includeRoutines: true,
      focusedNoteId: null,
      draftNoteIds: new Set(["draft"]),
    }).map((n) => n.id),
    ["keep", "draft"],
  );
}],
]);

testGroup("notes: overlayLiveDayNotes keeps cached data while the day is still loading (+2)", [
  ["overlayLiveDayNotes keeps cached data while the day is still loading", () => {
  const cached = {
    "2026-02-20": [note({ id: "cached-20" })],
    "2026-02-21": [note({ id: "cached-21" })],
  };

  const result = overlayLiveDayNotes({
    notesByDate: cached,
    currentDateStr: "2026-02-21",
    liveNotes: [],
    liveNotesLoaded: false,
  });

  assert.equal(result, cached);
  assert.deepEqual(result["2026-02-21"].map((n) => n.id), ["cached-21"]);
}],
  ["overlayLiveDayNotes replaces the current day once it is loaded", () => {
  const cached = {
    "2026-02-21": [note({ id: "cached-21" })],
  };

  const result = overlayLiveDayNotes({
    notesByDate: cached,
    currentDateStr: "2026-02-21",
    liveNotes: [note({ id: "live-21" })],
    liveNotesLoaded: true,
  });

  assert.deepEqual(result["2026-02-21"].map((n) => n.id), ["live-21"]);
  assert.deepEqual(cached["2026-02-21"].map((n) => n.id), ["cached-21"]);
}],
  ["overlayLiveDayNotes does not create an empty entry for an unloaded empty day", () => {
  const cached = { "2026-02-20": [note({ id: "cached-20" })] };

  const result = overlayLiveDayNotes({
    notesByDate: cached,
    currentDateStr: "2026-02-22",
    liveNotes: [],
    liveNotesLoaded: true,
  });

  assert.equal(result, cached);
  assert.equal("2026-02-22" in result, false);
}],
]);

testGroup("notes: overlayLiveDayNotes leaves an empty loaded day untouched (+2)", [
  ["overlayLiveDayNotes leaves an empty loaded day untouched", () => {
  const cached = {};

  const result = overlayLiveDayNotes({
    notesByDate: cached,
    currentDateStr: "2026-02-22",
    liveNotes: [],
    liveNotesLoaded: true,
  });

  assert.equal(result, cached);
}],
  ["groupNotesByParent separates roots and direct children", () => {
  const notes = [
    note({ id: "parent" }),
    note({ id: "child-1", parentId: "parent" }),
    note({ id: "child-2", parentId: "parent" }),
    note({ id: "other" }),
    note({ id: "orphan", parentId: "missing" }),
  ];

  const { roots, childrenByParent } = groupNotesByParent(notes);

  assert.deepEqual(
    roots.map((item) => item.id),
    ["parent", "other", "orphan"],
  );
  assert.deepEqual(
    childrenByParent.parent.map((item) => item.id),
    ["child-1", "child-2"],
  );
}],
  ["resolveIndentParent returns the nearest previous root checkbox task", () => {
  const notes = [
    note({ id: "task-1" }),
    note({ id: "note-1", isCheckbox: false }),
    note({ id: "task-2" }),
  ];

  assert.equal(resolveIndentParent(notes, "task-2"), "task-1");
  assert.equal(resolveIndentParent(notes, "task-1"), null);
  assert.equal(resolveIndentParent(notes, "note-1"), null);

  // Already-nested notes are not eligible for indenting.
  const nested = [note({ id: "parent" }), note({ id: "child", parentId: "parent" })];
  assert.equal(resolveIndentParent(nested, "child"), null);
}],
]);

testGroup("notes: resolveChildInsertIndex inserts right after the last existing child (+2)", [
  ["resolveChildInsertIndex inserts right after the last existing child", () => {
  const contiguous = [
    note({ id: "parent" }),
    note({ id: "c1", parentId: "parent" }),
    note({ id: "c2", parentId: "parent" }),
    note({ id: "other" }),
  ];
  assert.equal(resolveChildInsertIndex(contiguous, "parent"), 3);
  assert.equal(resolveChildInsertIndex(contiguous, "other"), 4);
  assert.equal(resolveChildInsertIndex(contiguous, "missing"), null);

  // Non-contiguous children (legacy data from the Tab flow) still resolve to the last one.
  const scattered = [
    note({ id: "parent" }),
    note({ id: "other" }),
    note({ id: "c1", parentId: "parent" }),
  ];
  assert.equal(resolveChildInsertIndex(scattered, "parent"), 3);
}],
  ["applyCompletion changes only the target note and never the parent", () => {
  const notes = [
    note({ id: "parent" }),
    note({ id: "c1", parentId: "parent", completed: false }),
    note({ id: "c2", parentId: "parent", completed: false }),
  ];

  const next = applyCompletion(notes, "c1", true);

  assert.equal(next.find((n) => n.id === "c1").completed, true);
  assert.equal(next.find((n) => n.id === "c2").completed, false);
  assert.equal(next.find((n) => n.id === "parent").completed, false);
}],
  ["collectDescendantIds collects recursively", () => {
  const notes = [
    note({ id: "root" }),
    note({ id: "child", parentId: "root" }),
    note({ id: "grandchild", parentId: "child" }),
    note({ id: "sibling" }),
  ];

  assert.deepEqual(collectDescendantIds(notes, "root").sort(), [
    "child",
    "grandchild",
  ]);
  assert.deepEqual(collectDescendantIds(notes, "sibling"), []);
}],
]);

test("resolveCollapsedParentId collapses only when every subtask is completed", () => {
  const notes = [
    note({ id: "parent" }),
    note({ id: "c1", parentId: "parent", completed: false }),
    note({ id: "c2", parentId: "parent", completed: false }),
  ];

  // Completing one of two leaves the parent open.
  assert.equal(resolveCollapsedParentId(notes, "c1", true), null);

  // Completing the last one collapses the parent.
  const oneLeft = applyCompletion(notes, "c1", true);
  assert.equal(resolveCollapsedParentId(oneLeft, "c2", true), "parent");

  // Unchecking never collapses.
  const allDone = applyCompletion(oneLeft, "c2", true);
  assert.equal(resolveCollapsedParentId(allDone, "c1", false), null);

  // Root tasks and missing notes have nothing to collapse.
  assert.equal(resolveCollapsedParentId(notes, "parent", true), null);
  assert.equal(resolveCollapsedParentId(notes, "missing", true), null);
});


const ITEM_ID = "b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11";
const SUB_ID = "c0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11";
const USER_ID = "e0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11";

testGroup("notes: addSubtask cria subtarefa vazia e mantém as anteriores (+2)", [
  ["addSubtask cria subtarefa vazia e mantém as anteriores", () => {
  const next = addSubtask([{ id: SUB_ID, text: "Balões", completed: true }]);

  assert.equal(next.length, 2);
  assert.equal(next[0].text, "Balões");
  assert.equal(next[1].text, "");
  assert.equal(next[1].completed, false);
  assert.ok(next[1].id);
}],
  ["updateSubtask grava e limpa o horário de conclusão", () => {
  const subtasks = [{ id: SUB_ID, text: "Balões", completed: false }];

  const done = updateSubtask(subtasks, SUB_ID, { completed: true });
  assert.equal(done[0].completed, true);
  assert.ok(done[0].completedAt);

  const reopened = updateSubtask(done, SUB_ID, { completed: false });
  assert.equal(reopened[0].completed, false);
  assert.equal(reopened[0].completedAt, undefined);
}],
  ["updateSubtask preserva a data original ao remarcar", () => {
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
}],
]);

testGroup("notes: updateSubtask altera só a subtarefa indicada (+2)", [
  ["updateSubtask altera só a subtarefa indicada", () => {
  const subtasks = [
    { id: SUB_ID, text: "Balões", completed: false },
    { id: "c0eebc99-9c0b-4ef8-bb6d-6bb9bd380a12", text: "Bolo", completed: false },
  ];

  const next = updateSubtask(subtasks, SUB_ID, { text: "Balões azuis" });
  assert.equal(next[0].text, "Balões azuis");
  assert.equal(next[1].text, "Bolo");
}],
  ["removeSubtask tira apenas a subtarefa indicada", () => {
  const subtasks = [
    { id: SUB_ID, text: "Balões", completed: false },
    { id: "c0eebc99-9c0b-4ef8-bb6d-6bb9bd380a12", text: "Bolo", completed: false },
  ];

  assert.deepEqual(
    removeSubtask(subtasks, SUB_ID).map((subtask) => subtask.text),
    ["Bolo"],
  );
}],
  ["sanitizeBacklogSubtasks mantém ordem e texto vazio editável", () => {
  const subtasks = sanitizeBacklogSubtasks([
    { id: SUB_ID, text: "<b>Balões</b>", completed: true },
    { text: "", completed: false },
  ]);

  assert.equal(subtasks.length, 2);
  assert.equal(subtasks[0].text, "Balões");
  assert.equal(subtasks[0].completed, true);
  assert.equal(subtasks[1].text, "");
  assert.ok(subtasks[1].id);
}],
]);

testGroup("notes: sanitizeBacklogItem preserva quebras de linha do texto (+2)", [
  ["sanitizeBacklogItem preserva quebras de linha do texto", () => {
  const item = sanitizeBacklogItem({
    id: ITEM_ID,
    text: "Comprar pão\n- leite\n- café",
    completed: false,
  });
  assert.equal(item.text, "Comprar pão\n- leite\n- café");
}],
  ["sanitizeBacklogItem guarda as subtarefas da pendência", () => {
  const item = sanitizeBacklogItem({
    id: ITEM_ID,
    text: "Festa",
    completed: false,
    subtasks: [{ id: SUB_ID, text: "Balões", completed: true }],
  });

  assert.equal(item.subtasks.length, 1);
  assert.equal(item.subtasks[0].text, "Balões");
}],
  ["mapDbBacklogRow lê as subtarefas do jsonb", () => {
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
}],
]);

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

const NOTE_ID = "3f4a1c62-9d5e-4c1a-8f2b-6a7c8d9e0f11";
const OTHER_ID = "8b7c6d5e-4f3a-4b2c-9d1e-0f1a2b3c4d5e";

testGroup("notes: resolveCompletedAt grava a data na primeira conclusão (+2)", [
  ["resolveCompletedAt grava a data na primeira conclusão", () => {
  const now = new Date("2026-11-17T14:32:00.000Z");
  assert.equal(
    resolveCompletedAt(true, undefined, now),
    "2026-11-17T14:32:00.000Z",
  );
}],
  ["resolveCompletedAt preserva a data de uma tarefa já concluída", () => {
  const previous = "2026-11-10T08:00:00.000Z";
  assert.equal(
    resolveCompletedAt(true, previous, new Date("2026-11-17T14:32:00.000Z")),
    previous,
  );
}],
  ["resolveCompletedAt apaga a data ao desmarcar", () => {
  assert.equal(
    resolveCompletedAt(false, "2026-11-10T08:00:00.000Z"),
    undefined,
  );
}],
]);

testGroup("notes: normalizeCompletedAt ignora valores inválidos (+2)", [
  ["normalizeCompletedAt ignora valores inválidos", () => {
  assert.equal(normalizeCompletedAt(undefined), undefined);
  assert.equal(normalizeCompletedAt(""), undefined);
  assert.equal(normalizeCompletedAt("ontem"), undefined);
  assert.equal(normalizeCompletedAt(123), undefined);
  assert.equal(
    normalizeCompletedAt("2026-11-17T14:32:00-03:00"),
    "2026-11-17T17:32:00.000Z",
  );
}],
  ["sanitizeNoteBlock só mantém completedAt em tarefa concluída", () => {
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
}],
  ["sanitizeBacklogItem só mantém completedAt em item concluído", () => {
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
}],
]);

testGroup("notes: mapDbNoteToNoteBlock lê completed_at do banco (+2)", [
  ["mapDbNoteToNoteBlock lê completed_at do banco", () => {
  const note = mapDbNoteToNoteBlock({
    id: NOTE_ID,
    text: "Tarefa",
    is_checkbox: true,
    completed: true,
    completed_at: "2026-11-17T14:32:00.000Z",
  });
  assert.equal(note.completedAt, "2026-11-17T14:32:00.000Z");
}],
  ["toDbRow envia completed_at e usa null ao desmarcar", () => {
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
}],
  ["toDbBacklogRow envia completed_at e usa null ao desmarcar", () => {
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
}],
]);

testGroup("notes: applyCompletion grava a data ao concluir e apaga ao desmarcar (+2)", [
  ["applyCompletion grava a data ao concluir e apaga ao desmarcar", () => {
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
}],
  ["applyCompletion preserva a data original ao remarcar", () => {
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
}],
  ["mover entre dia e pendências preserva o horário de conclusão", () => {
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
}],
]);
