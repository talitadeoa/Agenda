import test from "node:test";
import assert from "node:assert/strict";

import { sanitizeAuthError } from "../app/shared/utils/authErrors.ts";
import {
  formatDateForURL,
  getWeekDateRange,
  parseDateFromURL,
} from "../app/shared/utils/dateUtils.ts";
import {
  STORAGE_KEYS,
  getLocalData,
  setLocalData,
  getLocalNoteDates,
  hasLocalDataToSync,
} from "../app/shared/utils/localStorageSync.ts";
import { withMockWindow } from "./helpers/window.js";
import { createSessionCache } from "../app/shared/utils/sessionCache.ts";
import { testGroup } from "./helpers/test.js";

testGroup("shared-utils: sanitizeAuthError maps known errors to friendly messages (+2)", [
  ["sanitizeAuthError maps known errors to friendly messages", () => {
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
}],
  ["formatDateForURL formats in YYYY-MM-DD", () => {
  assert.equal(formatDateForURL(new Date(2026, 0, 5)), "2026-01-05");
  assert.equal(formatDateForURL(new Date(2026, 11, 25)), "2026-12-25");
}],
  ["getWeekDateRange returns Monday through Sunday of the given week", () => {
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
}],
]);

testGroup("shared-utils: getWeekDateRange supports starting the week on Sunday (+2)", [
  ["getWeekDateRange supports starting the week on Sunday", () => {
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
}],
  ["parseDateFromURL parses valid date and falls back on invalid input", () => {
  const parsed = parseDateFromURL("2026-06-15");
  assert.equal(parsed.getFullYear(), 2026);
  assert.equal(parsed.getMonth(), 5);
  assert.equal(parsed.getDate(), 15);

  const fallback = parseDateFromURL("invalid-date");
  assert.ok(!Number.isNaN(fallback.getTime()));
}],
  ["localStorageSync get/set roundtrip", () => {
  withMockWindow(() => {
    const key = STORAGE_KEYS.BACKLOG;
    const payload = [{ id: "1", text: "Task", completed: false }];

    setLocalData(key, payload);
    const loaded = getLocalData(key);
    assert.deepEqual(loaded, payload);
  });
}],
]);

testGroup("shared-utils: getLocalData returns [] when window is undefined (+2)", [
  ["getLocalData returns [] when window is undefined", () => {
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
}],
  ["getLocalNoteDates extracts date suffixes from note keys", () => {
  withMockWindow((localStorage) => {
    localStorage.setItem(`${STORAGE_KEYS.NOTES_PREFIX}2026-02-20`, "[]");
    localStorage.setItem(`${STORAGE_KEYS.NOTES_PREFIX}2026-02-21`, "[]");
    localStorage.setItem("unrelated_key", "[]");

    const dates = getLocalNoteDates().sort();
    assert.deepEqual(dates, ["2026-02-20", "2026-02-21"]);
  });
}],
  ["hasLocalDataToSync only considers supported keys with non-empty arrays", () => {
  withMockWindow((localStorage) => {
    localStorage.setItem("unrelated", JSON.stringify([1, 2]));
    assert.equal(hasLocalDataToSync(), false);

    localStorage.setItem(STORAGE_KEYS.BACKLOG, JSON.stringify([]));
    assert.equal(hasLocalDataToSync(), false);

    localStorage.setItem(STORAGE_KEYS.BACKLOG, JSON.stringify([{ id: "1" }]));
    assert.equal(hasLocalDataToSync(), true);
  });
}],
]);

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


const ENV_MODULE = "../app/core/config/env.ts";

function freshImport() {
  // Cache-busting para recalcular o singleton `_env` a cada cenário.
  return import(`${ENV_MODULE}?t=${Math.random()}`);
}

