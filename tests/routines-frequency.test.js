import test from "node:test";
import assert from "node:assert/strict";

import {
  normalizeRoutineForType,
  buildFrequencyConfig,
} from "../app/features/routines/store/routineNormalization.ts";
import {
  toRoutineFrequencyConfig,
  mapDbRoutineRow,
  routineFieldsFromFrequencyConfig,
} from "../app/api/routines.ts";

test("normalizeRoutineForType mantém weekly/monthly e migra monthlyDay legado", () => {
  const weekly = normalizeRoutineForType({ id: "1", text: "x", type: "weekly" });
  assert.deepEqual(weekly.days, [1, 2, 3, 4, 5]);
  assert.equal(weekly.weekInterval, 1);

  const monthly = normalizeRoutineForType({
    id: "1",
    text: "x",
    type: "monthly",
    monthDays: [5],
    lastDayOfMonth: true,
  });
  assert.deepEqual(monthly.monthDays, [5]);
  assert.equal(monthly.lastDayOfMonth, true);

  const legacy = normalizeRoutineForType({
    id: "1",
    text: "x",
    type: "monthly",
    monthlyDay: 12,
  });
  assert.deepEqual(legacy.monthDays, [12]);
});

test("buildFrequencyConfig serializa monthly", () => {
  const cfg = buildFrequencyConfig({ id: "1", text: "x", type: "monthly", monthDays: [5, 20] });
  assert.deepEqual(cfg, { monthDays: [5, 20], lastDayOfMonth: false });
});

test("toRoutineFrequencyConfig serializa weekly, monthly e lunar", () => {
  assert.deepEqual(
    toRoutineFrequencyConfig({
      id: "1",
      text: "x",
      type: "weekly",
      days: [1, 3],
      weekInterval: 2,
    }),
    { days: [1, 3], weekInterval: 2 },
  );
  assert.deepEqual(
    toRoutineFrequencyConfig({
      id: "1",
      text: "x",
      type: "monthly",
      monthDays: [5, 20],
      lastDayOfMonth: true,
    }),
    { monthDays: [5, 20], lastDayOfMonth: true },
  );
  assert.deepEqual(
    toRoutineFrequencyConfig({ id: "1", text: "x", type: "lunar", moonPhase: "last-quarter" }),
    { moon_phase: "last-quarter" },
  );
});

test("mapDbRoutineRow lê weekly, monthly legado e lunar", () => {
  const legacy = mapDbRoutineRow({
    id: "1",
    text: "x",
    type: "monthly",
    frequency_config: { monthlyDay: 10 },
  });
  assert.deepEqual(legacy.monthDays, [10]);

  const weekly = { id: "1", text: "x", type: "weekly", days: [2], weekInterval: 3 };
  const backWeekly = mapDbRoutineRow({
    id: "1",
    text: "x",
    type: "weekly",
    frequency_config: toRoutineFrequencyConfig(weekly),
  });
  assert.deepEqual(backWeekly.days, [2]);
  assert.equal(backWeekly.weekInterval, 3);

  const backLunar = mapDbRoutineRow({
    id: "1",
    text: "x",
    type: "lunar",
    frequency_config: { moon_phase: "last-quarter" },
  });
  assert.equal(backLunar.moonPhase, "last-quarter");
});

test("routineFieldsFromFrequencyConfig maps moon_phase to moonPhase", () => {
  assert.deepEqual(routineFieldsFromFrequencyConfig({ moon_phase: "last-quarter" }), {
    moonPhase: "last-quarter",
  });
  assert.deepEqual(routineFieldsFromFrequencyConfig({ moonPhase: "new" }), {
    moonPhase: "new",
  });
});
