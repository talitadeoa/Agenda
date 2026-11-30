import test from "node:test";
import assert from "node:assert/strict";
import { describeRoutine } from "../app/features/routines/domain/routineDescription.ts";

test("daily", () => {
  assert.equal(
    describeRoutine({ id: "1", text: "x", type: "daily", days: [1, 2, 3, 4, 5] }),
    "toda semana · seg, ter, qua, qui, sex",
  );
});

test("weekly interval 2", () => {
  assert.equal(
    describeRoutine({ id: "1", text: "x", type: "weekly", days: [1, 3], weekInterval: 2 }),
    "a cada 2 semanas · seg, qua",
  );
});

test("monthly multi + last", () => {
  assert.equal(
    describeRoutine({ id: "1", text: "x", type: "monthly", monthDays: [5], lastDayOfMonth: true }),
    "todo mês · dia 5 e último dia",
  );
});

test("lunar", () => {
  assert.equal(
    describeRoutine({ id: "1", text: "x", type: "lunar", moonPhase: "full" }),
    "a cada lua cheia",
  );
});
