import test from "node:test";
import assert from "node:assert/strict";

import { stageFromFraction } from "../app/shared/utils/lunarUtils.ts";
import { mainPhaseByStage } from "../app/shared/constants/lunar.ts";

const SYNODIC_MONTH_DAYS = 29.53059;
const SAMPLE_STEPS = 5000;

function mainPhaseShares() {
  const counts = { nova: 0, crescente: 0, cheia: 0, minguante: 0 };

  for (let step = 0; step < SAMPLE_STEPS; step += 1) {
    const stage = stageFromFraction(step / SAMPLE_STEPS);
    counts[mainPhaseByStage[stage]] += 1;
  }

  return Object.fromEntries(
    Object.entries(counts).map(([phase, count]) => [
      phase,
      (count / SAMPLE_STEPS) * SYNODIC_MONTH_DAYS,
    ]),
  );
}

test("stageFromFraction acerta as fases principais exatas", () => {
  assert.equal(stageFromFraction(0), "new");
  assert.equal(stageFromFraction(0.25), "first-quarter");
  assert.equal(stageFromFraction(0.5), "full");
  assert.equal(stageFromFraction(0.75), "last-quarter");
  assert.equal(stageFromFraction(null), "new");
  assert.equal(stageFromFraction(1), "new");
  assert.equal(stageFromFraction(-0.25), "last-quarter");
});

test("todos os oito estágios aparecem ao longo do ciclo", () => {
  const seen = new Set();
  for (let step = 0; step < SAMPLE_STEPS; step += 1) {
    seen.add(stageFromFraction(step / SAMPLE_STEPS));
  }

  assert.equal(seen.size, 8);
});

test("fases principais duram cerca de uma semana cada", () => {
  const days = mainPhaseShares();
  const values = Object.values(days);
  const shortest = Math.min(...values);
  const longest = Math.max(...values);

  // Um quarto do ciclo sinódico ≈ 7,4 dias.
  for (const [phase, duration] of Object.entries(days)) {
    assert.ok(
      duration >= 6.8 && duration <= 8.2,
      `${phase}: ${duration.toFixed(2)} dias por ciclo`,
    );
  }

  // Antes Nova/Cheia duravam ~3,6 dias contra ~11 dias de Crescente/Minguante.
  assert.ok(
    longest - shortest <= 1.2,
    `diferença entre fases: ${(longest - shortest).toFixed(2)} dias`,
  );
});

test("Lua Nova e Lua Cheia ficam maiores que os ~3,7 dias anteriores", () => {
  const days = mainPhaseShares();

  assert.ok(days.nova > 6.5, `nova: ${days.nova.toFixed(2)} dias`);
  assert.ok(days.cheia > 6.5, `cheia: ${days.cheia.toFixed(2)} dias`);
});
