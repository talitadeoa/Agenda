import test from "node:test";
import assert from "node:assert/strict";
import { sanitizeRoutine } from "../app/shared/utils/validation.ts";

test("sanitizeRoutine preserves lunar type and moonPhase", () => {
  const r = sanitizeRoutine({ type: "lunar", text: "Lua", moonPhase: "full" });
  assert.equal(r.type, "lunar");
  assert.equal(r.moonPhase, "full");
});

test("sanitizeRoutine preserves monthDays and lastDayOfMonth", () => {
  const r = sanitizeRoutine({ type: "monthly", text: "x", monthDays: [5, 20, 40], lastDayOfMonth: true });
  assert.deepEqual(r.monthDays, [5, 20]);
  assert.equal(r.lastDayOfMonth, true);
});

test("sanitizeRoutine falls back to daily for unknown type", () => {
  const r = sanitizeRoutine({ type: "nope", text: "x" });
  assert.equal(r.type, "daily");
});
