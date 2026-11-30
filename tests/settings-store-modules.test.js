import test from "node:test";
import assert from "node:assert/strict";

import {
  resolveStoredThemeState,
  resolveStoredUiSettings,
  resolveThemeColorFromCssVar,
  setThemeColorMetaContent,
} from "../app/features/settings/store/modules/uiSettings.ts";
import {
  applyImportedDatabaseToStorage,
  collectNotesByDateFromStorage,
} from "../app/features/settings/store/modules/dataMaintenance.ts";

function createMemoryStorage(seed = {}) {
  const data = new Map(Object.entries(seed));

  return {
    get length() {
      return data.size;
    },
    key(index) {
      return Array.from(data.keys())[index] ?? null;
    },
    getItem(key) {
      return data.has(key) ? data.get(key) : null;
    },
    setItem(key, value) {
      data.set(key, value);
    },
    removeItem(key) {
      data.delete(key);
    },
    toObject() {
      return Object.fromEntries(data.entries());
    },
  };
}

test("resolveStoredThemeState normalizes invalid values", () => {
  const themeSet = new Set(["light", "midnight"]);

  const state = resolveStoredThemeState({
    storedTheme: "unknown",
    storedCheckbox: "invalid",
    knownThemeSet: themeSet,
    fallbackTheme: "midnight",
    defaultCheckboxStyle: "minimal",
  });

  assert.deepEqual(state, {
    theme: "midnight",
    checkboxStyle: "minimal",
  });
});

test("resolveStoredUiSettings returns defaults when payload is invalid", () => {
  const resolved = resolveStoredUiSettings("{invalid", {
    barOrientation: "horizontal",
    primaryView: "notes",
  });

  assert.deepEqual(resolved, {
    barOrientation: "horizontal",
    primaryView: "notes",
  });
});

test("resolveStoredUiSettings ignores unknown legacy theme keys", () => {
  const defaults = {
    barOrientation: "horizontal",
    primaryView: "notes",
    showMoonPhase: false,
    calendarRange: "month",
  };

  assert.deepEqual(
    resolveStoredUiSettings(JSON.stringify({ autoTheme: false }), defaults),
    defaults,
  );
  assert.deepEqual(resolveStoredUiSettings(JSON.stringify({}), defaults), defaults);
  assert.deepEqual(
    resolveStoredUiSettings(JSON.stringify({ calendarRange: "week" }), defaults),
    { ...defaults, calendarRange: "week" },
  );
});

test("resolveThemeColorFromCssVar trims value and falls back when empty", () => {
  assert.equal(
    resolveThemeColorFromCssVar("  #fffbf7  ", "#101a2b"),
    "#fffbf7",
  );
  assert.equal(resolveThemeColorFromCssVar("", "#101a2b"), "#101a2b");
  assert.equal(resolveThemeColorFromCssVar(null, "#101a2b"), "#101a2b");
});

test("setThemeColorMetaContent updates existing theme-color meta", () => {
  const metaNode = {
    attributes: { name: "theme-color", content: "#111111" },
    setAttribute(key, value) {
      this.attributes[key] = value;
    },
  };

  const doc = {
    head: {
      appendChild() {
        throw new Error("should not append when meta exists");
      },
    },
    querySelector(selector) {
      if (selector === 'meta[name="theme-color"]') return metaNode;
      return null;
    },
    createElement() {
      throw new Error("should not create when meta exists");
    },
  };

  setThemeColorMetaContent(doc, "#fffbf7");
  assert.equal(metaNode.attributes.content, "#fffbf7");
});

test("setThemeColorMetaContent creates theme-color meta when missing", () => {
  const appendedNodes = [];
  const createdMetaNode = {
    attributes: {},
    setAttribute(key, value) {
      this.attributes[key] = value;
    },
  };

  const doc = {
    head: {
      appendChild(node) {
        appendedNodes.push(node);
      },
    },
    querySelector() {
      return null;
    },
    createElement(tag) {
      assert.equal(tag, "meta");
      return createdMetaNode;
    },
  };

  setThemeColorMetaContent(doc, "#f8fafc");
  assert.equal(appendedNodes.length, 1);
  assert.equal(createdMetaNode.attributes.name, "theme-color");
  assert.equal(createdMetaNode.attributes.content, "#f8fafc");
});

test("collectNotesByDateFromStorage loads only Agenda notes keys", () => {
  const storage = createMemoryStorage({
    "Agenda_notes_2026-02-25": JSON.stringify([{ id: "n1", text: "A" }]),
    "Agenda_notes_2026-02-26": JSON.stringify([{ id: "n2", text: "B" }]),
    Agenda_theme: "light",
  });

  const notesByDate = collectNotesByDateFromStorage(storage);

  assert.deepEqual(notesByDate, {
    "2026-02-25": [{ id: "n1", text: "A" }],
    "2026-02-26": [{ id: "n2", text: "B" }],
  });
});

test("applyImportedDatabaseToStorage replaces agenda notes keys and writes parsed data", () => {
  const storage = createMemoryStorage({
    "Agenda_notes_2026-02-20": JSON.stringify([{ id: "old" }]),
    "Agenda_notes_2026-02-21": JSON.stringify([{ id: "old-2" }]),
    Agenda_theme: "light",
  });

  applyImportedDatabaseToStorage(storage, {
    routines: [{ id: "r1" }],
    backlog: [{ id: "b1" }],
    notesByDate: {
      "2026-02-25": [{ id: "n1", text: "new" }],
    },
    metas: [{ id: "m1" }],
  });

  assert.deepEqual(storage.toObject(), {
    Agenda_theme: "light",
    Agenda_routines: JSON.stringify([{ id: "r1" }]),
    Agenda_backlog: JSON.stringify([{ id: "b1" }]),
    Agenda_metas: JSON.stringify([{ id: "m1" }]),
    "Agenda_notes_2026-02-25": JSON.stringify([{ id: "n1", text: "new" }]),
  });
});
