import test from "node:test";
import assert from "node:assert/strict";

import { __realtimeTestHooks } from "../app/core/realtime/useRealtimeChannel.ts";

function withCapturedConsoleError(fn) {
  const original = console.error;
  const calls = [];

  console.error = (...args) => {
    calls.push(args);
  };

  return Promise.resolve(fn(calls)).finally(() => {
    console.error = original;
  });
}

test("realtime notify dispatches only to listeners of matching table", () => {
  __realtimeTestHooks.resetRealtimeStateForTests();

  let notesCount = 0;
  let backlogCount = 0;

  __realtimeTestHooks.addListenerForTests({
    table: "notes",
    callback: () => {
      notesCount += 1;
    },
  });

  __realtimeTestHooks.addListenerForTests({
    table: "backlog",
    callback: () => {
      backlogCount += 1;
    },
  });

  __realtimeTestHooks.notifyListeners("notes", {
    eventType: "INSERT",
    new: {},
    old: {},
  });

  assert.equal(notesCount, 1);
  assert.equal(backlogCount, 0);
});

test("realtime notify isolates listener failures and logs errors", async () => {
  __realtimeTestHooks.resetRealtimeStateForTests();

  let healthyListenerCount = 0;

  __realtimeTestHooks.addListenerForTests({
    table: "notes",
    callback: () => {
      throw new Error("boom");
    },
  });

  __realtimeTestHooks.addListenerForTests({
    table: "notes",
    callback: () => {
      healthyListenerCount += 1;
    },
  });

  await withCapturedConsoleError(async (errorCalls) => {
    __realtimeTestHooks.notifyListeners("notes", {
      eventType: "UPDATE",
      new: {},
      old: {},
    });

    assert.equal(healthyListenerCount, 1);
    assert.equal(errorCalls.length >= 1, true);
    assert.equal(
      String(errorCalls[0][0]).includes("Realtime listener error (notes):"),
      true,
    );
  });
});
