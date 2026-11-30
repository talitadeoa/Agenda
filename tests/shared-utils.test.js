import test from "node:test";
import assert from "node:assert/strict";

import { sanitizeAuthError } from "../app/shared/utils/authErrors.ts";
import {
  formatDateForURL,
  getWeekDateRange,
  parseDateFromURL,
  shouldShowGoToToday,
} from "../app/shared/utils/dateUtils.ts";
import {
  STORAGE_KEYS,
  getLocalData,
  setLocalData,
  getLocalNoteDates,
  hasLocalDataToSync,
} from "../app/shared/utils/localStorageSync.ts";

class MemoryStorage {
  #items = new Map();

  get length() {
    return this.#items.size;
  }

  clear() {
    this.#items.clear();
    for (const key of Object.keys(this)) delete this[key];
  }

  getItem(key) {
    return this.#items.has(key) ? this.#items.get(key) : null;
  }

  key(index) {
    return Array.from(this.#items.keys())[index] ?? null;
  }

  removeItem(key) {
    this.#items.delete(key);
    delete this[key];
  }

  setItem(key, value) {
    this.#items.set(key, String(value));
    this[key] = this.#items.get(key);
  }
}

function withMockWindow(fn) {
  const prevWindow = globalThis.window;
  const prevLocalStorage = globalThis.localStorage;

  const localStorage = new MemoryStorage();
  globalThis.window = {};
  globalThis.localStorage = localStorage;

  try {
    return fn(localStorage);
  } finally {
    if (prevWindow === undefined) {
      delete globalThis.window;
    } else {
      globalThis.window = prevWindow;
    }

    if (prevLocalStorage === undefined) {
      delete globalThis.localStorage;
    } else {
      globalThis.localStorage = prevLocalStorage;
    }
  }
}

test("sanitizeAuthError maps known errors to friendly messages", () => {
  assert.equal(
    sanitizeAuthError(new Error("Invalid login credentials")),
    "Email ou senha incorretos.",
  );

  assert.equal(
    sanitizeAuthError({ message: "Email not confirmed" }),
    "Confirme seu email antes de entrar. Verifique sua caixa de entrada.",
  );

  assert.equal(
    sanitizeAuthError("something unexpected"),
    "Ocorreu um erro. Tente novamente.",
  );
});

test("formatDateForURL formats in YYYY-MM-DD", () => {
  assert.equal(formatDateForURL(new Date(2026, 0, 5)), "2026-01-05");
  assert.equal(formatDateForURL(new Date(2026, 11, 25)), "2026-12-25");
});

test("getWeekDateRange returns Monday through Sunday of the given week", () => {
  // 2026-02-26 is a Thursday.
  const { dates } = getWeekDateRange(new Date(2026, 1, 26));
  assert.deepEqual(dates, [
    "2026-02-23",
    "2026-02-24",
    "2026-02-25",
    "2026-02-26",
    "2026-02-27",
    "2026-02-28",
    "2026-03-01",
  ]);

  // A Sunday should belong to the week that starts on the previous Monday.
  const sunday = getWeekDateRange(new Date(2026, 2, 1));
  assert.equal(sunday.dates[0], "2026-02-23");
  assert.equal(sunday.dates[6], "2026-03-01");
});

test("getWeekDateRange supports starting the week on Sunday", () => {
  // 2026-02-26 is a Thursday.
  const { dates } = getWeekDateRange(new Date(2026, 1, 26), 0);
  assert.deepEqual(dates, [
    "2026-02-22",
    "2026-02-23",
    "2026-02-24",
    "2026-02-25",
    "2026-02-26",
    "2026-02-27",
    "2026-02-28",
  ]);

  // A Sunday becomes the first day of its own week.
  const sunday = getWeekDateRange(new Date(2026, 2, 1), 0);
  assert.equal(sunday.dates[0], "2026-03-01");
  assert.equal(sunday.dates[6], "2026-03-07");

  // Explicit Monday start matches the default behavior.
  assert.deepEqual(
    getWeekDateRange(new Date(2026, 1, 26), 1).dates,
    getWeekDateRange(new Date(2026, 1, 26)).dates,
  );
});

test("parseDateFromURL parses valid date and falls back on invalid input", () => {
  const parsed = parseDateFromURL("2026-06-15");
  assert.equal(parsed.getFullYear(), 2026);
  assert.equal(parsed.getMonth(), 5);
  assert.equal(parsed.getDate(), 15);

  const fallback = parseDateFromURL("invalid-date");
  assert.ok(!Number.isNaN(fallback.getTime()));
});

test("shouldShowGoToToday hides the action when the selected day is today", () => {
  const now = new Date(2026, 10, 11, 9, 0);
  assert.equal(shouldShowGoToToday(new Date(2026, 10, 11, 23, 0), now), false);
  assert.equal(shouldShowGoToToday(new Date(2026, 10, 12, 0, 30), now), true);
  assert.equal(shouldShowGoToToday(new Date(2026, 9, 11, 12, 0), now), true);
});

test("localStorageSync get/set roundtrip", () => {
  withMockWindow(() => {
    const key = STORAGE_KEYS.BACKLOG;
    const payload = [{ id: "1", text: "Task", completed: false }];

    setLocalData(key, payload);
    const loaded = getLocalData(key);
    assert.deepEqual(loaded, payload);
  });
});

test("getLocalData returns [] when window is undefined", () => {
  const prevWindow = globalThis.window;
  const prevLocalStorage = globalThis.localStorage;

  delete globalThis.window;
  delete globalThis.localStorage;

  try {
    assert.deepEqual(getLocalData(STORAGE_KEYS.BACKLOG), []);
  } finally {
    if (prevWindow !== undefined) globalThis.window = prevWindow;
    if (prevLocalStorage !== undefined) globalThis.localStorage = prevLocalStorage;
  }
});

test("getLocalNoteDates extracts date suffixes from note keys", () => {
  withMockWindow((localStorage) => {
    localStorage.setItem(`${STORAGE_KEYS.NOTES_PREFIX}2026-02-20`, "[]");
    localStorage.setItem(`${STORAGE_KEYS.NOTES_PREFIX}2026-02-21`, "[]");
    localStorage.setItem("unrelated_key", "[]");

    const dates = getLocalNoteDates().sort();
    assert.deepEqual(dates, ["2026-02-20", "2026-02-21"]);
  });
});

test("hasLocalDataToSync only considers supported keys with non-empty arrays", () => {
  withMockWindow((localStorage) => {
    localStorage.setItem("unrelated", JSON.stringify([1, 2]));
    assert.equal(hasLocalDataToSync(), false);

    localStorage.setItem(STORAGE_KEYS.BACKLOG, JSON.stringify([]));
    assert.equal(hasLocalDataToSync(), false);

    localStorage.setItem(STORAGE_KEYS.BACKLOG, JSON.stringify([{ id: "1" }]));
    assert.equal(hasLocalDataToSync(), true);
  });
});

test("hasLocalDataToSync considera humores do dia e histórico local", () => {
  withMockWindow((localStorage) => {
    assert.equal(hasLocalDataToSync(), false);

    localStorage.setItem(STORAGE_KEYS.DAY_MOODS, JSON.stringify([]));
    assert.equal(hasLocalDataToSync(), false);

    localStorage.setItem(
      STORAGE_KEYS.DAY_MOOD_HISTORY,
      JSON.stringify([{ id: "h1", emoji: "😀" }]),
    );
    assert.equal(hasLocalDataToSync(), true);
  });
});
