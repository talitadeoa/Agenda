import test from "node:test";
import assert from "node:assert/strict";

import { buildNotificationPlan } from "../app/features/notifications/domain/buildNotificationPlan.ts";
import { testGroup } from "./helpers/test.js";

// 2026-03-02 é uma segunda-feira.
const FROM = new Date(2026, 2, 2);

function baseSettings(overrides = {}) {
  return {
    enabled: true,
    windowDays: 7,
    dailyTasksTime: "20:00",
    routineTime: "08:00",
    lunarTime: "20:00",
    lunarEnabled: false,
    ...overrides,
  };
}

function dailyRoutine(overrides = {}) {
  return { id: "r-daily", text: "Academia", type: "daily", days: [1, 2, 3, 4, 5], ...overrides };
}

testGroup("notifications-plan: plano vazio quando desabilitado (+2)", [
  ["plano vazio quando desabilitado", () => {
  const plan = buildNotificationPlan({
    from: FROM,
    settings: baseSettings({ enabled: false }),
    routines: [dailyRoutine()],
    taskCountByDate: { "2026-03-02": 3 },
    lunarDatesByPhase: {},
  });
  assert.deepEqual(plan, []);
}],
  ["rotina daily gera notificação só nos dias configurados", () => {
  const plan = buildNotificationPlan({
    from: FROM,
    settings: baseSettings(),
    routines: [dailyRoutine()],
    taskCountByDate: {},
    lunarDatesByPhase: {},
  });

  const routines = plan.filter((item) => item.kind === "routine");
  assert.deepEqual(
    routines.map((item) => item.dateStr),
    ["2026-03-02", "2026-03-03", "2026-03-04", "2026-03-05", "2026-03-06"],
  );
  assert.equal(routines[0].time, "08:00");
  assert.equal(routines[0].title, "Academia");
  assert.equal(routines[0].routineId, "r-daily");
}],
  ["rotina biweekly respeita o intervalo de semanas", () => {
  const routine = {
    id: "r-bi",
    text: "Revisão",
    type: "biweekly",
    startDate: "2026-03-02",
    days: [1],
  };
  const plan = buildNotificationPlan({
    from: FROM,
    settings: baseSettings({ windowDays: 14 }),
    routines: [routine],
    taskCountByDate: {},
    lunarDatesByPhase: {},
  });

  // Segundas na janela: 03-02 e 03-09; a quinzena dispara só na primeira.
  assert.deepEqual(
    plan.filter((item) => item.kind === "routine").map((item) => item.dateStr),
    ["2026-03-02"],
  );
}],
]);

testGroup("notifications-plan: rotina lunar não entra no plano de rotinas (+2)", [
  ["rotina lunar não entra no plano de rotinas", () => {
  const lunar = { id: "r-lunar", text: "Ritual", type: "lunar", moonPhase: "full" };
  const plan = buildNotificationPlan({
    from: FROM,
    settings: baseSettings(),
    routines: [lunar],
    taskCountByDate: {},
    lunarDatesByPhase: {},
  });
  assert.deepEqual(plan.filter((item) => item.kind === "routine"), []);
}],
  ["tarefas só notificam quando há pendências", () => {
  const plan = buildNotificationPlan({
    from: FROM,
    settings: baseSettings(),
    routines: [],
    taskCountByDate: { "2026-03-05": 3, "2026-03-03": 1 },
    lunarDatesByPhase: {},
  });

  const tasks = plan.filter((item) => item.kind === "daily-tasks");
  assert.deepEqual(tasks.map((item) => item.dateStr), ["2026-03-03", "2026-03-05"]);
  assert.equal(tasks[0].body, "1 tarefa para concluir");
  assert.equal(tasks[1].body, "3 tarefas para concluir");
  assert.equal(tasks[0].time, "20:00");
}],
  ["fase lunar notifica quando habilitada e na data certa", () => {
  const plan = buildNotificationPlan({
    from: FROM,
    settings: baseSettings({ lunarEnabled: true }),
    routines: [],
    taskCountByDate: {},
    lunarDatesByPhase: { full: ["2026-03-03"], new: ["2026-03-09"] },
  });

  const lunarNotifs = plan.filter((item) => item.kind === "lunar");
  assert.deepEqual(lunarNotifs.map((item) => item.dateStr), ["2026-03-03"]);
  assert.equal(lunarNotifs[0].title, "Lua cheia");
  assert.equal(lunarNotifs[0].time, "20:00");
}],
]);

testGroup("notifications-plan: fase lunar fora da janela não entra (+2)", [
  ["fase lunar fora da janela não entra", () => {
  const plan = buildNotificationPlan({
    from: FROM,
    settings: baseSettings({ lunarEnabled: true }),
    routines: [],
    taskCountByDate: {},
    lunarDatesByPhase: { new: ["2026-03-09"] },
  });
  assert.deepEqual(plan.filter((item) => item.kind === "lunar"), []);
}],
  ["nada fora da janela de windowDays", () => {
  const plan = buildNotificationPlan({
    from: FROM,
    settings: baseSettings({ windowDays: 3 }),
    routines: [dailyRoutine()],
    taskCountByDate: { "2026-03-02": 2, "2026-03-10": 5 },
    lunarDatesByPhase: {},
  });

  const dates = new Set(plan.map((item) => item.dateStr));
  assert.deepEqual([...dates].sort(), ["2026-03-02", "2026-03-03", "2026-03-04"]);
}],
  ["plano é idempotente e ordenado por data/hora", () => {
  const input = {
    from: FROM,
    settings: baseSettings({ lunarEnabled: true }),
    routines: [dailyRoutine()],
    taskCountByDate: { "2026-03-02": 1 },
    lunarDatesByPhase: { full: ["2026-03-03"] },
  };

  const first = buildNotificationPlan(input);
  const second = buildNotificationPlan(input);
  assert.deepEqual(first, second);
  assert.equal(new Set(first.map((item) => item.id)).size, first.length);

  const keys = first.map((item) => `${item.dateStr}|${item.time}`);
  assert.deepEqual(keys, [...keys].sort());
}],
]);
