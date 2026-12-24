import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";

import { sanitizeRoutine } from "../app/shared/utils/validation.ts";
import {
  normalizeRoutineForType,
  buildFrequencyConfig,
} from "../app/features/routines/store/routineNormalization.ts";
import {
  mapDbRoutineRow,
  routineFieldsFromFrequencyConfig,
  toRoutineFrequencyConfig,
} from "../app/api/routines.ts";
import { buildNotificationPlan } from "../app/features/notifications/domain/buildNotificationPlan.ts";

test("sanitizeRoutine preserva paused apenas quando true", () => {
  assert.equal(sanitizeRoutine({ text: "x", paused: true }).paused, true);
  assert.equal(sanitizeRoutine({ text: "x", paused: false }).paused, undefined);
  assert.equal(sanitizeRoutine({ text: "x" }).paused, undefined);
});

test("normalizeRoutineForType preserva paused e projectId", () => {
  const projectId = "11111111-1111-4111-8111-111111111111";
  const normalized = normalizeRoutineForType({
    id: "11111111-1111-4111-8111-111111111112",
    text: "x",
    type: "weekly",
    paused: true,
    projectId,
  });
  assert.equal(normalized.paused, true);
  assert.equal(normalized.projectId, projectId);
});

test("paused sobrevive ao frequency_config (build e API)", () => {
  const routine = {
    id: "11111111-1111-4111-8111-111111111113",
    text: "x",
    type: "weekly",
    days: [1],
    paused: true,
  };

  assert.equal(buildFrequencyConfig(routine).paused, true);
  const apiConfig = toRoutineFrequencyConfig(routine);
  assert.equal(apiConfig.paused, true);
  assert.equal(routineFieldsFromFrequencyConfig(apiConfig).paused, true);

  const mapped = mapDbRoutineRow({
    id: routine.id,
    text: "x",
    type: "weekly",
    frequency_config: { days: [1], paused: true },
  });
  assert.equal(mapped.paused, true);

  assert.equal(
    routineFieldsFromFrequencyConfig({ paused: false }).paused,
    undefined,
  );
});

test("rotina pausada fica fora do plano de notificações", () => {
  const routine = {
    id: "r1",
    text: "Pausada",
    type: "weekly",
    days: [1, 2, 3, 4, 5, 6, 0],
    paused: true,
  };
  const plan = buildNotificationPlan({
    from: new Date(2026, 11, 14),
    settings: {
      enabled: true,
      windowDays: 3,
      dailyTasksTime: "08:00",
      routineTime: "09:00",
      lunarEnabled: false,
      lunarTime: "20:00",
    },
    routines: [routine],
    taskCountByDate: {},
    lunarDatesByPhase: {},
  });
  assert.equal(
    plan.some((item) => item.kind === "routine"),
    false,
  );
});

test("botão de pausar existe na linha compartilhada por desktop e mobile", () => {
  const row = readFileSync(
    path.resolve(process.cwd(), "app/components/RoutineRow/RoutineRow.tsx"),
    "utf8",
  );
  assert.equal(row.includes("routine-pause-btn"), true);
  assert.equal(row.includes("Pausar rotina"), true);
  assert.equal(row.includes("Retomar rotina"), true);
  assert.equal(row.includes("!isDraft && expanded &&"), true);
  assert.equal(row.includes("routine-paused-chip"), false);

  const modal = readFileSync(
    path.resolve(process.cwd(), "app/components/RoutinesModal/RoutinesModal.tsx"),
    "utf8",
  );
  assert.equal(modal.includes('"screen"') || modal.includes("'screen'"), true);
  assert.equal(modal.includes("RoutineRow"), true);
});
