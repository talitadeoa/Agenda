import test from "node:test";
import assert from "node:assert/strict";

import { read } from "./helpers/source.js";
import {
  FEATURE_PROVIDER_DEPENDENCIES,
  FEATURE_PROVIDER_ORDER,
  areProviderDependenciesSatisfied,
} from "../app/features/providers/composition.ts";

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

import {
  featureRuntimeActions,
  featureRuntimeReducer,
  initialFeatureRuntimeState,
} from "../app/features/providers/runtimeState.ts";
import { assertFeatureRuntimeContext } from "../app/features/providers/FeatureRuntime.tsx";
import { testGroup } from "./helpers/test.js";

testGroup("feature-stores: notes reducer applies actions and progress selector counts checkbox completion (+2)", [
  ["notes reducer applies actions and progress selector counts checkbox completion", () => {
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
}],
  ["notes reducer returns same state object for unknown action", () => {
  const state = initialNotesState;
  const next = notesReducer(state, { type: "unknown/action" });
  assert.equal(next, state);
}],
  ["notes reducer toggles/expands/sets expanded ids", () => {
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
}],
]);

testGroup("feature-stores: backlog reducer sets list/loading/focus and selector counts completed (+2)", [
  ["backlog reducer sets list/loading/focus and selector counts completed", () => {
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
}],
  ["pages reducer updates pages, selected id and loading flag", () => {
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
}],
  ["pages reducer supports replacing full state atomically", () => {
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
}],
]);

testGroup("feature-stores: calendar reducer merges data and supports reset (+2)", [
  ["calendar reducer merges data and supports reset", () => {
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
}],
  ["calendar reducer merges only missing lunar dates", () => {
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
}],
  ["settings não guardam orientação da barra: vertical é sempre a única", () => {
  assert.equal("barOrientation" in initialSettingsState, false);
}],
]);

testGroup("feature-stores: settings reducer updates theme and selector reflects it (+2)", [
  ["settings reducer updates theme and selector reflects it", () => {
  const state = settingsReducer(
    initialSettingsState,
    settingsActions.setTheme("midnight"),
  );
  assert.equal(selectTheme(state), "midnight");
}],
  ["padrões quando não há preferência salva: Cristal e checkbox Negrito", () => {
  assert.equal(initialSettingsState.theme, "crystal");
  assert.equal(initialSettingsState.checkboxStyle, "bold");
}],
  ["settings reducer supports patching multiple fields", () => {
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
}],
]);

testGroup("feature-stores: mobile reducer stores only auxiliary mobile UI flags and reset returns initial state (+2)", [
  ["mobile reducer stores only auxiliary mobile UI flags and reset returns initial state", () => {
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
}],
  ["mobile week layout starts on the time blocking grid and can switch to the list", () => {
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
}],
  ["interaction reducer centralizes surface transitions", () => {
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
}],
]);

testGroup("feature-stores: interaction reducer keeps the surface underneath the backlog and restores it (+2)", [
  ["interaction reducer keeps the surface underneath the backlog and restores it", () => {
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
}],
  ["feature runtime reducer stores latest feedback message", () => {
  const state = featureRuntimeReducer(
    initialFeatureRuntimeState,
    featureRuntimeActions.notify({
      level: "error",
      message: "Falha ao importar",
    }),
  );

  assert.equal(state.feedback?.level, "error");
  assert.equal(state.feedback?.message, "Falha ao importar");
  assert.equal(typeof state.feedback?.id, "number");
}],
  ["feature runtime reducer dismisses feedback", () => {
  const withFeedback = featureRuntimeReducer(
    initialFeatureRuntimeState,
    featureRuntimeActions.notify({
      level: "success",
      message: "OK",
    }),
  );

  const dismissed = featureRuntimeReducer(
    withFeedback,
    featureRuntimeActions.dismissFeedback(),
  );

  assert.equal(dismissed.feedback, null);
}],
]);

