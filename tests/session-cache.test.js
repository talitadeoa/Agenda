import test from "node:test";
import assert from "node:assert/strict";

import { createSessionCache } from "../app/shared/utils/sessionCache.ts";

test("createSessionCache returns undefined for missing keys", () => {
  const cache = createSessionCache();
  assert.equal(cache.get("a"), undefined);
  assert.equal(cache.has("a"), false);
});

test("createSessionCache getOrLoad loads once and reuses the value", async () => {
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
});

test("createSessionCache getOrLoad dedupes concurrent loaders", async () => {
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
});

test("createSessionCache does not cache a rejected load", async () => {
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
});

test("createSessionCache set/clear control the cached value per key", async () => {
  const cache = createSessionCache();

  cache.set("u1", { a: 1 });
  cache.set("u2", { b: 2 });
  assert.deepEqual(cache.get("u1"), { a: 1 });

  cache.clear("u1");
  assert.equal(cache.has("u1"), false);
  assert.deepEqual(cache.get("u2"), { b: 2 });

  cache.clear();
  assert.equal(cache.has("u2"), false);
});
