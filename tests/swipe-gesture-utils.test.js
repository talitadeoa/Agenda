import test from "node:test";
import assert from "node:assert/strict";

import {
  SWIPE_OPEN_THRESHOLD_PX,
  SWIPE_REVEAL_PX,
  applySwipeResistance,
  getSwipeSettleTarget,
  getSwipeStartOffset,
  getSwipeReleaseVelocity,
  pushSwipeSample,
  shouldOpenSwipe,
  isTapWithinTolerance,
} from "../app/shared/utils/swipeOffset.ts";

test("getSwipeReleaseVelocity uses the sample window and ignores invalid timing", () => {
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
});

test("shouldOpenSwipe dismisses on distance or on a fast flick", () => {
  assert.equal(SWIPE_OPEN_THRESHOLD_PX, 42);

  // Curto em distância, mas rápido para a esquerda: abre.
  assert.equal(shouldOpenSwipe(-18, -0.6), true);
  // Longo em distância, mas o usuário puxou de volta rápido: fecha.
  assert.equal(shouldOpenSwipe(-70, 0.6), false);
  // Sem velocidade relevante, vale só a distância.
  assert.equal(shouldOpenSwipe(-70, 0.05), true);
  assert.equal(shouldOpenSwipe(-20, 0.05), false);
});

test("applySwipeResistance rubber-bands past both edges instead of stopping dead", () => {
  assert.equal(applySwipeResistance(-40), -40);
  assert.equal(applySwipeResistance(0), 0);

  // Puxando para a direita (além de fechado) o deslocamento é reduzido.
  assert.equal(applySwipeResistance(20), 5);

  // Puxando além da largura revelada o excesso também é reduzido.
  assert.equal(applySwipeResistance(-100), -88);
});

test("pushSwipeSample keeps only the recent tail used for release velocity", () => {
  const samples = pushSwipeSample([], { x: 0, t: 0 });
  const withOld = pushSwipeSample(samples, { x: 10, t: 200 });
  const withNew = pushSwipeSample(withOld, { x: 40, t: 240 });

  // A amostra de t=0 é descartada: só a janela recente importa.
  assert.deepEqual(withNew, [
    { x: 10, t: 200 },
    { x: 40, t: 240 },
  ]);
  assert.equal(getSwipeReleaseVelocity(withNew), 0.75);
});

test("pushSwipeSample caps the buffer so a long press cannot dilute the flick", () => {
  let samples = [];
  for (let i = 0; i < 40; i += 1) {
    samples = pushSwipeSample(samples, { x: i * 4, t: i * 8 });
  }

  assert.equal(samples.length <= 5, true);
  assert.equal(samples[samples.length - 1].t, 39 * 8);
});

test("getSwipeSettleTarget snaps to open or closed using distance or velocity", () => {
  assert.equal(getSwipeSettleTarget(-SWIPE_OPEN_THRESHOLD_PX - 10, 0), -SWIPE_REVEAL_PX);
  assert.equal(getSwipeSettleTarget(-10, 0), 0);

  // Flick curto para a esquerda abre mesmo sem passar do threshold.
  assert.equal(getSwipeSettleTarget(-12, -0.9), -SWIPE_REVEAL_PX);
  // Flick de volta para a direita fecha mesmo já revelado.
  assert.equal(getSwipeSettleTarget(-SWIPE_REVEAL_PX, 0.9), 0);
});

test("isTapWithinTolerance separa toque de deslize", () => {
  assert.equal(isTapWithinTolerance(100, 100, 104, 107), true);
  assert.equal(isTapWithinTolerance(100, 100, 111, 100), false);
  assert.equal(isTapWithinTolerance(100, 100, 100, 111), false);
  assert.equal(isTapWithinTolerance(100, 100, 100, 120), false);
});
