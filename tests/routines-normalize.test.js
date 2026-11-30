import test from "node:test";
import assert from "node:assert/strict";
import {
  normalizeRoutineForType,
  buildFrequencyConfig,
} from "../app/features/routines/store/routineNormalization.ts";

test("weekly keeps days and interval; defaults days to Mon-Fri", () => {
  const r = normalizeRoutineForType({ id: "1", text: "x", type: "weekly" });
  assert.deepEqual(r.days, [1, 2, 3, 4, 5]);
  assert.equal(r.weekInterval, 1);
});

test("monthly keeps monthDays and lastDayOfMonth", () => {
  const r = normalizeRoutineForType({
    id: "1",
    text: "x",
    type: "monthly",
    monthDays: [5],
    lastDayOfMonth: true,
  });
  assert.deepEqual(r.monthDays, [5]);
  assert.equal(r.lastDayOfMonth, true);
});

test("monthly legacy monthlyDay becomes monthDays", () => {
  const r = normalizeRoutineForType({ id: "1", text: "x", type: "monthly", monthlyDay: 12 });
  assert.deepEqual(r.monthDays, [12]);
});

test("buildFrequencyConfig serializes monthly", () => {
  const cfg = buildFrequencyConfig({
    id: "1",
    text: "x",
    type: "monthly",
    monthDays: [5, 20],
  });
  assert.deepEqual(cfg, { monthDays: [5, 20], lastDayOfMonth: false });
});
