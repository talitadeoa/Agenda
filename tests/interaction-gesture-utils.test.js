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

test("shouldStartHorizontalSwipe and shouldPreventHorizontalScroll respect movement thresholds", () => {
  assert.equal(shouldStartHorizontalSwipe(13, 5), true);
  assert.equal(shouldStartHorizontalSwipe(11, 2), false);
  assert.equal(shouldStartHorizontalSwipe(20, 19), false);

  assert.equal(shouldPreventHorizontalScroll(true, 18, 9), true);
  assert.equal(shouldPreventHorizontalScroll(false, 18, 9), false);
  assert.equal(shouldPreventHorizontalScroll(true, 9, 18), false);
});

test("shouldOpenFromEdgeSwipe only opens from allowed side zones", () => {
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
});

test("shouldTriggerOverlayBackSwipe enforces edge guard and horizontal intent", () => {
  assert.equal(shouldTriggerOverlayBackSwipe({ startX: 30, dx: 70, dy: 10 }), true);
  assert.equal(shouldTriggerOverlayBackSwipe({ startX: 10, dx: 70, dy: 10 }), false);
  assert.equal(shouldTriggerOverlayBackSwipe({ startX: 30, dx: 50, dy: 10 }), false);
  assert.equal(shouldTriggerOverlayBackSwipe({ startX: 30, dx: 70, dy: 50 }), false);
});

test("resolvePageSwipeDeleteAction returns open/close/null deterministically", () => {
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
});

test("backlog drag helpers clamp ratio, close with threshold and snap predictably", () => {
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
});

test("shouldCloseBacklogFromFlick closes on a fast downward throw", () => {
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
});


test("resolveCalendarSwipeAction distinguishes horizontal navigation from scroll", () => {
  assert.equal(resolveCalendarSwipeAction({ dx: 60, dy: 8 }), "previous");
  assert.equal(resolveCalendarSwipeAction({ dx: -60, dy: 8 }), "next");
  assert.equal(resolveCalendarSwipeAction({ dx: 40, dy: 4 }), null);
  assert.equal(resolveCalendarSwipeAction({ dx: 60, dy: 50 }), null);
});

test("resolveTimeBlockGesture separates tap, horizontal swipe and drag", () => {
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
});
