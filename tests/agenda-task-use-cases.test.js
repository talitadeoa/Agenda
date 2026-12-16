import test from "node:test";
import assert from "node:assert/strict";

import {
  buildBacklogToNoteMove,
  buildBacklogToProjectMove,
  buildNoteToBacklogMove,
  buildPageToBacklogDrafts,
  buildProjectTaskToNoteDraft,
  findScheduledNoteForTask,
  shouldTrackCompletionTransition,
} from "../app/routes/agenda/application/use-cases/taskTransferUseCases.ts";
import {
  areAllRoutineTasksCompleted,
  partitionNotesByRoutine,
  removeRoutineLinkedNotes,
  updateRoutineLinkedNoteText,
} from "../app/routes/agenda/application/use-cases/routineNotesUseCases.ts";
import { lunationNoteId } from "../app/shared/utils/lunarUtils.ts";

test("buildBacklogToNoteMove returns null when item does not exist", () => {
  const result = buildBacklogToNoteMove(
    [{ id: "b1", text: "Item", completed: false }],
    "missing",
  );

  assert.equal(result, null);
});

test("buildBacklogToNoteMove returns note draft for existing backlog item", () => {
  const result = buildBacklogToNoteMove(
    [{ id: "b1", text: "Item", completed: true }],
    "b1",
  );

  assert.deepEqual(result, {
    text: "Item",
    completed: true,
    subtasks: [],
  });
});

test("buildNoteToBacklogMove returns null when note does not exist", () => {
  const result = buildNoteToBacklogMove(
    [{ id: "n1", text: "Item", completed: false, isCheckbox: true }],
    "missing",
  );

  assert.equal(result, null);
});

test("buildNoteToBacklogMove skips backlog insertion for blank text", () => {
  const result = buildNoteToBacklogMove(
    [{ id: "n1", text: "   ", completed: false, isCheckbox: true }],
    "n1",
  );

  assert.deepEqual(result, {
    shouldCreateBacklogItem: false,
    draft: null,
  });
});

test("buildNoteToBacklogMove creates backlog draft for non-empty note text", () => {
  const result = buildNoteToBacklogMove(
    [{ id: "n1", text: "Note text", completed: true, isCheckbox: true }],
    "n1",
  );

  assert.deepEqual(result, {
    shouldCreateBacklogItem: true,
    draft: {
      text: "Note text",
      completed: true,
      subtasks: [],
    },
  });
});

test("buildNoteToBacklogMove refuses the note written in a lunation", () => {
  const date = "2026-11-17";
  const notes = [
    {
      id: lunationNoteId(date),
      text: "Manifestação da lua nova",
      completed: false,
      isCheckbox: false,
    },
  ];

  assert.equal(
    buildNoteToBacklogMove(notes, lunationNoteId(date), { date }),
    null,
  );
});

test("buildNoteToBacklogMove still moves regular notes on the same day", () => {
  const date = "2026-11-17";
  const notes = [
    { id: "n1", text: "Comprar pão", completed: false, isCheckbox: false },
  ];

  assert.deepEqual(buildNoteToBacklogMove(notes, "n1", { date }), {
    shouldCreateBacklogItem: true,
    draft: { text: "Comprar pão", completed: false, subtasks: [] },
  });
});

test("removeRoutineLinkedNotes removes notes associated with routine id", () => {
  const result = removeRoutineLinkedNotes(
    [
      { id: "n1", text: "Routine", completed: false, isCheckbox: true, routineId: "r1" },
      { id: "n2", text: "Standalone", completed: false, isCheckbox: false },
      { id: "n3", text: "Other routine", completed: false, isCheckbox: true, routineId: "r2" },
    ],
    "r1",
  );

  assert.deepEqual(result.map((note) => note.id), ["n2", "n3"]);
});

