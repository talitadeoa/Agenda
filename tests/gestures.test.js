import test from "node:test";
import assert from "node:assert/strict";

import {
  getBacklogRatioFromDrag,
  getBacklogSnapPoint,
  resolveCalendarSwipeAction,
  resolvePageSwipeDeleteAction,
  resolveTimeBlockGesture,
  shouldCloseBacklogFromDrag,
  shouldCloseBacklogFromFlick,
  shouldOpenFromEdgeSwipe,
  shouldPreventHorizontalScroll,
  shouldStartHorizontalSwipe,
  shouldTriggerOverlayBackSwipe,
} from "../app/features/interaction/hooks/gestureUtils.ts";
import {
  SWIPE_OPEN_THRESHOLD_PX,
  SWIPE_REVEAL_PX,
  applySwipeResistance,
  getSwipeSettleTarget,
  getSwipeStartOffset,
  getSwipeReleaseVelocity,
  isTapWithinTolerance,
  pushSwipeSample,
  shouldOpenSwipe,
  isSwipeSpringSettled,
  stepSwipeSpring,
} from "../app/shared/utils/swipeOffset.ts";
import { runSwipeSettle } from "../app/shared/utils/swipeSettle.ts";
import {
  initialFabPressState,
  reduceFabPress,
} from "../app/shared/utils/fabPress.ts";
import { testGroup } from "./helpers/test.js";

testGroup("gestures: shouldStartHorizontalSwipe and shouldPreventHorizontalScroll respect movement thresholds (+2)", [
  ["shouldStartHorizontalSwipe and shouldPreventHorizontalScroll respect movement thresholds", () => {
  assert.equal(shouldStartHorizontalSwipe(13, 5), true);
  assert.equal(shouldStartHorizontalSwipe(11, 2), false);
  assert.equal(shouldStartHorizontalSwipe(20, 19), false);

  assert.equal(shouldPreventHorizontalScroll(true, 18, 9), true);
  assert.equal(shouldPreventHorizontalScroll(false, 18, 9), false);
  assert.equal(shouldPreventHorizontalScroll(true, 9, 18), false);
}],
  ["shouldOpenFromEdgeSwipe only opens from allowed side zones", () => {
  const viewportWidth = 390;

  assert.equal(
    shouldOpenFromEdgeSwipe({
      startX: 44,
      dx: 82,
      dy: 10,
      viewportWidth,
      from: "left",
    }),
    true,
  );

  assert.equal(
    shouldOpenFromEdgeSwipe({
      startX: 12,
      dx: 82,
      dy: 10,
      viewportWidth,
      from: "left",
    }),
    false,
  );

  assert.equal(
    shouldOpenFromEdgeSwipe({
      startX: 200,
      dx: 82,
      dy: 10,
      viewportWidth,
      from: "left",
    }),
    false,
  );

  assert.equal(
    shouldOpenFromEdgeSwipe({
      startX: 340,
      dx: -82,
      dy: 10,
      viewportWidth,
      from: "right",
    }),
    true,
  );

  assert.equal(
    shouldOpenFromEdgeSwipe({
      startX: 380,
      dx: -82,
      dy: 10,
      viewportWidth,
      from: "right",
    }),
    false,
  );
}],
  ["shouldTriggerOverlayBackSwipe enforces edge guard and horizontal intent", () => {
  assert.equal(shouldTriggerOverlayBackSwipe({ startX: 30, dx: 70, dy: 10 }), true);
  assert.equal(shouldTriggerOverlayBackSwipe({ startX: 10, dx: 70, dy: 10 }), false);
  assert.equal(shouldTriggerOverlayBackSwipe({ startX: 30, dx: 50, dy: 10 }), false);
  assert.equal(shouldTriggerOverlayBackSwipe({ startX: 30, dx: 70, dy: 50 }), false);
}],
]);

