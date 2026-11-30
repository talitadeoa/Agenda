import test from "node:test";
import assert from "node:assert/strict";

import {
  applyCompletion,
  collectDescendantIds,
  groupNotesByParent,
  resolveChildInsertIndex,
  resolveCollapsedParentId,
  resolveIndentParent,
} from "../app/features/notes/domain/subtasks.ts";

function note(overrides = {}) {
  return {
    id: "n1",
    text: "Task",
    isCheckbox: true,
    completed: false,
    ...overrides,
  };
}

test("groupNotesByParent separates roots and direct children", () => {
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
});

test("resolveIndentParent returns the nearest previous root checkbox task", () => {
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
});

test("resolveChildInsertIndex inserts right after the last existing child", () => {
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
});

test("applyCompletion changes only the target note and never the parent", () => {
  const notes = [
    note({ id: "parent" }),
    note({ id: "c1", parentId: "parent", completed: false }),
    note({ id: "c2", parentId: "parent", completed: false }),
  ];

  const next = applyCompletion(notes, "c1", true);

  assert.equal(next.find((n) => n.id === "c1").completed, true);
  assert.equal(next.find((n) => n.id === "c2").completed, false);
  assert.equal(next.find((n) => n.id === "parent").completed, false);
});

test("collectDescendantIds collects recursively", () => {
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
});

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