test("updateRoutineLinkedNoteText updates only notes with matching routine id", () => {
  const result = updateRoutineLinkedNoteText(
    [
      { id: "n1", text: "Old", completed: false, isCheckbox: true, routineId: "r1" },
      { id: "n2", text: "Keep", completed: false, isCheckbox: true },
      { id: "n3", text: "Other", completed: false, isCheckbox: true, routineId: "r2" },
    ],
    "r1",
    "New text",
  );

  assert.deepEqual(result, [
    { id: "n1", text: "New text", completed: false, isCheckbox: true, routineId: "r1" },
    { id: "n2", text: "Keep", completed: false, isCheckbox: true },
    { id: "n3", text: "Other", completed: false, isCheckbox: true, routineId: "r2" },
  ]);
});

test("buildPageToBacklogDrafts splits sanitized page content into backlog drafts", () => {
  const content = "Comprar pão<br>Pagar luz<br>Estudar";
  assert.deepEqual(buildPageToBacklogDrafts(content), [
    { text: "Comprar pão", completed: false },
    { text: "Pagar luz", completed: false },
    { text: "Estudar", completed: false },
  ]);
});

test("buildPageToBacklogDrafts strips list markers, checkbox state and html, skipping blank lines", () => {
  const content =
    "- Item um<br><br>  <br><strong>Item</strong> dois<br>[x] Feito<br>[ ] A fazer<br>• Com marcador";

  assert.deepEqual(buildPageToBacklogDrafts(content), [
    { text: "Item um", completed: false },
    { text: "Item dois", completed: false },
    { text: "Feito", completed: true },
    { text: "A fazer", completed: false },
    { text: "Com marcador", completed: false },
  ]);
});

test("buildPageToBacklogDrafts decodes entities and returns empty array for empty content", () => {
  assert.deepEqual(buildPageToBacklogDrafts("A &amp; B"), [
    { text: "A & B", completed: false },
  ]);
  assert.deepEqual(buildPageToBacklogDrafts(""), []);
  assert.deepEqual(buildPageToBacklogDrafts("<br>   <br>"), []);
});

test("shouldTrackCompletionTransition only tracks false-to-true transition", () => {
  assert.equal(shouldTrackCompletionTransition(false, true), true);
  assert.equal(shouldTrackCompletionTransition(undefined, true), true);
  assert.equal(shouldTrackCompletionTransition(true, true), false);
  assert.equal(shouldTrackCompletionTransition(false, false), false);
  assert.equal(shouldTrackCompletionTransition(false, undefined), false);
});

test("partitionNotesByRoutine separates routine-linked notes from regular ones", () => {
  const regularA = { id: "n1", text: "Nota", completed: false, isCheckbox: false };
  const routineA = { id: "n2", text: "Academia", completed: false, isCheckbox: true, routineId: "r1" };
  const regularB = { id: "n3", text: "Tarefa", completed: true, isCheckbox: true };
  const routineB = { id: "n4", text: "Meditar", completed: true, isCheckbox: true, routineId: "r2" };

  const result = partitionNotesByRoutine([regularA, routineA, regularB, routineB]);

  assert.deepEqual(result.regularNotes, [regularA, regularB]);
  assert.deepEqual(result.routineNotes, [routineA, routineB]);
});

test("areAllRoutineTasksCompleted requires at least one routine task and all completed", () => {
  assert.equal(areAllRoutineTasksCompleted([]), false);
  assert.equal(
    areAllRoutineTasksCompleted([
      { id: "n1", text: "Nota", completed: false, isCheckbox: false, routineId: "r1" },
    ]),
    false,
  );
  assert.equal(
    areAllRoutineTasksCompleted([
      { id: "n1", text: "Academia", completed: true, isCheckbox: true, routineId: "r1" },
      { id: "n2", text: "Meditar", completed: false, isCheckbox: true, routineId: "r2" },
    ]),
    false,
  );
  assert.equal(
    areAllRoutineTasksCompleted([
      { id: "n1", text: "Academia", completed: true, isCheckbox: true, routineId: "r1" },
      { id: "n2", text: "Meditar", completed: true, isCheckbox: true, routineId: "r2" },
      { id: "child", text: "Alongar", completed: false, isCheckbox: true, routineId: "r1", parentId: "n1" },
    ]),
    true,
  );
});