testGroup("gestures: resolvePageSwipeDeleteAction returns open/close/null deterministically (+2)", [
  ["resolvePageSwipeDeleteAction returns open/close/null deterministically", () => {
  assert.equal(
    resolvePageSwipeDeleteAction({
      swiping: true,
      dx: -40,
      dy: 4,
    }),
    "open",
  );

  assert.equal(
    resolvePageSwipeDeleteAction({
      swiping: true,
      dx: 40,
      dy: 4,
    }),
    "close",
  );

  assert.equal(
    resolvePageSwipeDeleteAction({
      swiping: false,
      dx: -90,
      dy: 0,
    }),
    null,
  );

  assert.equal(
    resolvePageSwipeDeleteAction({
      swiping: true,
      dx: -20,
      dy: 1,
    }),
    null,
  );

  assert.equal(
    resolvePageSwipeDeleteAction({
      swiping: true,
      dx: 34,
      dy: 40,
    }),
    null,
  );
}],
  ["backlog drag helpers clamp ratio, close with threshold and snap predictably", () => {
  const minRatio = 0.28;
  const maxRatio = 0.78;

  assert.equal(
    getBacklogRatioFromDrag({
      startRatio: 0.5,
      startY: 500,
      currentY: 700,
      viewportHeight: 1000,
      minRatio,
      maxRatio,
    }),
    0.3,
  );

  assert.equal(
    getBacklogRatioFromDrag({
      startRatio: 0.5,
      startY: 500,
      currentY: 100,
      viewportHeight: 1000,
      minRatio,
      maxRatio,
    }),
    maxRatio,
  );

  assert.equal(
    getBacklogRatioFromDrag({
      startRatio: 0.5,
      startY: 500,
      currentY: 1100,
      viewportHeight: 1000,
      minRatio,
      maxRatio,
    }),
    minRatio,
  );

  assert.equal(
    shouldCloseBacklogFromDrag({
      dragDownDistance: 60,
      latestRatio: 0.282,
      minRatio,
    }),
    true,
  );

  assert.equal(
    shouldCloseBacklogFromDrag({
      dragDownDistance: 40,
      latestRatio: 0.282,
      minRatio,
    }),
    false,
  );

  assert.equal(
    shouldCloseBacklogFromDrag({
      dragDownDistance: 60,
      latestRatio: 0.31,
      minRatio,
    }),
    false,
  );

  assert.equal(getBacklogSnapPoint(0.29, minRatio, maxRatio), minRatio);
  assert.equal(getBacklogSnapPoint(0.37, minRatio, maxRatio), 0.38);
  assert.ok(Math.abs(getBacklogSnapPoint(0.49, minRatio, maxRatio) - 0.48) < 1e-9);
  assert.equal(getBacklogSnapPoint(0.76, minRatio, maxRatio), maxRatio);
}],
  ["shouldCloseBacklogFromFlick closes on a fast downward throw", () => {
  // Flick para baixo, mesmo sem chegar no compacto: fecha.
  assert.equal(
    shouldCloseBacklogFromFlick({
      dragDownDistance: 18,
      latestRatio: 0.5,
      minRatio: 0.28,
      velocity: 1.1,
    }),
    true,
  );

  // Flick para cima nunca fecha.
  assert.equal(
    shouldCloseBacklogFromFlick({
      dragDownDistance: -40,
      latestRatio: 0.5,
      minRatio: 0.28,
      velocity: -1.1,
    }),
    false,
  );

  // Arraste lento de 18px não é intenção de fechar.
  assert.equal(
    shouldCloseBacklogFromFlick({
      dragDownDistance: 18,
      latestRatio: 0.5,
      minRatio: 0.28,
      velocity: 0.1,
    }),
    false,
  );

  // Já no compacto e arrastando além do threshold: fecha por distância.
  assert.equal(
    shouldCloseBacklogFromFlick({
      dragDownDistance: 60,
      latestRatio: 0.282,
      minRatio: 0.28,
      velocity: 0.1,
    }),
    true,
  );
}],
]);


testGroup("gestures: resolveCalendarSwipeAction distinguishes horizontal navigation from scroll (+2)", [
  ["resolveCalendarSwipeAction distinguishes horizontal navigation from scroll", () => {
  assert.equal(resolveCalendarSwipeAction({ dx: 60, dy: 8 }), "previous");
  assert.equal(resolveCalendarSwipeAction({ dx: -60, dy: 8 }), "next");
  assert.equal(resolveCalendarSwipeAction({ dx: 40, dy: 4 }), null);
  assert.equal(resolveCalendarSwipeAction({ dx: 60, dy: 50 }), null);
}],
  ["resolveTimeBlockGesture separates tap, horizontal swipe and drag", () => {
  // Toque curto dentro do slop: abre o diálogo de criação.
  assert.equal(resolveTimeBlockGesture({ dx: 0, dy: 0 }), "tap");
  assert.equal(resolveTimeBlockGesture({ dx: 8, dy: -8 }), "tap");

  // Horizontal de verdade: navega de dia.
  assert.equal(resolveTimeBlockGesture({ dx: -60, dy: 4 }), "horizontal-swipe");
  assert.equal(resolveTimeBlockGesture({ dx: 60, dy: -8 }), "horizontal-swipe");

  // Diagonal/vertical: continua o arraste (seleção de horário).
  assert.equal(resolveTimeBlockGesture({ dx: 60, dy: 50 }), "drag");
  assert.equal(resolveTimeBlockGesture({ dx: 2, dy: -80 }), "drag");
  assert.equal(resolveTimeBlockGesture({ dx: 20, dy: -120 }), "drag");

  // Horizontal curto demais ainda não navega.
  assert.equal(resolveTimeBlockGesture({ dx: -30, dy: 2 }), "drag");
}],
  ["getSwipeReleaseVelocity uses the sample window and ignores invalid timing", () => {
  assert.equal(getSwipeReleaseVelocity([]), 0);
  assert.equal(getSwipeReleaseVelocity([{ x: 10, t: 100 }]), 0);

  assert.equal(
    getSwipeReleaseVelocity([
      { x: 100, t: 0 },
      { x: 60, t: 100 },
    ]),
    -0.4,
  );

  assert.equal(
    getSwipeReleaseVelocity([
      { x: 40, t: 0 },
      { x: 90, t: 100 },
    ]),
    0.5,
  );

  assert.equal(
    getSwipeReleaseVelocity([
      { x: 100, t: 500 },
      { x: 20, t: 500 },
    ]),
    0,
  );
}],
]);

