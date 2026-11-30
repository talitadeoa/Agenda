import test from "node:test";
import assert from "node:assert/strict";

import { sanitizeMeta } from "../app/shared/utils/validation.ts";

const UUID = "11111111-1111-4111-8111-111111111111";

test("sanitizeMeta fills defaults for missing/invalid fields", () => {
  const meta = sanitizeMeta({ text: "Meta" });

  assert.equal(meta.text, "Meta");
  assert.equal(meta.period, "month");
  assert.equal(meta.texture, "aurora");
  assert.equal(meta.active, true);
  assert.equal(meta.id.length > 0, true);
});

test("sanitizeMeta keeps valid values and validates dates", () => {
  const meta = sanitizeMeta({
    id: UUID,
    text: "Correr",
    period: "month",
    months: [2, 1, 13, 2, 0],
    texture: "ocean",
    active: false,
    startDate: "2026-03-01",
    endDate: "not-a-date",
    order: 4,
  });

  assert.equal(meta.id, UUID);
  assert.equal(meta.period, "month");
  assert.deepEqual(meta.months, [1, 2]);
  assert.equal(meta.texture, "ocean");
  assert.equal(meta.active, false);
  assert.equal(meta.startDate, "2026-03-01");
  assert.equal(meta.endDate, undefined);
  assert.equal(meta.order, 4);
});

test("sanitizeMeta migrates quarter/semester to monthly recurrence", () => {
  const quarter = sanitizeMeta({ period: "quarter", startDate: "2026-04-10" });
  const semester = sanitizeMeta({ period: "semester", startDate: "2026-08-10" });

  assert.equal(quarter.period, "month");
  assert.deepEqual(quarter.months, [4, 5, 6]);
  assert.equal(semester.period, "month");
  assert.deepEqual(semester.months, [7, 8, 9, 10, 11, 12]);
});

test("sanitizeMeta strips html and falls back on unknown texture/period", () => {
  const meta = sanitizeMeta({
    text: "<b>Oi</b>",
    period: "decade",
    texture: "neon",
  });

  assert.equal(meta.text, "Oi");
  assert.equal(meta.period, "month");
  assert.equal(meta.texture, "aurora");
});

test("sanitizeMeta regenerates a non-uuid id", () => {
  const meta = sanitizeMeta({ id: "m1", text: "Meta" });

  assert.notEqual(meta.id, "m1");
  assert.match(
    meta.id,
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
  );
});
