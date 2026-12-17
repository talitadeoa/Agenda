import test from "node:test";
import assert from "node:assert/strict";

import {
  overlayLiveDayNotes,
  selectLiveDayNotes,
} from "../app/features/notes/domain/liveDayNotes.ts";

function note(overrides = {}) {
  return {
    id: "n1",
    text: "Tarefa",
    isCheckbox: true,
    completed: false,
    ...overrides,
  };
}

test("selectLiveDayNotes drops empty notes and routines when excluded", () => {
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
});

test("selectLiveDayNotes mantém rascunho vazio visível depois que o foco sai", () => {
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
});

test("overlayLiveDayNotes keeps cached data while the day is still loading", () => {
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
});

test("overlayLiveDayNotes replaces the current day once it is loaded", () => {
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
});

test("overlayLiveDayNotes does not create an empty entry for an unloaded empty day", () => {
  const cached = { "2026-02-20": [note({ id: "cached-20" })] };

  const result = overlayLiveDayNotes({
    notesByDate: cached,
    currentDateStr: "2026-02-22",
    liveNotes: [],
    liveNotesLoaded: true,
  });

  assert.equal(result, cached);
  assert.equal("2026-02-22" in result, false);
});

test("overlayLiveDayNotes leaves an empty loaded day untouched", () => {
  const cached = {};

  const result = overlayLiveDayNotes({
    notesByDate: cached,
    currentDateStr: "2026-02-22",
    liveNotes: [],
    liveNotesLoaded: true,
  });

  assert.equal(result, cached);
});
