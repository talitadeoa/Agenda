export class MemoryStorage {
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

function createMockWindow() {
  const prevWindow = globalThis.window;
  const prevLocalStorage = globalThis.localStorage;

  const localStorage = new MemoryStorage();
  globalThis.window = {};
  globalThis.localStorage = localStorage;

  return () => {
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
  };
}

export function withMockWindow(fn) {
  const restore = createMockWindow();
  try {
    return fn(globalThis.localStorage);
  } finally {
    restore();
  }
}

export async function withMockWindowAsync(fn) {
  const restore = createMockWindow();
  try {
    return await fn(globalThis.localStorage);
  } finally {
    restore();
  }
}