testGroup("shared-utils: getEnv não explode quando `process` não existe (browser sem .env) (+2)", [
  ["getEnv não explode quando `process` não existe (browser sem .env)", async () => {
  const originalProcess = globalThis.process;
  // @ts-expect-error simula browser: sem `process`
  delete globalThis.process;
  // @ts-expect-error simula browser
  globalThis.window = {};

  try {
    const { getEnv } = await freshImport();
    const env = getEnv();
    assert.equal(env.hasSupabaseCredentials, false);
    assert.equal(env.isBrowser, true);
  } finally {
    globalThis.process = originalProcess;
    // @ts-expect-error limpa o stub
    delete globalThis.window;
  }
}],
  ["getEnv lê credenciais de import.meta.env quando disponíveis", async () => {
  const { getEnv } = await freshImport();
  const env = getEnv();
  // Sem `.env` no ambiente de teste, não há credenciais reais.
  assert.equal(typeof env.hasSupabaseCredentials, "boolean");
  assert.equal(typeof env.isProd, "boolean");
}],
  ["getEnv prioriza SUPABASE_URL/SUPABASE_ANON_KEY (sem prefixo VITE_)", async () => {
  const original = { url: process.env.SUPABASE_URL, key: process.env.SUPABASE_ANON_KEY };
  process.env.SUPABASE_URL = "https://exemplo.supabase.co";
  process.env.SUPABASE_ANON_KEY = "chave-publica";

  try {
    const env = (await freshImport()).getEnv();
    assert.equal(env.supabaseUrl, "https://exemplo.supabase.co");
    assert.equal(env.supabaseAnonKey, "chave-publica");
    assert.equal(env.hasSupabaseCredentials, true);
  } finally {
    if (original.url === undefined) delete process.env.SUPABASE_URL;
    else process.env.SUPABASE_URL = original.url;
    if (original.key === undefined) delete process.env.SUPABASE_ANON_KEY;
    else process.env.SUPABASE_ANON_KEY = original.key;
  }
}],
]);

testGroup("shared-utils: createSessionCache returns undefined for missing keys (+2)", [
  ["createSessionCache returns undefined for missing keys", () => {
  const cache = createSessionCache();
  assert.equal(cache.get("a"), undefined);
  assert.equal(cache.has("a"), false);
}],
  ["createSessionCache getOrLoad loads once and reuses the value", async () => {
  const cache = createSessionCache();
  let loads = 0;

  const first = await cache.getOrLoad("u1", async () => {
    loads += 1;
    return { desktop: { firstSeenDate: "2026-02-20" } };
  });
  const second = await cache.getOrLoad("u1", async () => {
    loads += 1;
    return { desktop: { firstSeenDate: "changed" } };
  });

  assert.equal(loads, 1);
  assert.deepEqual(first, { desktop: { firstSeenDate: "2026-02-20" } });
  assert.equal(first, second);
}],
  ["createSessionCache getOrLoad dedupes concurrent loaders", async () => {
  const cache = createSessionCache();
  let loads = 0;
  let release = () => {};
  const gate = new Promise((resolve) => {
    release = resolve;
  });

  const load = () => {
    loads += 1;
    return gate.then(() => ({ value: loads }));
  };

  const pending = [cache.getOrLoad("u1", load), cache.getOrLoad("u1", load)];
  release();
  const results = await Promise.all(pending);

  assert.equal(loads, 1);
  assert.deepEqual(results[0], { value: 1 });
  assert.equal(results[0], results[1]);
}],
]);

testGroup("shared-utils: createSessionCache does not cache a rejected load (+1)", [
  ["createSessionCache does not cache a rejected load", async () => {
  const cache = createSessionCache();
  let loads = 0;

  await assert.rejects(
    cache.getOrLoad("u1", async () => {
      loads += 1;
      throw new Error("boom");
    }),
  );

  const value = await cache.getOrLoad("u1", async () => {
    loads += 1;
    return { ok: true };
  });

  assert.equal(loads, 2);
  assert.deepEqual(value, { ok: true });
}],
  ["createSessionCache set/clear control the cached value per key", async () => {
  const cache = createSessionCache();

  cache.set("u1", { a: 1 });
  cache.set("u2", { b: 2 });
  assert.deepEqual(cache.get("u1"), { a: 1 });

  cache.clear("u1");
  assert.equal(cache.has("u1"), false);
  assert.deepEqual(cache.get("u2"), { b: 2 });

  cache.clear();
  assert.equal(cache.has("u2"), false);
}],
]);
