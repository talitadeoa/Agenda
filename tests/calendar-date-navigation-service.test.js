import test from "node:test";
import assert from "node:assert/strict";

import {
  resolveSelectedDateState,
  shiftDateByDays,
} from "../app/features/calendar/store/dateNavigationService.ts";

test("resolveSelectedDateState prefers route date when provided", () => {
  const result = resolveSelectedDateState({
    dateParam: "2026-02-20",
    now: new Date("2026-02-26T10:00:00.000Z"),
  });

  assert.equal(result.selectedDateStr, "2026-02-20");
  assert.equal(result.selectedDate.toISOString().slice(0, 10), "2026-02-20");
});

test("resolveSelectedDateState falls back to formatted current date", () => {
  const result = resolveSelectedDateState({
    dateParam: "",
    now: new Date("2026-02-26T10:00:00.000Z"),
  });

  assert.equal(result.selectedDateStr, "2026-02-26");
  assert.equal(result.selectedDate.toISOString().slice(0, 10), "2026-02-26");
});

test("shiftDateByDays returns a new date shifted by delta", () => {
  const base = new Date("2026-02-26T10:00:00.000Z");
  const shifted = shiftDateByDays(base, -2);

  assert.equal(shifted.toISOString().slice(0, 10), "2026-02-24");
  assert.equal(base.toISOString().slice(0, 10), "2026-02-26");
});

