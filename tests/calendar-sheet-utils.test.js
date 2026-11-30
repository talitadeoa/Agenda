import test from "node:test";
import assert from "node:assert/strict";

import {
  createDoubleTapActionHandler,
  shouldShowGoToToday,
} from "../app/layouts/mobile/calendarSheetUtils.ts";

test("shouldShowGoToToday hides action when selected date is today", () => {
  const now = new Date("2026-02-26T10:00:00.000Z");
  const selectedDate = new Date("2026-02-26T12:00:00.000Z");

  assert.equal(shouldShowGoToToday(selectedDate, now), false);
});

test("shouldShowGoToToday shows action when selected date differs from today", () => {
  const now = new Date("2026-02-26T10:00:00.000Z");
  const selectedDate = new Date("2026-02-24T12:00:00.000Z");

  assert.equal(shouldShowGoToToday(selectedDate, now), true);
});

test("createDoubleTapActionHandler triggers single tap action after threshold", () => {
  const calls = [];
  let clock = 1000;
  let nextTimerId = 0;
  const pendingTimers = new Map();

  const gesture = createDoubleTapActionHandler({
    onSingleTap: () => calls.push("single"),
    onDoubleTap: () => calls.push("double"),
    thresholdMs: 220,
    now: () => clock,
    setTimeoutFn: (callback) => {
      const id = ++nextTimerId;
      pendingTimers.set(id, callback);
      return id;
    },
    clearTimeoutFn: (id) => {
      pendingTimers.delete(id);
    },
  });

  gesture.handleTap();
  assert.deepEqual(calls, []);
  assert.equal(pendingTimers.size, 1);

  const [timerId, callback] = pendingTimers.entries().next().value;
  pendingTimers.delete(timerId);
  callback();
  assert.deepEqual(calls, ["single"]);
});

test("createDoubleTapActionHandler triggers double tap action and cancels pending single tap", () => {
  const calls = [];
  let clock = 1000;
  let nextTimerId = 0;
  const pendingTimers = new Map();

  const gesture = createDoubleTapActionHandler({
    onSingleTap: () => calls.push("single"),
    onDoubleTap: () => calls.push("double"),
    thresholdMs: 220,
    now: () => clock,
    setTimeoutFn: (callback) => {
      const id = ++nextTimerId;
      pendingTimers.set(id, callback);
      return id;
    },
    clearTimeoutFn: (id) => {
      pendingTimers.delete(id);
    },
  });

  gesture.handleTap();
  clock = 1150;
  gesture.handleTap();

  assert.deepEqual(calls, ["double"]);
  assert.equal(pendingTimers.size, 0);
});
