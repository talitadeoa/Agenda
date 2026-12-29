import test from "node:test";
import assert from "node:assert/strict";

import { notesReducer } from "../app/features/notes/store/reducer.ts";
import { notesActions } from "../app/features/notes/store/actions.ts";
import { initialNotesState } from "../app/features/notes/store/state.ts";
import { selectExpandedNoteIds, selectNoteProgress } from "../app/features/notes/store/selectors.ts";

import { backlogReducer } from "../app/features/backlog/store/reducer.ts";
import { backlogActions } from "../app/features/backlog/store/actions.ts";
import { initialBacklogState } from "../app/features/backlog/store/state.ts";
import { selectCompletedBacklogCount } from "../app/features/backlog/store/selectors.ts";

import { pagesReducer } from "../app/features/pages/store/reducer.ts";
import { pagesActions } from "../app/features/pages/store/actions.ts";
import { initialPagesState } from "../app/features/pages/store/state.ts";

import { routinesReducer } from "../app/features/routines/store/reducer.ts";
import { routinesActions } from "../app/features/routines/store/actions.ts";
import { initialRoutinesState } from "../app/features/routines/store/state.ts";

import { calendarReducer } from "../app/features/calendar/store/reducer.ts";
import { calendarActions } from "../app/features/calendar/store/actions.ts";
import { initialCalendarState } from "../app/features/calendar/store/state.ts";
import { selectLunarData } from "../app/features/calendar/store/selectors.ts";

import { settingsReducer } from "../app/features/settings/store/reducer.ts";
import { settingsActions } from "../app/features/settings/store/actions.ts";
import { initialSettingsState } from "../app/features/settings/store/state.ts";
import { selectTheme } from "../app/features/settings/store/selectors.ts";

import { mobileReducer } from "../app/features/mobile/store/reducer.ts";
import { mobileActions } from "../app/features/mobile/store/actions.ts";
import { initialMobileState } from "../app/features/mobile/store/state.ts";

import { interactionReducer } from "../app/features/interaction/store/reducer.ts";
import { interactionActions } from "../app/features/interaction/store/actions.ts";
import { initialInteractionState } from "../app/features/interaction/store/state.ts";
import { selectActiveSurface } from "../app/features/interaction/store/selectors.ts";

test("notes reducer applies actions and progress selector counts checkbox completion", () => {
  const notes = [
    { id: "n1", text: "A", isCheckbox: true, completed: false },
    { id: "n2", text: "B", isCheckbox: false, completed: false },
    { id: "n3", text: "C", isCheckbox: true, completed: true },
  ];

  const afterSet = notesReducer(initialNotesState, notesActions.setNotes(notes));
  const afterFocus = notesReducer(afterSet, notesActions.setFocusedNoteId("n3"));
  const afterLoaded = notesReducer(afterFocus, notesActions.setLoaded(true));

  assert.equal(afterLoaded.notes.length, 3);
  assert.equal(afterLoaded.focusedNoteId, "n3");
  assert.equal(afterLoaded.isLoaded, true);
  assert.deepEqual(selectNoteProgress(afterLoaded), { completed: 1, total: 2 });
});

test("notes reducer returns same state object for unknown action", () => {
  const state = initialNotesState;
  const next = notesReducer(state, { type: "unknown/action" });
  assert.equal(next, state);
});

test("notes reducer toggles/expands/sets expanded ids", () => {
  let state = initialNotesState;

  state = notesReducer(state, notesActions.toggleExpanded("p1"));
  assert.deepEqual(selectExpandedNoteIds(state), ["p1"]);

  state = notesReducer(state, notesActions.toggleExpanded("p1"));
  assert.deepEqual(selectExpandedNoteIds(state), []);

  state = notesReducer(state, notesActions.expand("p2"));
  state = notesReducer(state, notesActions.expand("p2")); // idempotente
  assert.deepEqual(selectExpandedNoteIds(state), ["p2"]);

  state = notesReducer(state, notesActions.setExpanded(["p3"]));
  assert.deepEqual(selectExpandedNoteIds(state), ["p3"]);
});

