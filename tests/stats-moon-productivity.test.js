import test from "node:test";
import assert from "node:assert/strict";

import { tasksByMoonPhase } from "../app/features/stats/domain/moonProductivity.ts";

const PHASE_BY_DATE = {
  "2026-02-01": "nova",
  "2026-02-02": "crescente",
  "2026-02-03": "cheia",
  "2026-02-04": "minguante",
};

const resolvePhase = (date) => PHASE_BY_DATE[date] ?? "nova";

function task(overrides) {
  return {
    id: overrides.id ?? "note",
    date: overrides.date,
    text: overrides.text ?? "tarefa",
    isCheckbox: overrides.isCheckbox ?? true,
    completed: overrides.completed ?? true,
    routineId: overrides.routineId ?? null,
    parentId: overrides.parentId ?? null,
  };
}

test("tasksByMoonPhase counts completed tasks per main phase in cycle order", () => {
  const notes = [
    task({ date: "2026-02-01" }),
    task({ date: "2026-02-01" }),
    task({ date: "2026-02-03" }),
    task({ date: "2026-02-02", completed: false }),
  ];

  const result = tasksByMoonPhase(notes, resolvePhase);

  assert.deepEqual(
    result.map((point) => point.phase),
    ["nova", "crescente", "cheia", "minguante"],
  );
  assert.deepEqual(
    result.map((point) => point.completed),
    [2, 0, 1, 0],
  );
});

test("tasksByMoonPhase ignores routines, non-checkbox and incomplete notes", () => {
  const notes = [
    task({ date: "2026-02-01", routineId: "routine-1" }),
    task({ date: "2026-02-01", isCheckbox: false }),
    task({ date: "2026-02-01", completed: false }),
    task({ date: "2026-02-01" }),
  ];

  const result = tasksByMoonPhase(notes, resolvePhase);
  const nova = result.find((point) => point.phase === "nova");

  assert.equal(nova.completed, 1);
});

test("tasksByMoonPhase returns all four phases with zero counts when empty", () => {
  const result = tasksByMoonPhase([], resolvePhase);

  assert.equal(result.length, 4);
  assert.ok(result.every((point) => point.completed === 0));
  assert.ok(result.every((point) => point.label && point.name && point.emoji));
});
