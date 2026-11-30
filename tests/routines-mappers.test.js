import test from "node:test";
import assert from "node:assert/strict";
import {
  toRoutineFrequencyConfig,
  mapDbRoutineRow,
  routineFieldsFromFrequencyConfig,
} from "../app/api/routines.ts";

test("weekly serializes days + weekInterval", () => {
  const cfg = toRoutineFrequencyConfig({
    id: "1",
    text: "x",
    type: "weekly",
    days: [1, 3],
    weekInterval: 2,
  });
  assert.deepEqual(cfg, { days: [1, 3], weekInterval: 2 });
});

test("monthly serializes monthDays + lastDayOfMonth", () => {
  const cfg = toRoutineFrequencyConfig({
    id: "1",
    text: "x",
    type: "monthly",
    monthDays: [5, 20],
    lastDayOfMonth: true,
  });
  assert.deepEqual(cfg, { monthDays: [5, 20], lastDayOfMonth: true });
});

test("monthly maps legacy monthlyDay into monthDays", () => {
  const r = mapDbRoutineRow({
    id: "1",
    text: "x",
    type: "monthly",
    frequency_config: { monthlyDay: 10 },
  });
  assert.deepEqual(r.monthDays, [10]);
});

test("round-trip keeps weekly shape", () => {
  const weekly = { id: "1", text: "x", type: "weekly", days: [2], weekInterval: 3 };
  const back = mapDbRoutineRow({
    id: "1",
    text: "x",
    type: "weekly",
    frequency_config: toRoutineFrequencyConfig(weekly),
  });
  assert.deepEqual(back.days, [2]);
  assert.equal(back.weekInterval, 3);
});

test("routineFieldsFromFrequencyConfig maps moon_phase to moonPhase", () => {
  assert.deepEqual(routineFieldsFromFrequencyConfig({ moon_phase: "last-quarter" }), {
    moonPhase: "last-quarter",
  });
  assert.deepEqual(routineFieldsFromFrequencyConfig({ moonPhase: "new" }), {
    moonPhase: "new",
  });
});

test("lunar round-trip keeps the moon phase", () => {
  const cfg = toRoutineFrequencyConfig({
    id: "1",
    text: "x",
    type: "lunar",
    moonPhase: "last-quarter",
  });
  assert.deepEqual(cfg, { moon_phase: "last-quarter" });

  const back = mapDbRoutineRow({
    id: "1",
    text: "x",
    type: "lunar",
    frequency_config: cfg,
  });
  assert.equal(back.moonPhase, "last-quarter");
});
