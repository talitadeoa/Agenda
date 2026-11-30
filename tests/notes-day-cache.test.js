import test from "node:test";
import assert from "node:assert/strict";

import {
  isDayNotesReady,
  resolveDayNotesLoaded,
  resolveVisibleDayNotes,
} from "../app/features/notes/domain/dayNotesCache.ts";
import { notesReducer } from "../app/features/notes/store/reducer.ts";
import { notesActions } from "../app/features/notes/store/actions.ts";
import { initialNotesState } from "../app/features/notes/store/state.ts";
import { selectNotesDate } from "../app/features/notes/store/selectors.ts";

function note(id, text = "Tarefa") {
  return { id, text, isCheckbox: true, completed: false };
}

test("resolveVisibleDayNotes keeps the loaded notes when the state belongs to the current day", () => {
  const stateNotes = [note("n1")];

  const visible = resolveVisibleDayNotes({
    stateDate: "2026-02-21",
    stateNotes,
    currentDate: "2026-02-21",
    cachedNotes: [note("cached")],
  });

  assert.deepEqual(visible.map((item) => item.id), ["n1"]);
});

test("resolveVisibleDayNotes never renders the previous day's notes for the new day", () => {
  const visible = resolveVisibleDayNotes({
    stateDate: "2026-02-20",
    stateNotes: [note("ontem")],
    currentDate: "2026-02-21",
  });

  assert.deepEqual(visible, []);
});

test("resolveVisibleDayNotes uses the cached notes of the new day when available", () => {
  const visible = resolveVisibleDayNotes({
    stateDate: "2026-02-20",
    stateNotes: [note("ontem")],
    currentDate: "2026-02-21",
    cachedNotes: [note("hoje")],
  });

  assert.deepEqual(visible.map((item) => item.id), ["hoje"]);
});

test("resolveDayNotesLoaded is false while a day without cache is loading", () => {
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
});

test("notes reducer tags the notes with the day they belong to", () => {
  const state = notesReducer(
    initialNotesState,
    notesActions.setNotesForDate("2026-02-21", [note("n1")]),
  );

  assert.equal(selectNotesDate(state), "2026-02-21");
  assert.deepEqual(state.notes.map((item) => item.id), ["n1"]);
});

test("notes reducer keeps the day when only the notes list changes", () => {
  const withDate = notesReducer(
    initialNotesState,
    notesActions.setNotesForDate("2026-02-21", [note("n1")]),
  );
  const updated = notesReducer(withDate, notesActions.setNotes([note("n2")]));

  assert.equal(selectNotesDate(updated), "2026-02-21");
  assert.deepEqual(updated.notes.map((item) => item.id), ["n2"]);
});

test("isDayNotesReady blocks writes until the selected day is the loaded one", () => {
  assert.equal(
    isDayNotesReady({ stateDate: "2026-02-20", currentDate: "2026-02-21" }),
    false,
  );
  assert.equal(
    isDayNotesReady({ stateDate: "2026-02-21", currentDate: "2026-02-21" }),
    true,
  );
  assert.equal(isDayNotesReady({ stateDate: null, currentDate: "2026-02-21" }), false);
});