test("backlog reducer sets list/loading/focus and selector counts completed", () => {
  const backlog = [
    { id: "b1", text: "One", completed: false },
    { id: "b2", text: "Two", completed: true },
  ];

  const afterSet = backlogReducer(initialBacklogState, backlogActions.setBacklog(backlog));
  const afterLoaded = backlogReducer(afterSet, backlogActions.setLoaded(true));
  const afterFocus = backlogReducer(afterLoaded, backlogActions.setFocusedBacklogId("b2"));

  assert.equal(afterFocus.backlog.length, 2);
  assert.equal(afterFocus.isLoaded, true);
  assert.equal(afterFocus.focusedBacklogId, "b2");
  assert.equal(selectCompletedBacklogCount(afterFocus), 1);
});

test("pages reducer updates pages, selected id and loading flag", () => {
  const pages = [
    {
      id: "p1",
      title: "Page 1",
      content: "",
      createdAt: "2026-02-21T00:00:00.000Z",
      updatedAt: "2026-02-21T00:00:00.000Z",
    },
  ];

  let state = pagesReducer(initialPagesState, pagesActions.setPages(pages));
  state = pagesReducer(state, pagesActions.setSelectedPageId("p1"));
  state = pagesReducer(state, pagesActions.setLoading(false));

  assert.equal(state.pages.length, 1);
  assert.equal(state.selectedPageId, "p1");
  assert.equal(state.loading, false);
});

test("pages reducer supports replacing full state atomically", () => {
  const replacement = {
    pages: [
      {
        id: "p2",
        title: "Page 2",
        content: "Body",
        createdAt: "2026-02-22T00:00:00.000Z",
        updatedAt: "2026-02-22T00:00:00.000Z",
      },
    ],
    selectedPageId: "p2",
    loading: false,
  };

  const state = pagesReducer(
    initialPagesState,
    pagesActions.replaceState(replacement),
  );

  assert.deepEqual(state, replacement);
});

test("routines reducer replaces routines list", () => {
  const routines = [{ id: "r1", text: "Routine", type: "daily" }];
  const state = routinesReducer(initialRoutinesState, routinesActions.setRoutines(routines));
  assert.deepEqual(state.routines, routines);
});

test("calendar reducer merges data and supports reset", () => {
  const dayA = { date: "2026-02-21", phase: "full" };
  const dayB = { date: "2026-02-22", phase: "new" };

  let state = calendarReducer(
    initialCalendarState,
    calendarActions.setLunarData({ "2026-02-21": dayA }),
  );
  state = calendarReducer(state, calendarActions.mergeLunarData({ "2026-02-22": dayB }));

  assert.deepEqual(selectLunarData(state), {
    "2026-02-21": dayA,
    "2026-02-22": dayB,
  });

  const reset = calendarReducer(state, calendarActions.reset());
  assert.deepEqual(reset, initialCalendarState);
});

test("calendar reducer merges only missing lunar dates", () => {
  const existingDay = { date: "2026-02-21", phase: "full" };
  const replacementForExisting = { date: "2026-02-21", phase: "new" };
  const missingDay = { date: "2026-02-23", phase: "waning" };

  const state = calendarReducer(
    { lunarData: { "2026-02-21": existingDay } },
    calendarActions.mergeMissingLunarData({
      "2026-02-21": replacementForExisting,
      "2026-02-23": missingDay,
    }),
  );

  assert.deepEqual(state.lunarData, {
    "2026-02-21": existingDay,
    "2026-02-23": missingDay,
  });
});

test("settings não guardam orientação da barra: vertical é sempre a única", () => {
  assert.equal("barOrientation" in initialSettingsState, false);
});

test("settings reducer updates theme and selector reflects it", () => {
  const state = settingsReducer(
    initialSettingsState,
    settingsActions.setTheme("midnight"),
  );
  assert.equal(selectTheme(state), "midnight");
});

test("padrões quando não há preferência salva: Cristal e checkbox Negrito", () => {
  assert.equal(initialSettingsState.theme, "crystal");
  assert.equal(initialSettingsState.checkboxStyle, "bold");
});