testGroup("feature-stores: feature runtime reducer increments refresh token (+1)", [
  ["feature runtime reducer increments refresh token", () => {
  const next = featureRuntimeReducer(
    initialFeatureRuntimeState,
    featureRuntimeActions.requestRefresh(),
  );

  assert.equal(next.refreshToken, initialFeatureRuntimeState.refreshToken + 1);
}],
  ["assertFeatureRuntimeContext throws when context is missing", () => {
  assert.throws(
    () => assertFeatureRuntimeContext(undefined),
    /FeatureRuntime hooks must be used within FeatureRuntimeProvider/,
  );
}],
]);


const PROVIDER_COMPONENTS = {
  "ui-settings": "UiSettingsProvider",
  "day-mood": "DayMoodProvider",
  mobile: "MobileProvider",
  calendar: "CalendarProvider",
  routines: "RoutinesProvider",
  backlog: "BacklogProvider",
  pages: "PagesProvider",
  projects: "ProjectsProvider",
  notes: "NotesFeatureProvider",
  celebration: "CelebrationProvider",
};

function featureProvidersSource() {
  return read("app/features/providers/FeatureProviders.tsx");
}

function functionBody(source, name) {
  const start = source.indexOf(`function ${name}(`);
  assert.notEqual(start, -1, `${name} deve existir em FeatureProviders.tsx`);
  const paramsEnd = source.indexOf(") {", start);
  assert.notEqual(paramsEnd, -1, `${name} sem corpo de funcao reconhecido`);
  const open = paramsEnd + 2;
  let depth = 0;
  for (let index = open; index < source.length; index++) {
    if (source[index] === "{") depth++;
    if (source[index] === "}") {
      depth--;
      if (depth === 0) return source.slice(open, index + 1);
    }
  }
  throw new Error(`fechamento de ${name} nao encontrado`);
}

function providerComponentsIn(body) {
  return [...body.matchAll(/<([A-Z][A-Za-z0-9]*Provider)\b/g)].map((match) => match[1]);
}

testGroup("feature-stores: every declared provider is actually mounted in FeatureProviders.tsx (+1)", [
  ["every declared provider is actually mounted in FeatureProviders.tsx", () => {
  const source = featureProvidersSource();

  for (const provider of FEATURE_PROVIDER_ORDER) {
    const component = PROVIDER_COMPONENTS[provider];
    assert.ok(component, `mapeie ${provider} para o componente montado`);
    assert.match(
      source,
      new RegExp(`<${component}[\\s>]`),
      `${provider} declarado em composition.ts mas ${component} nao esta montado`,
    );
  }
}],
  ["provider nesting order in the JSX tree matches composition.ts", () => {
  const source = featureProvidersSource();
  const componentToProvider = Object.fromEntries(
    Object.entries(PROVIDER_COMPONENTS).map(([provider, component]) => [component, provider]),
  );
  const toProviders = (body) =>
    providerComponentsIn(body).map((component) => {
      const provider = componentToProvider[component];
      assert.ok(provider, `componente inesperado na composicao: ${component}`);
      return provider;
    });

  const uiOrder = toProviders(functionBody(source, "UiFeatureProviders"));
  const refreshOrder = toProviders(functionBody(source, "RefreshableDomainDataProviders"));
  const agendaOrder = toProviders(functionBody(source, "AgendaFeatureProviders"));

  const treeBody = functionBody(source, "FeatureProviderTree");
  const treeOrder = [
    "<UiFeatureProviders>",
    "<CalendarProvider",
    "<RefreshableDomainDataProviders",
    "<AgendaFeatureProviders>",
  ].map((marker) => treeBody.indexOf(marker));
  assert.ok(treeOrder.every((index) => index >= 0), "FeatureProviderTree deve montar os grupos");
  assert.deepEqual([...treeOrder].sort((a, b) => a - b), treeOrder);

  assert.deepEqual(
    [...uiOrder, "calendar", ...refreshOrder, ...agendaOrder],
    [...FEATURE_PROVIDER_ORDER],
  );
}],
]);
