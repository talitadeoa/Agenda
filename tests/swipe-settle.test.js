import test from "node:test";
import assert from "node:assert/strict";

import { runSwipeSettle } from "../app/shared/utils/swipeSettle.ts";
import {
  isSwipeSpringSettled,
  stepSwipeSpring,
} from "../app/shared/utils/swipeOffset.ts";

function createFrameClock() {
  let handlers = new Map();
  let nextId = 1;
  let now = 0;

  const windowMock = {
    performance: { now: () => now },
    requestAnimationFrame(callback) {
      const id = nextId++;
      handlers.set(id, callback);
      return id;
    },
    cancelAnimationFrame(id) {
      handlers.delete(id);
    },
  };

  return {
    windowMock,
    setNow: (value) => {
      now = value;
    },
    flushNextFrame(stepMs = 16) {
      now += stepMs;
      const pending = [...handlers.values()];
      handlers = new Map();
      for (const callback of pending) callback(now);
    },
    pendingFrames: () => handlers.size,
  };
}

test("stepSwipeSpring converges on the target and stops", () => {
  let state = { position: -30, velocity: -600 };
  let iterations = 0;

  while (!isSwipeSpringSettled(state, -84) && iterations < 600) {
    state = stepSwipeSpring(state, -84, 1 / 60);
    iterations += 1;
  }

  assert.ok(iterations < 600, "spring should settle");
  assert.ok(Math.abs(state.position - (-84)) < 0.5);
});

test("stepSwipeSpring keeps the seeded velocity on the first frame", () => {
  const start = { position: 0, velocity: -900 };
  const next = stepSwipeSpring(start, -84, 1 / 60);
  assert.ok(next.position < 0, "release velocity should carry the element");
  assert.ok(next.velocity < 0);
});

test("runSwipeSettle animates to target and calls onDone once", () => {
  const clock = createFrameClock();
  const prevWindow = globalThis.window;
  globalThis.window = clock.windowMock;

  try {
    const frames = [];
    let doneCount = 0;

    const handle = runSwipeSettle({
      from: 0,
      velocity: -0.8,
      to: -84,
      onFrame: (position) => frames.push(position),
      onDone: () => {
        doneCount += 1;
      },
    });

    for (let i = 0; i < 400 && clock.pendingFrames() > 0; i += 1) {
      clock.flushNextFrame();
    }

    assert.ok(frames.length > 1, "should animate over several frames");
    assert.equal(frames[frames.length - 1], -84);
    assert.equal(doneCount, 1);

    handle.cancel();
  } finally {
    globalThis.window = prevWindow;
  }
});

test("runSwipeSettle can be cancelled mid-flight (interruptível)", () => {
  const clock = createFrameClock();
  const prevWindow = globalThis.window;
  globalThis.window = clock.windowMock;

  try {
    let doneCount = 0;
    const handle = runSwipeSettle({
      from: 0,
      velocity: 0,
      to: -84,
      onFrame: () => {},
      onDone: () => {
        doneCount += 1;
      },
    });

    clock.flushNextFrame();
    clock.flushNextFrame();
    handle.cancel();

    for (let i = 0; i < 10; i += 1) clock.flushNextFrame();

    assert.equal(doneCount, 0);
    assert.equal(clock.pendingFrames(), 0);
  } finally {
    globalThis.window = prevWindow;
  }
});

test("runSwipeSettle jumps straight to target under reduced motion", () => {
  const frames = [];
  let doneCount = 0;

  runSwipeSettle({
    from: 0,
    velocity: -1,
    to: -84,
    reducedMotion: true,
    onFrame: (position) => frames.push(position),
    onDone: () => {
      doneCount += 1;
    },
  });

  assert.deepEqual(frames, [-84]);
  assert.equal(doneCount, 1);
});