testGroup("gestures: shouldOpenSwipe dismisses on distance or on a fast flick (+2)", [
  ["shouldOpenSwipe dismisses on distance or on a fast flick", () => {
  assert.equal(SWIPE_OPEN_THRESHOLD_PX, 42);

  // Curto em distância, mas rápido para a esquerda: abre.
  assert.equal(shouldOpenSwipe(-18, -0.6), true);
  // Longo em distância, mas o usuário puxou de volta rápido: fecha.
  assert.equal(shouldOpenSwipe(-70, 0.6), false);
  // Sem velocidade relevante, vale só a distância.
  assert.equal(shouldOpenSwipe(-70, 0.05), true);
  assert.equal(shouldOpenSwipe(-20, 0.05), false);
}],
  ["applySwipeResistance rubber-bands past both edges instead of stopping dead", () => {
  assert.equal(applySwipeResistance(-40), -40);
  assert.equal(applySwipeResistance(0), 0);

  // Puxando para a direita (além de fechado) o deslocamento é reduzido.
  assert.equal(applySwipeResistance(20), 5);

  // Puxando além da largura revelada o excesso também é reduzido.
  assert.equal(applySwipeResistance(-100), -88);
}],
  ["pushSwipeSample keeps only the recent tail used for release velocity", () => {
  const samples = pushSwipeSample([], { x: 0, t: 0 });
  const withOld = pushSwipeSample(samples, { x: 10, t: 200 });
  const withNew = pushSwipeSample(withOld, { x: 40, t: 240 });

  // A amostra de t=0 é descartada: só a janela recente importa.
  assert.deepEqual(withNew, [
    { x: 10, t: 200 },
    { x: 40, t: 240 },
  ]);
  assert.equal(getSwipeReleaseVelocity(withNew), 0.75);
}],
]);

testGroup("gestures: pushSwipeSample caps the buffer so a long press cannot dilute the flick (+2)", [
  ["pushSwipeSample caps the buffer so a long press cannot dilute the flick", () => {
  let samples = [];
  for (let i = 0; i < 40; i += 1) {
    samples = pushSwipeSample(samples, { x: i * 4, t: i * 8 });
  }

  assert.equal(samples.length <= 5, true);
  assert.equal(samples[samples.length - 1].t, 39 * 8);
}],
  ["getSwipeSettleTarget snaps to open or closed using distance or velocity", () => {
  assert.equal(getSwipeSettleTarget(-SWIPE_OPEN_THRESHOLD_PX - 10, 0), -SWIPE_REVEAL_PX);
  assert.equal(getSwipeSettleTarget(-10, 0), 0);

  // Flick curto para a esquerda abre mesmo sem passar do threshold.
  assert.equal(getSwipeSettleTarget(-12, -0.9), -SWIPE_REVEAL_PX);
  // Flick de volta para a direita fecha mesmo já revelado.
  assert.equal(getSwipeSettleTarget(-SWIPE_REVEAL_PX, 0.9), 0);
}],
  ["isTapWithinTolerance separa toque de deslize", () => {
  assert.equal(isTapWithinTolerance(100, 100, 104, 107), true);
  assert.equal(isTapWithinTolerance(100, 100, 111, 100), false);
  assert.equal(isTapWithinTolerance(100, 100, 100, 111), false);
  assert.equal(isTapWithinTolerance(100, 100, 100, 120), false);
}],
]);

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

