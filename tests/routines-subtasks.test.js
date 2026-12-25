import test from "node:test";
import assert from "node:assert/strict";

import { readFileSync } from "node:fs";
import path from "node:path";

import { sanitizeRoutine } from "../app/shared/utils/validation.ts";
import { normalizeRoutineForType } from "../app/features/routines/store/routineNormalization.ts";
import {
  resolveIncomingRoutineSubtasks,
  routineSubtasksSignature,
} from "../app/features/routines/domain/routineSubtasks.ts";
import { mapDbRoutineRow, toDbRoutineRow } from "../app/api/routines.ts";
import { updateRoutineLinkedNoteText } from "../app/routes/agenda/application/use-cases/routineNotesUseCases.ts";
import {
  buildRoutineNotes,
  syncRoutineNotesForDate,
  syncRoutineTemplateNotes,
} from "../app/features/notes/domain/routineGeneration.ts";

const ROUTINE_ID = "d0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11";
const SUBTASK_ID = "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11";
const USER_ID = "e0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11";

// computeStats pulls in astronomy-engine, which does not load under this test
// runner. Load it lazily and skip the stats assertions when unavailable.
async function loadComputeStats() {
  try {
    return await import("../app/features/stats/domain/computeStats.ts");
  } catch {
    return null;
  }
}

test("sanitizeRoutine keeps valid subtasks and drops empty ones", () => {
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
});

test("sanitizeRoutine omits subtasks when none are valid", () => {
  const routine = sanitizeRoutine({ type: "daily", text: "x" });
  assert.equal(routine.subtasks, undefined);
});

test("normalizeRoutineForType preserves subtasks", () => {
  const normalized = normalizeRoutineForType({
    id: ROUTINE_ID,
    text: "Academia",
    type: "weekly",
    days: [1],
    weekInterval: 2,
    subtasks: [{ id: SUBTASK_ID, text: "Alongar" }],
  });

  assert.deepEqual(normalized.subtasks, [{ id: SUBTASK_ID, text: "Alongar" }]);
});

test("mapDbRoutineRow reads subtasks from the row", () => {
  const routine = mapDbRoutineRow({
    id: ROUTINE_ID,
    text: "Academia",
    type: "daily",
    frequency_config: { days: [1] },
    subtasks: [{ id: SUBTASK_ID, text: "Alongar" }],
  });

  assert.deepEqual(routine.subtasks, [{ id: SUBTASK_ID, text: "Alongar" }]);
});

test("toDbRoutineRow writes subtasks", () => {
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
});

const DAY = "2026-11-27";
const OTHER_DAY = "2026-11-28";

test("buildRoutineNotes expands a routine into a parent plus subtasks", () => {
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
});

test("buildRoutineNotes returns a single parent when the routine has no subtasks", () => {
  const notes = buildRoutineNotes(
    { id: ROUTINE_ID, text: "Academia", type: "daily" },
    DAY,
  );

  assert.equal(notes.length, 1);
  assert.equal(notes[0].parentId, undefined);
});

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

test("syncRoutineTemplateNotes adds missing subtasks to an existing occurrence", () => {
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
});

test("syncRoutineTemplateNotes removes subtasks that left the template", () => {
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
});

test("syncRoutineTemplateNotes is a no-op when the occurrence is in sync", () => {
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
});

test("syncRoutineTemplateNotes removes all children when the template has none", () => {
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
});

test("syncRoutineTemplateNotes appends the whole group when the parent is missing", () => {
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
});

test("syncRoutineTemplateNotes orders subtasks like the template", () => {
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
});

test("syncRoutineNotesForDate syncs several routines of the same day", () => {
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
});

test("syncRoutineNotesForDate is a no-op when every routine is in sync", () => {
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
});

test("computeRoutineStats counts only parent occurrences", async (t) => {
  const mod = await loadComputeStats();
  if (!mod) {
    t.skip("computeStats indisponível neste ambiente");
    return;
  }

  const routines = [{ id: ROUTINE_ID, text: "Academia", type: "daily", days: [1, 2, 3, 4, 5] }];
  const notes = [
    {
      id: "p",
      date: "2026-02-02",
      text: "Academia",
      isCheckbox: true,
      completed: true,
      routineId: ROUTINE_ID,
      parentId: null,
    },
    {
      id: "c",
      date: "2026-02-02",
      text: "sub",
      isCheckbox: true,
      completed: true,
      routineId: ROUTINE_ID,
      parentId: "p",
    },
  ];

  const stats = mod.computeRoutineStats(notes, routines, "2026-02-02", "2026-02-02");
  assert.equal(stats[0].completed, 1);
});

test("computeRoutineWeekdayByRoutine ignores child notes", async (t) => {
  const mod = await loadComputeStats();
  if (!mod) {
    t.skip("computeStats indisponível neste ambiente");
    return;
  }

  const routines = [{ id: ROUTINE_ID, text: "Academia", type: "daily", days: [1, 2, 3, 4, 5] }];
  const notes = [
    {
      id: "p",
      date: "2026-02-02",
      text: "Academia",
      isCheckbox: true,
      completed: true,
      routineId: ROUTINE_ID,
      parentId: null,
    },
    {
      id: "c",
      date: "2026-02-02",
      text: "sub",
      isCheckbox: true,
      completed: true,
      routineId: ROUTINE_ID,
      parentId: "p",
    },
  ];

  const series = mod.computeRoutineWeekdayByRoutine(notes, routines);
  assert.equal(series[0].total, 1);
});

test("resolveIncomingRoutineSubtasks adota subtarefas externas quando mudam", () => {
  const incoming = [{ id: SUBTASK_ID, text: "Alongar" }];
  const adopted = resolveIncomingRoutineSubtasks({
    incoming,
    local: [],
    lastEmittedSignature: null,
  });

  assert.deepEqual(adopted, incoming);
  assert.notEqual(adopted, incoming);
});

test("resolveIncomingRoutineSubtasks ignora o eco da própria emissão", () => {
  const emitted = [{ id: SUBTASK_ID, text: "Alongar" }];
  const result = resolveIncomingRoutineSubtasks({
    incoming: emitted,
    local: [{ id: SUBTASK_ID, text: "Alongar" }, { id: "empty", text: "" }],
    lastEmittedSignature: routineSubtasksSignature(emitted),
  });

  assert.equal(result, null);
});

test("resolveIncomingRoutineSubtasks não re-renderiza quando o conteúdo é igual", () => {
  const subtasks = [{ id: SUBTASK_ID, text: "Alongar" }];
  const result = resolveIncomingRoutineSubtasks({
    incoming: subtasks.map((item) => ({ ...item })),
    local: subtasks,
    lastEmittedSignature: null,
  });

  assert.equal(result, null);
});

test("RoutineRow sincroniza subtarefas quando a rotina chega depois de abrir", () => {
  const row = readFileSync(
    path.resolve(process.cwd(), "app/components/RoutineRow/RoutineRow.tsx"),
    "utf8",
  );

  assert.match(row, /\[routine\.id, routine\.subtasks\]/);
  assert.equal(row.includes("resolveIncomingRoutineSubtasks"), true);
  assert.equal(row.includes("lastEmittedSubtasksRef"), true);
});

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
