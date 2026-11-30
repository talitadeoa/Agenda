import test from "node:test";
import assert from "node:assert/strict";

import { createLunarCache } from "../app/features/calendar/store/lunarCache.ts";

function day(date, phase = "full") {
  return { date, phase };
}

test("createLunarCache reuses month cache across repeated day lookups", () => {
  let monthCalls = 0;

  const cache = createLunarCache({
    computeMonth(year, monthIndex) {
      monthCalls += 1;
      assert.equal(year, 2026);
      assert.equal(monthIndex, 1);
      return {
        "2026-02-20": day("2026-02-20", "new"),
      };
    },
    computeDay(dateStr) {
      return day(dateStr, "fallback");
    },
  });

  assert.deepEqual(cache.getLunarDay("2026-02-20"), day("2026-02-20", "new"));
  assert.deepEqual(cache.getLunarDay("2026-02-20"), day("2026-02-20", "new"));
  assert.equal(monthCalls, 1);
});

test("createLunarCache preloads unique months once in batched getLunarDays", () => {
  let monthCalls = 0;
  let dayCalls = 0;

  const cache = createLunarCache({
    computeMonth(year, monthIndex) {
      monthCalls += 1;
      return {
        [`${year}-${String(monthIndex + 1).padStart(2, "0")}-10`]: day(
          `${year}-${String(monthIndex + 1).padStart(2, "0")}-10`,
          "cached",
        ),
      };
    },
    computeDay(dateStr) {
      dayCalls += 1;
      return day(dateStr, "fallback");
    },
  });

  const out = cache.getLunarDays([
    "2026-02-10",
    "2026-02-11",
    "2026-03-10",
  ]);

  assert.equal(monthCalls, 2);
  assert.equal(dayCalls, 1);
  assert.deepEqual(out["2026-02-10"], day("2026-02-10", "cached"));
  assert.deepEqual(out["2026-02-11"], day("2026-02-11", "fallback"));
  assert.deepEqual(out["2026-03-10"], day("2026-03-10", "cached"));
});

test("createLunarCache falls back to single-day computation when date is missing from month map", () => {
  let fallbackCalls = 0;

  const cache = createLunarCache({
    computeMonth() {
      return {
        "2026-04-01": day("2026-04-01", "cached"),
      };
    },
    computeDay(dateStr) {
      fallbackCalls += 1;
      return day(dateStr, "fallback");
    },
  });

  assert.deepEqual(cache.getLunarDay("2026-04-03"), day("2026-04-03", "fallback"));
  assert.equal(fallbackCalls, 1);
});