testGroup("gestures: stepSwipeSpring converges on the target and stops (+2)", [
  ["stepSwipeSpring converges on the target and stops", () => {
  let state = { position: -30, velocity: -600 };
  let iterations = 0;

  while (!isSwipeSpringSettled(state, -84) && iterations < 600) {
    state = stepSwipeSpring(state, -84, 1 / 60);
    iterations += 1;
  }

  assert.ok(iterations < 600, "spring should settle");
  assert.ok(Math.abs(state.position - (-84)) < 0.5);
}],
  ["stepSwipeSpring keeps the seeded velocity on the first frame", () => {
  const start = { position: 0, velocity: -900 };
  const next = stepSwipeSpring(start, -84, 1 / 60);
  assert.ok(next.position < 0, "release velocity should carry the element");
  assert.ok(next.velocity < 0);
}],
  ["runSwipeSettle animates to target and calls onDone once", () => {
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
}],
]);

testGroup("gestures: runSwipeSettle can be cancelled mid-flight (interruptível) (+1)", [
  ["runSwipeSettle can be cancelled mid-flight (interruptível)", () => {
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
}],
  ["runSwipeSettle jumps straight to target under reduced motion", () => {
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
}],
]);

function run(events) {
  let state = initialFabPressState;
  const actions = [];
  for (const event of events) {
    const result = reduceFabPress(state, event);
    state = result.state;
    actions.push(result.action);
  }
  return { state, actions };
}

testGroup("gestures: toque simples continua sendo a ação primária (+2)", [
  ["toque simples continua sendo a ação primária", () => {
  const { actions } = run([
    { type: "down" },
    { type: "up" },
    { type: "click" },
  ]);

  assert.deepEqual(actions, ["none", "none", "primary"]);
}],
  ["a pressão longa abre o menu no ato, sem depender do pointerup", () => {
  const { actions } = run([
    { type: "down" },
    { type: "longPress" },
  ]);

  assert.deepEqual(actions, ["none", "openMenu"]);
}],
  ["pressão longa abre o menu e o click atrasado não fecha", () => {
  const { actions } = run([
    { type: "down" },
    { type: "longPress" },
    { type: "up" },
    { type: "click" },
  ]);

  assert.deepEqual(actions, ["none", "openMenu", "none", "none"]);
}],
]);

testGroup("gestures: pointerleave entre o up e o click não quebra o toque longo (+2)", [
  ["pointerleave entre o up e o click não quebra o toque longo", () => {
  const { actions } = run([
    { type: "down" },
    { type: "longPress" },
    { type: "up" },
    { type: "cancel" },
    { type: "click" },
  ]);

  assert.deepEqual(actions, ["none", "openMenu", "none", "none", "none"]);
}],
  ["pointercancel antes do pointerup não impede o menu", () => {
  const { actions } = run([
    { type: "down" },
    { type: "longPress" },
    { type: "cancel" },
    { type: "click" },
  ]);

  assert.deepEqual(actions, ["none", "openMenu", "none", "none"]);
}],
  ["pointercancel no meio da pressão não abre o menu", () => {
  const { actions } = run([
    { type: "down" },
    { type: "cancel" },
    { type: "click" },
  ]);

  assert.deepEqual(actions, ["none", "none", "primary"]);
}],
]);

testGroup("gestures: click atrasado do toque longo é descartado uma única vez (+2)", [
  ["click atrasado do toque longo é descartado uma única vez", () => {
  const { actions } = run([
    { type: "down" },
    { type: "longPress" },
    { type: "up" },
    { type: "click" },
    { type: "down" },
    { type: "up" },
    { type: "click" },
  ]);

  assert.deepEqual(actions, [
    "none",
    "openMenu",
    "none",
    "none",
    "none",
    "none",
    "primary",
  ]);
}],
  ["arrastar o dedo antes do tempo cancela e o toque vira ação primária", () => {
  const { actions } = run([
    { type: "down" },
    { type: "cancel" },
    { type: "up" },
    { type: "click" },
  ]);

  assert.deepEqual(actions, ["none", "none", "none", "primary"]);
}],
  ["sem click depois do toque longo, o próximo toque ainda funciona", () => {
  const { actions } = run([
    { type: "down" },
    { type: "longPress" },
    { type: "up" },
    { type: "down" },
    { type: "up" },
    { type: "click" },
  ]);

  assert.deepEqual(actions, [
    "none",
    "openMenu",
    "none",
    "none",
    "none",
    "primary",
  ]);
}],
]);

test("pressão longa repetida no mesmo toque abre o menu uma única vez", () => {
  const { actions } = run([
    { type: "down" },
    { type: "longPress" },
    { type: "longPress" },
  ]);

  assert.deepEqual(actions, ["none", "openMenu", "none"]);
});