test("settings reducer supports patching multiple fields", () => {
  const patched = settingsReducer(
    initialSettingsState,
    settingsActions.patchState({
      theme: "midnight",
      primaryView: "calendar",
    }),
  );

  assert.equal(patched.theme, "midnight");
  assert.equal(patched.primaryView, "calendar");
  assert.equal(patched.checkboxStyle, initialSettingsState.checkboxStyle);
});

test("mobile reducer stores only auxiliary mobile UI flags and reset returns initial state", () => {
  assert.equal(Object.hasOwn(initialMobileState, "activeSheet"), false);

  let next = mobileReducer(
    initialMobileState,
    mobileActions.setMobileBacklogRatio(0.62),
  );
  next = mobileReducer(next, mobileActions.setSwipedPageId("page-42"));
  next = mobileReducer(next, mobileActions.setPageToDelete("page-99"));

  assert.equal(next.mobileBacklogRatio, 0.62);
  assert.equal(next.swipedPageId, "page-42");
  assert.equal(next.pageToDelete, "page-99");
  assert.equal(Object.hasOwn(next, "activeSheet"), false);
  assert.equal(next.mobileWeekLayout, "time-blocking");

  const reset = mobileReducer(next, mobileActions.reset());
  assert.deepEqual(reset, initialMobileState);
});

test("mobile week layout starts on the time blocking grid and can switch to the list", () => {
  assert.equal(initialMobileState.mobileWeekLayout, "time-blocking");

  const list = mobileReducer(
    initialMobileState,
    mobileActions.setMobileWeekLayout("list"),
  );
  assert.equal(list.mobileWeekLayout, "list");

  const backToGrid = mobileReducer(
    list,
    mobileActions.setMobileWeekLayout("time-blocking"),
  );
  assert.equal(backToGrid.mobileWeekLayout, "time-blocking");
});

test("interaction reducer centralizes surface transitions", () => {
  let state = initialInteractionState;

  state = interactionReducer(state, interactionActions.openSurface("menu"));
  assert.equal(selectActiveSurface(state), "menu");

  state = interactionReducer(state, interactionActions.openSurface("pages"));
  assert.equal(selectActiveSurface(state), "pages");

  state = interactionReducer(state, interactionActions.toggleSurface("pages"));
  assert.equal(selectActiveSurface(state), null);

  state = interactionReducer(state, interactionActions.toggleSurface("calendar"));
  assert.equal(selectActiveSurface(state), "calendar");

  state = interactionReducer(state, interactionActions.closeSurface("calendar"));
  assert.equal(selectActiveSurface(state), null);

  state = interactionReducer(state, interactionActions.openSurface("backlog"));
  state = interactionReducer(state, interactionActions.closeSurface("menu"));
  assert.equal(selectActiveSurface(state), "backlog");

  state = interactionReducer(state, interactionActions.resetSurfaceState());
  assert.equal(selectActiveSurface(state), null);
});

test("interaction reducer keeps the surface underneath the backlog and restores it", () => {
  let state = initialInteractionState;

  state = interactionReducer(state, interactionActions.openSurface("week"));
  assert.equal(selectActiveSurface(state), "week");
  assert.equal(state.previousSurface, null);

  state = interactionReducer(state, interactionActions.openSurface("backlog"));
  assert.equal(selectActiveSurface(state), "backlog");
  assert.equal(state.previousSurface, "week");

  // Closing the backlog returns to the sheet it was opened over.
  state = interactionReducer(state, interactionActions.closeSurface("backlog"));
  assert.equal(selectActiveSurface(state), "week");
  assert.equal(state.previousSurface, null);

  // Opened over the notes view there is nothing to restore.
  state = interactionReducer(state, interactionActions.setActiveSurface(null));
  assert.equal(selectActiveSurface(state), null);
  state = interactionReducer(state, interactionActions.openSurface("backlog"));
  assert.equal(state.previousSurface, null);
  state = interactionReducer(state, interactionActions.closeSurface("backlog"));
  assert.equal(selectActiveSurface(state), null);
});
