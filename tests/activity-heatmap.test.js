import test from "node:test";
import assert from "node:assert/strict";

import {
  activityLevel,
  buildActivityHeatmap,
} from "../app/features/stats/domain/activityHeatmap.ts";

function note(overrides = {}) {
  return {
    id: "n1",
    date: "2026-11-17",
    text: "Tarefa",
    isCheckbox: true,
    completed: false,
    completedAt: null,
    routineId: null,
    parentId: null,
    createdAt: null,
    ...overrides,
  };
}

test("activityLevel maps counts to five GitHub-like intensity levels", () => {
  assert.equal(activityLevel(0), 0);
  assert.equal(activityLevel(1), 1);
  assert.equal(activityLevel(2), 2);
  assert.equal(activityLevel(3), 2);
  assert.equal(activityLevel(4), 3);
  assert.equal(activityLevel(6), 3);
  assert.equal(activityLevel(7), 4);
});

test("buildActivityHeatmap counts creations and completions, excluding routine creation", () => {
  const heatmap = buildActivityHeatmap(
    [
      note({ createdAt: "2026-11-17T10:00:00.000Z" }),
      note({ id: "n2", createdAt: "2026-11-17T11:00:00.000Z", completed: true, completedAt: "2026-11-17T12:00:00.000Z" }),
      note({ id: "n3", createdAt: "2026-11-17T09:00:00.000Z", routineId: "r1" }),
      note({ id: "n4", createdAt: "2026-11-17T09:00:00.000Z", routineId: "r1", completed: true, completedAt: "2026-11-17T18:00:00.000Z" }),
    ],
    "2026-11-19",
    2,
  );

  const day = heatmap.weeks.flatMap((week) => week.days).find((item) => item.date === "2026-11-17");

  assert.equal(day.created, 2);
  assert.equal(day.completed, 2);
  assert.equal(day.count, 4);
  assert.equal(day.level, 3);
  assert.equal(heatmap.total, 4);
});

test("buildActivityHeatmap falls back to note date when timestamps are missing", () => {
  const heatmap = buildActivityHeatmap(
    [
      note({ date: "2026-11-18" }),
      note({ id: "n2", date: "2026-11-18", completed: true }),
    ],
    "2026-11-19",
    2,
  );

  const day = heatmap.weeks.flatMap((week) => week.days).find((item) => item.date === "2026-11-18");

  assert.equal(day.created, 2);
  assert.equal(day.completed, 1);
  assert.equal(day.count, 3);
});

test("buildActivityHeatmap builds Sunday-aligned weeks and marks future days", () => {
  const heatmap = buildActivityHeatmap([], "2026-11-19", 2);
  const days = heatmap.weeks.flatMap((week) => week.days);

  assert.equal(heatmap.weeks.length, 2);
  assert.equal(heatmap.weeks[0].days.length, 7);
  assert.equal(days[0].date, "2026-11-08");
  assert.equal(heatmap.weeks[0].days[0].date, "2026-11-08");
  assert.equal(days[days.length - 1].date, "2026-11-21");
  assert.equal(days.find((item) => item.date === "2026-11-19").isFuture, false);
  assert.equal(days.find((item) => item.date === "2026-11-20").isFuture, true);
});
