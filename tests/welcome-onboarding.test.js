import test from "node:test";
import assert from "node:assert/strict";

import {
  ensureLocalWelcomeDeviceState,
  loadLocalWelcomeOnboardingState,
  markLocalWelcomeInserted,
  resolveWelcomeInsertionMode,
  shouldInsertWelcomeForDate,
} from "../app/shared/utils/welcomeOnboarding.ts";

class MemoryStorage {
  #items = new Map();

  get length() {
    return this.#items.size;
  }

  clear() {
    this.#items.clear();
  }

  getItem(key) {
    return this.#items.has(key) ? this.#items.get(key) : null;
  }

  key(index) {
    return Array.from(this.#items.keys())[index] ?? null;
  }

  removeItem(key) {
    this.#items.delete(key);
  }

  setItem(key, value) {
    this.#items.set(key, String(value));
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

test("ensureLocalWelcomeDeviceState initializes first access only once per device", () => {
  withMockWindow(() => {
    const today = "2026-02-26";
    const now = "2026-02-26T10:00:00.000Z";

    const first = ensureLocalWelcomeDeviceState("desktop", today, now);
    const second = ensureLocalWelcomeDeviceState("desktop", today, "2026-02-26T12:00:00.000Z");

    assert.equal(first.firstSeenDate, today);
    assert.equal(first.firstSeenAt, now);
    assert.equal(first.insertedAt, null);

    assert.equal(second.firstSeenDate, today);
    assert.equal(second.firstSeenAt, now);
    assert.equal(second.insertedAt, null);
  });
});

test("markLocalWelcomeInserted marks one-time insertion and prevents re-insertion", () => {
  withMockWindow(() => {
    const today = "2026-02-26";
    const now = "2026-02-26T10:00:00.000Z";

    ensureLocalWelcomeDeviceState("mobile", today, now);
    assert.equal(shouldInsertWelcomeForDate(loadLocalWelcomeOnboardingState().mobile, today), true);

    markLocalWelcomeInserted("mobile", "2026-02-26T10:01:00.000Z");

    const updated = loadLocalWelcomeOnboardingState().mobile;
    assert.equal(updated?.insertedAt, "2026-02-26T10:01:00.000Z");
    assert.equal(shouldInsertWelcomeForDate(updated, today), false);
  });
});

test("shouldInsertWelcomeForDate is true only on first-seen date and before insertion", () => {
  const state = {
    firstSeenDate: "2026-02-26",
    firstSeenAt: "2026-02-26T10:00:00.000Z",
    insertedAt: null,
  };

  assert.equal(shouldInsertWelcomeForDate(state, "2026-02-26"), true);
  assert.equal(shouldInsertWelcomeForDate(state, "2026-02-25"), false);
  assert.equal(
    shouldInsertWelcomeForDate({ ...state, insertedAt: "2026-02-26T10:02:00.000Z" }, "2026-02-26"),
    false,
  );
});

test("resolveWelcomeInsertionMode keeps first-access device at top when both happen same day", () => {
  const desktopFirst = {
    desktop: {
      firstSeenDate: "2026-02-26",
      firstSeenAt: "2026-02-26T08:00:00.000Z",
      insertedAt: "2026-02-26T08:00:10.000Z",
    },
    mobile: {
      firstSeenDate: "2026-02-26",
      firstSeenAt: "2026-02-26T12:00:00.000Z",
      insertedAt: null,
    },
  };

  const mobileFirst = {
    desktop: {
      firstSeenDate: "2026-02-26",
      firstSeenAt: "2026-02-26T12:00:00.000Z",
      insertedAt: null,
    },
    mobile: {
      firstSeenDate: "2026-02-26",
      firstSeenAt: "2026-02-26T08:00:00.000Z",
      insertedAt: "2026-02-26T08:00:10.000Z",
    },
  };

  assert.equal(resolveWelcomeInsertionMode("mobile", desktopFirst), "append");
  assert.equal(resolveWelcomeInsertionMode("desktop", mobileFirst), "append");
  assert.equal(resolveWelcomeInsertionMode("desktop", desktopFirst), "prepend");
  assert.equal(resolveWelcomeInsertionMode("mobile", mobileFirst), "prepend");
});

test("getWelcomeNotes gera ids determinísticos por device + dia", async () => {
  const { getWelcomeNotes } = await import(
    "../app/shared/constants/welcomeNotes.ts"
  );

  const first = getWelcomeNotes("desktop", "2026-11-24");
  const second = getWelcomeNotes("desktop", "2026-11-24");

  assert.equal(first.length, second.length);
  assert.deepEqual(
    first.map((note) => note.id),
    second.map((note) => note.id),
  );

  const otherDay = getWelcomeNotes("desktop", "2026-11-25");
  assert.notEqual(first[0].id, otherDay[0].id);
  assert.notEqual(
    getWelcomeNotes("mobile", "2026-11-24")[0].id,
    first[0].id,
  );
});

test("hasWelcomeNotes reconhece o bloco por id e por texto legado", async () => {
  const { getWelcomeNotes, hasWelcomeNotes } = await import(
    "../app/shared/constants/welcomeNotes.ts"
  );

  const seedDate = "2026-11-24";
  const template = getWelcomeNotes("desktop", seedDate);

  assert.equal(hasWelcomeNotes([template[0]], "desktop", seedDate), true);
  assert.equal(
    hasWelcomeNotes(
      [{ ...template[1], id: "id-antigo-gerado-aleatoriamente" }],
      "desktop",
      seedDate,
    ),
    true,
  );
  assert.equal(
    hasWelcomeNotes(
      [{ id: "x", text: "comer peixe", isCheckbox: false, completed: false }],
      "desktop",
      seedDate,
    ),
    false,
  );
  // O fallback por texto é independente da data (cobre bases legadas, onde os
  // ids eram aleatórios). Quem impede a inserção em outros dias é
  // `shouldInsertWelcomeForDate`.
  assert.equal(
    hasWelcomeNotes(getWelcomeNotes("desktop", "2026-11-23"), "desktop", seedDate),
    true,
  );
});
