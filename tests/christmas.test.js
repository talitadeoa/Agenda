import test from "node:test";
import assert from "node:assert/strict";

import {
  getChristmasSeasonWindow,
  isChristmasSeason,
} from "../app/shared/utils/christmas.ts";

test("Christmas season opens two months before Christmas and lasts until January 7", () => {
  assert.equal(isChristmasSeason(new Date(2026, 9, 24, 23, 59, 59, 999)), false);
  assert.equal(isChristmasSeason(new Date(2026, 9, 25, 0, 0, 0, 0)), true);
  assert.equal(isChristmasSeason(new Date(2026, 11, 25, 23, 59, 59, 999)), true);
  assert.equal(isChristmasSeason(new Date(2026, 11, 31, 23, 59, 59, 999)), true);
  assert.equal(isChristmasSeason(new Date(2027, 0, 7, 23, 59, 59, 999)), true);
  assert.equal(isChristmasSeason(new Date(2027, 0, 8, 0, 0, 0, 0)), false);
  assert.equal(isChristmasSeason(new Date(2026, 0, 1, 12)), true);
  assert.equal(isChristmasSeason(new Date(2026, 0, 8, 12)), false);
  assert.equal(isChristmasSeason(new Date(2026, 8, 22, 12)), false);
});

test("getChristmasSeasonWindow returns the local October 25 to January 7 window", () => {
  const { start, end } = getChristmasSeasonWindow(2027);

  assert.equal(start.getFullYear(), 2027);
  assert.equal(start.getMonth(), 9);
  assert.equal(start.getDate(), 25);
  assert.equal(start.getHours(), 0);
  assert.equal(end.getFullYear(), 2028);
  assert.equal(end.getMonth(), 0);
  assert.equal(end.getDate(), 7);
  assert.equal(end.getHours(), 23);
  assert.equal(end.getMinutes(), 59);
});

test("isChristmasSeason rejects an invalid date", () => {
  assert.equal(isChristmasSeason(new Date(Number.NaN)), false);
});
