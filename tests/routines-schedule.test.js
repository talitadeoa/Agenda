import test from "node:test";
import assert from "node:assert/strict";
import {
  matchesRoutine,
  matchesLunarRoutine,
  isLastDayOfMonth,
} from "../app/features/routines/domain/routineSchedule.ts";

const d = (y, m, day) => new Date(y, m - 1, day, 12);

test("daily matches only selected weekdays", () => {
  const r = { id: "1", text: "x", type: "daily", days: [1, 3] };
  assert.equal(matchesRoutine(r, d(2026, 10, 12)), true); // segunda
  assert.equal(matchesRoutine(r, d(2026, 10, 13)), false); // terça
});

test("weekly matches selected weekdays every 1 week", () => {
  const r = {
    id: "1",
    text: "x",
    type: "weekly",
    days: [1, 3],
    weekInterval: 1,
    startDate: "2026-10-12",
  };
  assert.equal(matchesRoutine(r, d(2026, 10, 12)), true); // seg (semana inicial)
  assert.equal(matchesRoutine(r, d(2026, 10, 14)), true); // qua
  assert.equal(matchesRoutine(r, d(2026, 10, 19)), true); // seg da semana seguinte
});

test("weekly interval=2 skips the off week", () => {
  const r = {
    id: "1",
    text: "x",
    type: "weekly",
    days: [1, 3],
    weekInterval: 2,
    startDate: "2026-10-12",
  };
  assert.equal(matchesRoutine(r, d(2026, 10, 12)), true); // semana 0 (on)
  assert.equal(matchesRoutine(r, d(2026, 10, 14)), true); // semana 0 (on)
  assert.equal(matchesRoutine(r, d(2026, 10, 19)), false); // semana 1 (off)
  assert.equal(matchesRoutine(r, d(2026, 10, 26)), true); // semana 2 (on)
});

test("weekly without days falls back to startDate weekday", () => {
  const r = {
    id: "1",
    text: "x",
    type: "weekly",
    weekInterval: 1,
    startDate: "2026-10-12",
  };
  assert.equal(matchesRoutine(r, d(2026, 10, 12)), true);
  assert.equal(matchesRoutine(r, d(2026, 10, 13)), false);
});

test("biweekly matches selected weekdays every 2 weeks", () => {
  const r = { id: "1", text: "x", type: "biweekly", days: [1], startDate: "2026-10-12" };
  assert.equal(matchesRoutine(r, d(2026, 10, 12)), true);
  assert.equal(matchesRoutine(r, d(2026, 10, 19)), false);
  assert.equal(matchesRoutine(r, d(2026, 10, 26)), true);
});

test("monthly matches multiple days and last day", () => {
  const multi = { id: "1", text: "x", type: "monthly", monthDays: [5, 20] };
  assert.equal(matchesRoutine(multi, d(2026, 10, 5)), true);
  assert.equal(matchesRoutine(multi, d(2026, 10, 6)), false);

  const last = { id: "2", text: "x", type: "monthly", lastDayOfMonth: true };
  assert.equal(matchesRoutine(last, d(2026, 10, 31)), true); // outubro tem 31
  assert.equal(matchesRoutine(last, d(2026, 11, 30)), true); // novembro tem 30
  assert.equal(matchesRoutine(last, d(2026, 11, 29)), false);
});

test("monthly legacy monthlyDay still works", () => {
  const legacy = { id: "1", text: "x", type: "monthly", monthlyDay: 10 };
  assert.equal(matchesRoutine(legacy, d(2026, 10, 10)), true);
  assert.equal(matchesRoutine(legacy, d(2026, 10, 11)), false);
});

test("isLastDayOfMonth detects month end", () => {
  assert.equal(isLastDayOfMonth(d(2026, 2, 28)), true); // 2026 não é bissexto
  assert.equal(isLastDayOfMonth(d(2026, 2, 27)), false);
});

test("matchesLunarRoutine compares phase from lunar data", () => {
  const lunarData = { "2026-10-12": { emoji: "🌕" } };
  const r = { id: "1", text: "x", type: "lunar", moonPhase: "full" };
  assert.equal(matchesLunarRoutine(r, d(2026, 10, 12), lunarData), true);
  assert.equal(matchesLunarRoutine(r, d(2026, 10, 13), lunarData), false);
});
