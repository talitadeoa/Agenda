import test from "node:test";
import assert from "node:assert/strict";

import {
  formatDayTitle,
  formatDayTitleCompact,
  formatWeekRangeLabel,
  formatWeekRangeLabelCompact,
} from "../app/shared/utils/dateUtils.ts";
import {
  createDoubleTapActionHandler,
  shouldShowGoToToday,
} from "../app/layouts/mobile/calendarSheetUtils.ts";
import { createLunarCache } from "../app/features/calendar/store/lunarCache.ts";
import {
  resolveSelectedDateState,
  shiftDateByDays,
} from "../app/features/calendar/store/dateNavigationService.ts";
import { testGroup } from "./helpers/test.js";

function day(date, phase = "full") {
  return { date, phase };
}

testGroup("calendar: shouldShowGoToToday hides action when selected date is today (+2)", [
  ["shouldShowGoToToday hides action when selected date is today", () => {
  const now = new Date("2026-02-26T10:00:00.000Z");
  const selectedDate = new Date("2026-02-26T12:00:00.000Z");

  assert.equal(shouldShowGoToToday(selectedDate, now), false);
}],
  ["shouldShowGoToToday shows action when selected date differs from today", () => {
  const now = new Date("2026-02-26T10:00:00.000Z");
  const selectedDate = new Date("2026-02-24T12:00:00.000Z");

  assert.equal(shouldShowGoToToday(selectedDate, now), true);
}],
  ["createDoubleTapActionHandler triggers single tap action after threshold", () => {
  const calls = [];
  let clock = 1000;
  let nextTimerId = 0;
  const pendingTimers = new Map();

  const gesture = createDoubleTapActionHandler({
    onSingleTap: () => calls.push("single"),
    onDoubleTap: () => calls.push("double"),
    thresholdMs: 220,
    now: () => clock,
    setTimeoutFn: (callback) => {
      const id = ++nextTimerId;
      pendingTimers.set(id, callback);
      return id;
    },
    clearTimeoutFn: (id) => {
      pendingTimers.delete(id);
    },
  });

  gesture.handleTap();
  assert.deepEqual(calls, []);
  assert.equal(pendingTimers.size, 1);

  const [timerId, callback] = pendingTimers.entries().next().value;
  pendingTimers.delete(timerId);
  callback();
  assert.deepEqual(calls, ["single"]);
}],
]);

testGroup("calendar: createDoubleTapActionHandler triggers double tap action and cancels pending single tap (+2)", [
  ["createDoubleTapActionHandler triggers double tap action and cancels pending single tap", () => {
  const calls = [];
  let clock = 1000;
  let nextTimerId = 0;
  const pendingTimers = new Map();

  const gesture = createDoubleTapActionHandler({
    onSingleTap: () => calls.push("single"),
    onDoubleTap: () => calls.push("double"),
    thresholdMs: 220,
    now: () => clock,
    setTimeoutFn: (callback) => {
      const id = ++nextTimerId;
      pendingTimers.set(id, callback);
      return id;
    },
    clearTimeoutFn: (id) => {
      pendingTimers.delete(id);
    },
  });

  gesture.handleTap();
  clock = 1150;
  gesture.handleTap();

  assert.deepEqual(calls, ["double"]);
  assert.equal(pendingTimers.size, 0);
}],
  ["createLunarCache reuses month cache across repeated day lookups", () => {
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
}],
  ["createLunarCache preloads unique months once in batched getLunarDays", () => {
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
}],
]);

testGroup("calendar: createLunarCache falls back to single-day computation when date is missing from month map (+2)", [
  ["createLunarCache falls back to single-day computation when date is missing from month map", () => {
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
}],
  ["resolveSelectedDateState prefers route date when provided", () => {
  const result = resolveSelectedDateState({
    dateParam: "2026-02-20",
    now: new Date("2026-02-26T10:00:00.000Z"),
  });

  assert.equal(result.selectedDateStr, "2026-02-20");
  assert.equal(result.selectedDate.toISOString().slice(0, 10), "2026-02-20");
}],
  ["resolveSelectedDateState falls back to formatted current date", () => {
  const result = resolveSelectedDateState({
    dateParam: "",
    now: new Date("2026-02-26T10:00:00.000Z"),
  });

  assert.equal(result.selectedDateStr, "2026-02-26");
  assert.equal(result.selectedDate.toISOString().slice(0, 10), "2026-02-26");
}],
]);

testGroup("calendar: shiftDateByDays returns a new date shifted by delta (+2)", [
  ["shiftDateByDays returns a new date shifted by delta", () => {
  const base = new Date("2026-02-26T10:00:00.000Z");
  const shifted = shiftDateByDays(base, -2);

  assert.equal(shifted.toISOString().slice(0, 10), "2026-02-24");
  assert.equal(base.toISOString().slice(0, 10), "2026-02-26");
}],
  ["formatDayTitle renders weekday, day, month and year in pt-BR", () => {
  assert.equal(
    formatDayTitle(new Date(2026, 0, 5, 12)),
    "Segunda-feira, 05 de Janeiro de 2026",
  );
  assert.equal(
    formatDayTitle(new Date(2026, 0, 9, 12)),
    "Sexta-feira, 09 de Janeiro de 2026",
  );
}],
  ["formatDayTitle can omit the year", () => {
  assert.equal(
    formatDayTitle(new Date(2026, 0, 5, 12), { includeYear: false }),
    "Segunda-feira, 05 de Janeiro",
  );
}],
]);

testGroup("calendar: formatDayTitleCompact renders short weekday and day without padding (+2)", [
  ["formatDayTitleCompact renders short weekday and day without padding", () => {
  assert.equal(
    formatDayTitleCompact(new Date(2026, 0, 5, 12)),
    "seg, 5",
  );
  assert.equal(
    formatDayTitleCompact(new Date(2026, 0, 8, 12)),
    "qui, 8",
  );
  assert.equal(
    formatDayTitleCompact(new Date(2026, 0, 11, 12)),
    "dom, 11",
  );
}],
  ["formatWeekRangeLabel labels a week inside one month", () => {
  assert.equal(
    formatWeekRangeLabel([
      "2026-11-17",
      "2026-11-18",
      "2026-11-19",
      "2026-11-20",
      "2026-11-21",
      "2026-11-22",
      "2026-11-23",
    ]),
    "17 a 23 de Novembro",
  );
}],
  ["formatWeekRangeLabel shows both months when the week crosses a month", () => {
  assert.equal(
    formatWeekRangeLabel([
      "2026-11-30",
      "2026-12-01",
      "2026-12-02",
      "2026-12-03",
      "2026-12-04",
      "2026-12-05",
      "2026-12-06",
    ]),
    "30 de Novembro a 6 de Dezembro",
  );
  assert.equal(formatWeekRangeLabel([]), "");
}],
]);

test("formatWeekRangeLabelCompact shortens the week label for narrow headers", () => {
  assert.equal(
    formatWeekRangeLabelCompact([
      "2026-11-17",
      "2026-11-18",
      "2026-11-19",
      "2026-11-20",
      "2026-11-21",
      "2026-11-22",
      "2026-11-23",
    ]),
    "17 – 23 nov",
  );
  assert.equal(
    formatWeekRangeLabelCompact([
      "2026-11-30",
      "2026-12-01",
      "2026-12-02",
      "2026-12-03",
      "2026-12-04",
      "2026-12-05",
      "2026-12-06",
    ]),
    "30 nov – 6 dez",
  );
  assert.equal(formatWeekRangeLabelCompact([]), "");
});
