import test from "node:test";
import assert from "node:assert/strict";

import { isLunationNote, lunationNoteId } from "../app/shared/utils/lunarUtils.ts";
import {
  SEMESTER_COUNT,
  applySemesterResistance,
  clampSemester,
  getSemesterSwipeTarget,
  lunationSemester,
  semesterLabel,
  splitBySemester,
} from "../app/features/lunations/domain/lunationSemesters.ts";
import { testGroup } from "./helpers/test.js";

const moon = (date) => ({
  date,
  stage: "full",
  signSymbol: null,
  signName: null,
  emoji: "🌕",
});

testGroup("lunations: lunationSemester splits the year in two halves (+2)", [
  ["lunationSemester splits the year in two halves", () => {
  assert.equal(SEMESTER_COUNT, 2);
  assert.equal(lunationSemester("2026-01-03"), 0);
  assert.equal(lunationSemester("2026-06-29"), 0);
  assert.equal(lunationSemester("2026-07-01"), 1);
  assert.equal(lunationSemester("2026-12-31"), 1);
}],
  ["splitBySemester keeps the chronological order inside each half", () => {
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
}],
  ["splitBySemester always returns one bucket per semester", () => {
  assert.deepEqual(splitBySemester([]), [[], []]);
  assert.deepEqual(splitBySemester([moon("2026-09-05")]), [
    [],
    [moon("2026-09-05")],
  ]);
}],
]);

testGroup("lunations: clampSemester keeps the index inside the available semesters (+2)", [
  ["clampSemester keeps the index inside the available semesters", () => {
  assert.equal(clampSemester(-3), 0);
  assert.equal(clampSemester(0), 0);
  assert.equal(clampSemester(1), 1);
  assert.equal(clampSemester(7), 1);
}],
  ["semesterLabel names the months of each half", () => {
  assert.equal(semesterLabel(0), "JAN – JUN");
  assert.equal(semesterLabel(1), "JUL – DEZ");
  assert.equal(semesterLabel(9), "JUL – DEZ");
}],
  ["getSemesterSwipeTarget moves on a long drag past the threshold", () => {
  assert.equal(getSemesterSwipeTarget(0, -90, 0), 1);
  assert.equal(getSemesterSwipeTarget(1, 90, 0), 0);
}],
]);

testGroup("lunations: getSemesterSwipeTarget ignores short and slow drags (+2)", [
  ["getSemesterSwipeTarget ignores short and slow drags", () => {
  assert.equal(getSemesterSwipeTarget(0, -20, 0), 0);
  assert.equal(getSemesterSwipeTarget(0, 20, 0), 0);
}],
  ["getSemesterSwipeTarget honors a fast flick regardless of distance", () => {
  assert.equal(getSemesterSwipeTarget(0, -16, -0.9), 1);
  assert.equal(getSemesterSwipeTarget(1, 16, 0.9), 0);
}],
  ["getSemesterSwipeTarget never leaves the semester range", () => {
  assert.equal(getSemesterSwipeTarget(0, 120, 0), 0);
  assert.equal(getSemesterSwipeTarget(1, -120, 0), 1);
}],
]);

testGroup("lunations: applySemesterResistance rubber-bands past the edges (+2)", [
  ["applySemesterResistance rubber-bands past the edges", () => {
  assert.equal(applySemesterResistance(-40, false, true), -40);
  assert.equal(applySemesterResistance(40, true, false), 40);

  const clamped = applySemesterResistance(-40, true, false);
  assert.ok(clamped < 0 && clamped > -40);

  const clampedRight = applySemesterResistance(40, false, true);
  assert.ok(clampedRight > 0 && clampedRight < 40);
}],
  ["lunationNoteId is stable and UUID-shaped", () => {
  const id = lunationNoteId("2026-11-17");

  assert.equal(id, lunationNoteId("2026-11-17"));
  assert.match(
    id,
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-8[0-9a-f]{3}-[0-9a-f]{12}$/,
  );
}],
  ["lunationNoteId differs per date", () => {
  assert.notEqual(lunationNoteId("2026-11-17"), lunationNoteId("2026-11-18"));
}],
]);

testGroup("lunations: isLunationNote matches only the note created for that date (+2)", [
  ["isLunationNote matches only the note created for that date", () => {
  const id = lunationNoteId("2026-11-17");

  assert.equal(isLunationNote(id, "2026-11-17"), true);
  assert.equal(isLunationNote(id, "2026-11-18"), false);
  assert.equal(isLunationNote("another-id", "2026-11-17"), false);
}],
  ["mergeLunationTexts keeps edits made while a reload is in flight", async () => {
  const { mergeLunationTexts } = await import("../app/shared/utils/lunarUtils.ts");

  const loaded = { "2026-03-18": "", "2026-04-17": "nota antiga" };
  const current = { "2026-03-18": "nota recém-escrita" };
  const merged = mergeLunationTexts(loaded, current, new Set(["2026-03-18"]));

  assert.equal(merged["2026-03-18"], "nota recém-escrita");
  assert.equal(merged["2026-04-17"], "nota antiga");
}],
  ["mergeLunationTexts lets persisted values win when there is no pending edit", async () => {
  const { mergeLunationTexts } = await import("../app/shared/utils/lunarUtils.ts");

  const loaded = { "2026-03-18": "vinda do servidor" };
  const current = { "2026-03-18": "cache local antigo" };
  const merged = mergeLunationTexts(loaded, current, new Set());

  assert.equal(merged["2026-03-18"], "vinda do servidor");
}],
]);

test("mergeLunationTexts ignores dirty dates that are not cached yet", async () => {
  const { mergeLunationTexts } = await import("../app/shared/utils/lunarUtils.ts");

  const merged = mergeLunationTexts(
    { "2026-03-18": "servidor" },
    {},
    new Set(["2026-03-18"]),
  );

  assert.equal(merged["2026-03-18"], "servidor");
});
