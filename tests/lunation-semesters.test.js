import test from "node:test";
import assert from "node:assert/strict";

import {
  SEMESTER_COUNT,
  applySemesterResistance,
  clampSemester,
  getSemesterSwipeTarget,
  lunationSemester,
  semesterLabel,
  splitBySemester,
} from "../app/features/lunations/domain/lunationSemesters.ts";

const moon = (date) => ({
  date,
  stage: "full",
  signSymbol: null,
  signName: null,
  emoji: "🌕",
});

test("lunationSemester splits the year in two halves", () => {
  assert.equal(SEMESTER_COUNT, 2);
  assert.equal(lunationSemester("2026-01-03"), 0);
  assert.equal(lunationSemester("2026-06-29"), 0);
  assert.equal(lunationSemester("2026-07-01"), 1);
  assert.equal(lunationSemester("2026-12-31"), 1);
});

test("splitBySemester keeps the chronological order inside each half", () => {
  const buckets = splitBySemester([
    moon("2026-01-03"),
    moon("2026-08-12"),
    moon("2026-03-19"),
    moon("2026-11-24"),
  ]);

  assert.deepEqual(
    buckets.map((bucket) => bucket.map((entry) => entry.date)),
    [
      ["2026-01-03", "2026-03-19"],
      ["2026-08-12", "2026-11-24"],
    ],
  );
});

test("splitBySemester always returns one bucket per semester", () => {
  assert.deepEqual(splitBySemester([]), [[], []]);
  assert.deepEqual(splitBySemester([moon("2026-09-05")]), [
    [],
    [moon("2026-09-05")],
  ]);
});

test("clampSemester keeps the index inside the available semesters", () => {
  assert.equal(clampSemester(-3), 0);
  assert.equal(clampSemester(0), 0);
  assert.equal(clampSemester(1), 1);
  assert.equal(clampSemester(7), 1);
});

test("semesterLabel names the months of each half", () => {
  assert.equal(semesterLabel(0), "JAN – JUN");
  assert.equal(semesterLabel(1), "JUL – DEZ");
  assert.equal(semesterLabel(9), "JUL – DEZ");
});

test("getSemesterSwipeTarget moves on a long drag past the threshold", () => {
  assert.equal(getSemesterSwipeTarget(0, -90, 0), 1);
  assert.equal(getSemesterSwipeTarget(1, 90, 0), 0);
});

test("getSemesterSwipeTarget ignores short and slow drags", () => {
  assert.equal(getSemesterSwipeTarget(0, -20, 0), 0);
  assert.equal(getSemesterSwipeTarget(0, 20, 0), 0);
});

test("getSemesterSwipeTarget honors a fast flick regardless of distance", () => {
  assert.equal(getSemesterSwipeTarget(0, -16, -0.9), 1);
  assert.equal(getSemesterSwipeTarget(1, 16, 0.9), 0);
});

test("getSemesterSwipeTarget never leaves the semester range", () => {
  assert.equal(getSemesterSwipeTarget(0, 120, 0), 0);
  assert.equal(getSemesterSwipeTarget(1, -120, 0), 1);
});

test("applySemesterResistance rubber-bands past the edges", () => {
  assert.equal(applySemesterResistance(-40, false, true), -40);
  assert.equal(applySemesterResistance(40, true, false), 40);

  const clamped = applySemesterResistance(-40, true, false);
  assert.ok(clamped < 0 && clamped > -40);

  const clampedRight = applySemesterResistance(40, false, true);
  assert.ok(clampedRight > 0 && clampedRight < 40);
});