test("partitionNotesByRoutine returns empty groups for empty input", () => {
  const result = partitionNotesByRoutine([]);

  assert.deepEqual(result.regularNotes, []);
  assert.deepEqual(result.routineNotes, []);
});

test("buildNoteToBacklogMove leva as subtarefas junto", () => {
  const notes = [
    { id: "n1", text: "Festa", completed: false, isCheckbox: true },
    { id: "c1", text: "Balões", completed: true, parentId: "n1" },
    { id: "c2", text: "Bolo", completed: false, parentId: "n1" },
    { id: "other", text: "Outra", completed: false, isCheckbox: true },
  ];

  const plan = buildNoteToBacklogMove(notes, "n1");

  assert.deepEqual(plan.draft.subtasks, [
    { id: "c1", text: "Balões", completed: true },
    { id: "c2", text: "Bolo", completed: false },
  ]);
});

test("buildBacklogToNoteMove devolve as subtarefas da pendência", () => {
  const backlog = [
    {
      id: "b1",
      text: "Festa",
      completed: false,
      subtasks: [{ id: "s1", text: "Balões", completed: true }],
    },
  ];

  const plan = buildBacklogToNoteMove(backlog, "b1");

  assert.deepEqual(plan.subtasks, [
    { id: "s1", text: "Balões", completed: true },
  ]);
});

test("buildBacklogToProjectMove leva a pendência para o fim do projeto aberto", () => {
  const backlog = [
    { id: "b1", text: "Solta", completed: false },
    { id: "p1", text: "Tarefa 1", completed: false, projectId: "proj-1", order: 0 },
    { id: "p2", text: "Tarefa 2", completed: false, projectId: "proj-1", order: 2 },
    { id: "other", text: "Outro projeto", completed: false, projectId: "proj-2", order: 9 },
  ];

  assert.deepEqual(buildBacklogToProjectMove(backlog, "b1", "proj-1"), {
    projectId: "proj-1",
    order: 3,
  });
});

test("buildBacklogToProjectMove começa em 0 em projeto vazio e ignora sem projeto", () => {
  const backlog = [{ id: "b1", text: "Solta", completed: false }];

  assert.deepEqual(buildBacklogToProjectMove(backlog, "b1", "proj-1"), {
    projectId: "proj-1",
    order: 0,
  });
  assert.equal(buildBacklogToProjectMove(backlog, "b1", null), null);
  assert.equal(buildBacklogToProjectMove(backlog, "missing", "proj-1"), null);
});

test("buildProjectTaskToNoteDraft cria rascunho vinculado ao projeto e à tarefa", () => {
  const draft = buildProjectTaskToNoteDraft(
    [
      {
        id: "b1",
        text: "Comprar tinta",
        completed: false,
        projectId: "11111111-1111-4111-8111-111111111111",
        subtasks: [{ id: "s1", text: "Escolher cor", completed: false }],
      },
    ],
    "b1",
  );

  assert.deepEqual(draft, {
    text: "Comprar tinta",
    completed: false,
    subtasks: [{ id: "s1", text: "Escolher cor", completed: false }],
    projectId: "11111111-1111-4111-8111-111111111111",
    sourceId: "b1",
  });
});

test("buildProjectTaskToNoteDraft ignora pendência solta e id inexistente", () => {
  assert.equal(
    buildProjectTaskToNoteDraft(
      [{ id: "b1", text: "Solta", completed: false }],
      "b1",
    ),
    null,
  );
  assert.equal(buildProjectTaskToNoteDraft([], "missing"), null);
});

test("findScheduledNoteForTask acha a nota já agendada pelo sourceId", () => {
  const notes = [
    { id: "n1", text: "Outra", isCheckbox: true, completed: false },
    { id: "n2", text: "Tarefa", isCheckbox: true, completed: false, sourceId: "b1" },
  ];
  assert.equal(findScheduledNoteForTask(notes, "b1")?.id, "n2");
  assert.equal(findScheduledNoteForTask(notes, "b2"), null);
});
