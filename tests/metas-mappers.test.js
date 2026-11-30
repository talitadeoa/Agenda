import test from "node:test";
import assert from "node:assert/strict";

import { mapDbMetaRow, toDbMetaRow } from "../app/api/metas.ts";

const UUID = "11111111-1111-4111-8111-111111111111";

test("mapDbMetaRow maps a snake_case row to Meta", () => {
  const meta = mapDbMetaRow({
    id: UUID,
    text: "Meta",
    period: "week",
    start_date: "2026-03-01",
    end_date: null,
    texture: "forest",
    active: false,
    order: 2,
  });

  assert.equal(meta.id, UUID);
  assert.equal(meta.period, "week");
  assert.equal(meta.startDate, "2026-03-01");
  assert.equal(meta.endDate, undefined);
  assert.equal(meta.texture, "forest");
  assert.equal(meta.active, false);
  assert.equal(meta.order, 2);
});

test("mapDbMetaRow falls back on invalid period/texture", () => {
  const meta = mapDbMetaRow({
    id: UUID,
    text: "Meta",
    period: "decade",
    texture: "neon",
    active: true,
  });

  assert.equal(meta.period, "month");
  assert.equal(meta.texture, "aurora");
});

test("mapDbMetaRow maps monthly recurrence months", () => {
  const meta = mapDbMetaRow({
    id: UUID,
    text: "Meta",
    period: "month",
    months: [3, 1, 3],
    texture: "aurora",
    active: true,
  });

  assert.deepEqual(meta.months, [1, 3]);
});

test("mapDbMetaRow migrates legacy quarter/semester periods", () => {
  const quarter = mapDbMetaRow({
    id: UUID,
    text: "Q",
    period: "quarter",
    start_date: "2026-04-01",
    texture: "aurora",
    active: true,
  });
  const semester = mapDbMetaRow({
    id: UUID,
    text: "S",
    period: "semester",
    start_date: "2026-08-01",
    texture: "aurora",
    active: true,
  });

  assert.equal(quarter.period, "month");
  assert.deepEqual(quarter.months, [4, 5, 6]);
  assert.equal(semester.period, "month");
  assert.deepEqual(semester.months, [7, 8, 9, 10, 11, 12]);
});

test("mapDbMetaRow backfills fixed periods from created_at", () => {
  const meta = mapDbMetaRow({
    id: UUID,
    text: "Ano",
    period: "year",
    created_at: "2025-06-10T12:00:00.000Z",
    texture: "aurora",
    active: true,
  });

  assert.equal(meta.startDate, "2025-06-10");
});

test("mapDbMetaRow keeps custom metas without a start date", () => {
  const meta = mapDbMetaRow({
    id: UUID,
    text: "Custom",
    period: "custom",
    created_at: "2025-06-10T12:00:00.000Z",
    texture: "aurora",
    active: true,
  });

  assert.equal(meta.startDate, undefined);
});

test("toDbMetaRow serializes Meta into a db insert payload", () => {
  const row = toDbMetaRow(
    {
      id: UUID,
      text: "Correr",
      period: "custom",
      startDate: "2026-03-01",
      endDate: "2026-04-15",
      texture: "sunset",
      active: true,
      order: 1,
    },
    "user-1",
  );

  assert.equal(row.user_id, "user-1");
  assert.equal(row.text, "Correr");
  assert.equal(row.period, "custom");
  assert.equal(row.start_date, "2026-03-01");
  assert.equal(row.end_date, "2026-04-15");
  assert.equal(row.months, null);
  assert.equal(row.texture, "sunset");
  assert.equal(row.active, true);
  assert.equal(row.order, 1);
});

test("toDbMetaRow serializes monthly recurrence months", () => {
  const row = toDbMetaRow(
    {
      id: UUID,
      text: "Meta mensal",
      period: "month",
      months: [1, 6],
      texture: "aurora",
      active: true,
    },
    "user-1",
  );

  assert.equal(row.period, "month");
  assert.deepEqual(row.months, [1, 6]);
});
