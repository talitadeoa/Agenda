import test from "node:test";
import assert from "node:assert/strict";

import { localAdapter } from "../app/api/notes.ts";
import { loadLocalBacklog, saveLocalBacklog } from "../app/api/backlog.ts";
import { fetchHistoricalTagSources } from "../app/api/tags.ts";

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

async function withMockWindowAsync(fn) {
  const prevWindow = globalThis.window;
  const prevLocalStorage = globalThis.localStorage;

  const localStorage = new MemoryStorage();
  globalThis.window = {};
  globalThis.localStorage = localStorage;

  try {
    return await fn(localStorage);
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

test("fetchHistoricalTagSources loads local notes and backlog texts", async () => {
  await withMockWindowAsync(async () => {
    localAdapter.save("2026-02-20", [
      {
        id: "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11",
        text: "Comprar #casa",
        isCheckbox: true,
        completed: false,
      },
      {
        id: "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a12",
        text: "Sem tag",
        isCheckbox: false,
        completed: false,
      },
    ]);

    saveLocalBacklog([
      {
        id: "b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11",
        text: "Projeto #Trabalho",
        completed: false,
        subtasks: [{ id: "b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a12", text: "#urgente", completed: false }],
      },
      {
        id: "b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a13",
        text: "Sem tag",
        completed: false,
      },
    ]);

    const sources = await fetchHistoricalTagSources(null);
    const texts = sources.map((source) => source.text).sort();

    assert.deepEqual(texts, ["Comprar #casa", "Projeto #Trabalho\n#urgente"]);
    assert.equal(loadLocalBacklog().length, 2);
  });
});
