import test from "node:test";
import assert from "node:assert/strict";

import { compactCss, read } from "./helpers/source.js";
import { fixtureFactory } from "./helpers/fixtures.js";
import {
  createRoutineNote,
  loadComputeStatsOrSkip,
} from "./helpers/computeStats.js";
import {
  activityLevel,
  buildActivityHeatmap,
} from "../app/features/stats/domain/activityHeatmap.ts";
import { tasksByMoonPhase } from "../app/features/stats/domain/moonProductivity.ts";
import {
  topWords,
  wordsByMoonPhase,
} from "../app/features/stats/domain/computeStats.ts";
import { testGroup } from "./helpers/test.js";

const activityNote = fixtureFactory({
  id: "n1",
  date: "2026-11-17",
  text: "Tarefa",
  isCheckbox: true,
  completed: false,
  completedAt: null,
  routineId: null,
  parentId: null,
  createdAt: null,
});

testGroup("stats: activityLevel maps counts to five GitHub-like intensity levels (+2)", [
  ["activityLevel maps counts to five GitHub-like intensity levels", () => {
  assert.equal(activityLevel(0), 0);
  assert.equal(activityLevel(1), 1);
  assert.equal(activityLevel(2), 2);
  assert.equal(activityLevel(3), 2);
  assert.equal(activityLevel(4), 3);
  assert.equal(activityLevel(6), 3);
  assert.equal(activityLevel(7), 4);
}],
  ["buildActivityHeatmap counts creations and completions, excluding routine creation", () => {
  const heatmap = buildActivityHeatmap(
    [
      activityNote({ createdAt: "2026-11-17T10:00:00.000Z" }),
      activityNote({ id: "n2", createdAt: "2026-11-17T11:00:00.000Z", completed: true, completedAt: "2026-11-17T12:00:00.000Z" }),
      activityNote({ id: "n3", createdAt: "2026-11-17T09:00:00.000Z", routineId: "r1" }),
      activityNote({ id: "n4", createdAt: "2026-11-17T09:00:00.000Z", routineId: "r1", completed: true, completedAt: "2026-11-17T18:00:00.000Z" }),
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
}],
  ["buildActivityHeatmap falls back to note date when timestamps are missing", () => {
  const heatmap = buildActivityHeatmap(
    [
      activityNote({ date: "2026-11-18" }),
      activityNote({ id: "n2", date: "2026-11-18", completed: true }),
    ],
    "2026-11-19",
    2,
  );

  const day = heatmap.weeks.flatMap((week) => week.days).find((item) => item.date === "2026-11-18");

  assert.equal(day.created, 2);
  assert.equal(day.completed, 1);
  assert.equal(day.count, 3);
}],
]);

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

const PHASE_BY_DATE = {
  "2026-02-01": "nova",
  "2026-02-02": "crescente",
  "2026-02-03": "cheia",
  "2026-02-04": "minguante",
};

const resolvePhase = (date) => PHASE_BY_DATE[date] ?? "nova";

const task = fixtureFactory({
  id: "note",
  text: "tarefa",
  isCheckbox: true,
  completed: true,
  routineId: null,
  parentId: null,
});

testGroup("stats: tasksByMoonPhase counts completed tasks per main phase in cycle order (+2)", [
  ["tasksByMoonPhase counts completed tasks per main phase in cycle order", () => {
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
}],
  ["tasksByMoonPhase ignores routines, non-checkbox and incomplete notes", () => {
  const notes = [
    task({ date: "2026-02-01", routineId: "routine-1" }),
    task({ date: "2026-02-01", isCheckbox: false }),
    task({ date: "2026-02-01", completed: false }),
    task({ date: "2026-02-01" }),
  ];

  const result = tasksByMoonPhase(notes, resolvePhase);
  const nova = result.find((point) => point.phase === "nova");

  assert.equal(nova.completed, 1);
}],
  ["tasksByMoonPhase returns all four phases with zero counts when empty", () => {
  const result = tasksByMoonPhase([], resolvePhase);

  assert.equal(result.length, 4);
  assert.ok(result.every((point) => point.completed === 0));
  assert.ok(result.every((point) => point.label && point.name && point.emoji));
}],
]);

testGroup("stats: wordsByMoonPhase expõe shortLabel para o seletor de fases (+2)", [
  ["wordsByMoonPhase expõe shortLabel para o seletor de fases", () => {
  const groups = wordsByMoonPhase([
    task({ date: "2026-02-01", text: "estudar" }),
    task({ date: "2026-02-02", text: "correr" }),
  ]);

  assert.ok(groups.length > 0);
  for (const group of groups) {
    assert.equal(typeof group.shortLabel, "string");
    assert.ok(group.shortLabel.length > 0);
  }
}],
  ["topWords devolve as palavras de todas as fases juntas", () => {
  const notes = [
    task({ date: "2026-02-01", text: "estudar codigo" }),
    task({ date: "2026-02-02", text: "correr estudar" }),
  ];

  const all = topWords(notes, 20);
  const grouped = wordsByMoonPhase(notes, 20).flatMap((group) => group.words);

  const sum = (words) =>
    words.reduce((total, item) => total + item.count, 0);

  assert.equal(sum(all), sum(grouped));
  assert.equal(
    all.find((item) => item.word === "estudar").count,
    grouped
      .filter((item) => item.word === "estudar")
      .reduce((total, item) => total + item.count, 0),
  );
}],
  ["nuvem mostra todas as fases quando nenhuma está selecionada", () => {
  const source = compactCss(
    read("app/components/StatisticsView/StatisticsView.tsx"),
  );

  assert.match(
    source,
    /activeMoonGroup \? activeMoonGroup\.words : stats\.moonAllWords/,
  );
  assert.match(source, /aria-pressed=\{activeMoonGroup === null\}/);
  assert.match(source, /Todas as fases/);
}],
]);

test("useStats alimenta moonAllWords com todas as palavras do período", () => {
  const source = compactCss(read("app/features/stats/hooks/useStats.ts"));

  assert.match(
    source,
    /moonAllWords: moonEnabled \? topWords\(taskNotes, MOON_WORDS_LIMIT\) : \[\]/,
  );
});

const ACADEMIA_ID = "d0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11";
const LEITURA_ID = "d0eebc99-9c0b-4ef8-bb6d-6bb9bd380a12";
const ROUTINE_ID = ACADEMIA_ID;
const DELETED_ROUTINE_ID = LEITURA_ID;
const DELETED_ID = "d0eebc99-9c0b-4ef8-bb6d-6bb9bd380a13";

const ACADEMIA = {
  id: ACADEMIA_ID,
  text: "Academia",
  type: "daily",
  days: [1, 2, 3, 4, 5],
  subtasks: [
    { id: "s1", text: "Aquecer" },
    { id: "s2", text: "Alongar" },
  ],
};

const LEITURA = {
  id: LEITURA_ID,
  text: "Leitura",
  type: "daily",
  days: [1, 2, 3, 4, 5],
  subtasks: [{ id: "s3", text: "Aquecer" }],
};

const ROUTINE = ACADEMIA;

const ACADEMIA_WEEKDAY = {
  id: ACADEMIA_ID,
  text: "Academia",
  type: "daily",
  days: [1, 3, 5],
};

const LEITURA_WEEKDAY = {
  id: LEITURA_ID,
  text: "Leitura",
  type: "daily",
  days: [2, 4],
};

const note = createRoutineNote({ routineId: ACADEMIA_ID, completed: true });
const periodNote = createRoutineNote({ routineId: ROUTINE_ID });

testGroup("stats: computeRoutineStats conta subtarefas separadas das ocorrências pai (+2)", [
  ["computeRoutineStats conta subtarefas separadas das ocorrências pai", async (t) => {
  const mod = await loadComputeStatsOrSkip(t);
  if (!mod) return;

  // 2026-02-02 é segunda-feira.
  const notes = [
    note({ id: "p1", date: "2026-02-02" }),
    note({ id: "c1", date: "2026-02-02", parentId: "p1", text: "Aquecer" }),
    note({ id: "c2", date: "2026-02-02", parentId: "p1", text: "Alongar" }),
    note({ id: "c3", date: "2026-02-02", parentId: "p1", text: "Alongar", completed: false }),
  ];

  const [stat] = mod.computeRoutineStats(notes, [ROUTINE], "2026-02-02", "2026-02-02");

  assert.equal(stat.completed, 1);
  assert.equal(stat.expected, 1);
  assert.equal(stat.subtaskCompleted, 2);
  assert.equal(stat.subtaskExpected, 2);
  assert.equal(stat.subtaskRate, 1);
}],
  ["subtarefas de rotinas sem template não têm taxa esperada", async (t) => {
  const mod = await loadComputeStatsOrSkip(t);
  if (!mod) return;

  const routine = { id: ROUTINE_ID, text: "Academia", type: "daily", days: [1] };
  const notes = [note({ id: "c1", date: "2026-02-02", parentId: "p1" })];

  const [stat] = mod.computeRoutineStats(notes, [routine], "2026-02-02", "2026-02-02");

  assert.equal(stat.completed, 0);
  assert.equal(stat.subtaskCompleted, 1);
  assert.equal(stat.subtaskExpected, null);
  assert.equal(stat.subtaskRate, null);
}],
  ["subtarefas de rotina apagada ou anterior à criação ficam fora", async (t) => {
  const mod = await loadComputeStatsOrSkip(t);
  if (!mod) return;

  const routine = { ...ROUTINE, startDate: "2026-02-02" };
  const notes = [
    note({ id: "apagada", date: "2026-02-02", parentId: "p0", routineId: DELETED_ROUTINE_ID }),
    note({ id: "antes", date: "2026-01-26", parentId: "p1" }),
    note({ id: "ok", date: "2026-02-02", parentId: "p1" }),
  ];

  const [stat] = mod.computeRoutineStats(notes, [routine], "2026-01-01", "2026-02-28");

  assert.equal(stat.subtaskCompleted, 1);
}],
]);

testGroup("stats: resolveRoutineChartWindow devolve a semana corrente terminando no domingo (+2)", [
  ["resolveRoutineChartWindow devolve a semana corrente terminando no domingo", async (t) => {
  const mod = await loadComputeStatsOrSkip(t);
  if (!mod) return;

  // 2026-11-25 é quarta-feira.
  const window = mod.resolveRoutineChartWindow(
    "week",
    0,
    4,
    new Date("2026-11-25T12:00:00"),
  );

  assert.deepEqual(window, { startDate: "2026-11-23", endDate: "2026-11-29" });
}],
  ["resolveRoutineChartWindow no modo range agrega N semanas", async (t) => {
  const mod = await loadComputeStatsOrSkip(t);
  if (!mod) return;

  const window = mod.resolveRoutineChartWindow(
    "range",
    0,
    4,
    new Date("2026-11-25T12:00:00"),
  );

  assert.deepEqual(window, { startDate: "2026-11-02", endDate: "2026-11-29" });

  const previous = mod.resolveRoutineChartWindow(
    "range",
    4,
    4,
    new Date("2026-11-25T12:00:00"),
  );

  assert.deepEqual(previous, { startDate: "2026-10-05", endDate: "2026-11-01" });
}],
  ["buildRoutineChartBuckets usa os sete dias da semana no modo semana", async (t) => {
  const mod = await loadComputeStatsOrSkip(t);
  if (!mod) return;

  const buckets = mod.buildRoutineChartBuckets("week", "2026-11-23", "2026-11-29");

  assert.equal(buckets.length, 7);
  assert.equal(buckets[0].key, "2026-11-23");
  assert.match(buckets[0].label, /^Seg/);
  assert.equal(buckets[6].key, "2026-11-29");
}],
]);

testGroup("stats: buildRoutineChartBuckets usa uma entrada por semana no modo range (+2)", [
  ["buildRoutineChartBuckets usa uma entrada por semana no modo range", async (t) => {
  const mod = await loadComputeStatsOrSkip(t);
  if (!mod) return;

  const buckets = mod.buildRoutineChartBuckets("range", "2026-11-02", "2026-11-29");

  assert.equal(buckets.length, 4);
  assert.equal(buckets[0].key, "2026-11-02");
  assert.equal(buckets[3].key, "2026-11-23");
}],
  ["buildRoutineChartBuckets agrega por mês em ranges acima de 12 semanas", async (t) => {
  const mod = await loadComputeStatsOrSkip(t);
  if (!mod) return;

  const window = mod.resolveRoutineChartWindow(
    "range",
    0,
    52,
    new Date("2026-11-25T12:00:00"),
  );
  const buckets = mod.buildRoutineChartBuckets(
    "range",
    window.startDate,
    window.endDate,
    52,
  );

  assert.equal(mod.routineChartBucketGranularity("week", 1), "day");
  assert.equal(mod.routineChartBucketGranularity("range", 12), "week");
  assert.equal(mod.routineChartBucketGranularity("range", 52), "month");
  assert.ok(buckets.length >= 12 && buckets.length <= 14);
  assert.match(buckets[0].key, /^\d{4}-\d{2}$/);
  assert.match(buckets[buckets.length - 1].key, /^\d{4}-\d{2}$/);
}],
  ["computeRoutineBucketSeries separa pai e subtarefas por bucket", async (t) => {
  const mod = await loadComputeStatsOrSkip(t);
  if (!mod) return;

  const notes = [
    note({ id: "p1", date: "2026-11-23" }),
    note({ id: "c1", date: "2026-11-23", parentId: "p1" }),
    note({ id: "c2", date: "2026-11-24", parentId: "p1" }),
    note({ id: "p2", date: "2026-11-25" }),
  ];
  const buckets = mod.buildRoutineChartBuckets("week", "2026-11-23", "2026-11-29");

  const [series] = mod.computeRoutineBucketSeries(notes, [ROUTINE], buckets, "day");

  assert.equal(series.routineId, ROUTINE_ID);
  assert.deepEqual(series.parents, [1, 0, 1, 0, 0, 0, 0]);
  assert.deepEqual(series.subtasks, [1, 1, 0, 0, 0, 0, 0]);
  assert.equal(series.totalParents, 2);
  assert.equal(series.totalSubtasks, 2);
}],
]);

testGroup("stats: computeRoutineBucketSeries agrega por semana no modo range (+2)", [
  ["computeRoutineBucketSeries agrega por semana no modo range", async (t) => {
  const mod = await loadComputeStatsOrSkip(t);
  if (!mod) return;

  const notes = [
    note({ id: "p1", date: "2026-11-02" }),
    note({ id: "c1", date: "2026-11-04", parentId: "p1" }),
    note({ id: "p2", date: "2026-11-23" }),
  ];
  const buckets = mod.buildRoutineChartBuckets("range", "2026-11-02", "2026-11-29");

  const [series] = mod.computeRoutineBucketSeries(notes, [ROUTINE], buckets, "week");

  assert.deepEqual(series.parents, [1, 0, 0, 1]);
  assert.deepEqual(series.subtasks, [1, 0, 0, 0]);
}],
  ["computeRoutineBucketSeries ordena pelo total e ignora rotinas sem dados", async (t) => {
  const mod = await loadComputeStatsOrSkip(t);
  if (!mod) return;

  const OTHER_ID = "d0eebc99-9c0b-4ef8-bb6d-6bb9bd380c33";
  const other = { id: OTHER_ID, text: "Leitura", type: "daily", days: [1] };
  const notes = [
    note({ id: "p1", date: "2026-11-23", routineId: OTHER_ID }),
    note({ id: "p2", date: "2026-11-24" }),
    note({ id: "c1", date: "2026-11-24", parentId: "p2" }),
  ];
  const buckets = mod.buildRoutineChartBuckets("week", "2026-11-23", "2026-11-29");

  const series = mod.computeRoutineBucketSeries(
    notes,
    [{ ...ROUTINE, subtasks: undefined }, other, { id: "sem-dados", text: "X", type: "daily", days: [1] }],
    buckets,
    "day",
  );

  assert.deepEqual(
    series.map((item) => item.routineId),
    [ROUTINE_ID, OTHER_ID],
  );
}],
  ["rotina criada hoje só conta ocorrências a partir da data de criação", async (t) => {
  const mod = await loadComputeStatsOrSkip(t);
  if (!mod) return;

  // Segunda-feira: 2026-11-23. Criada nesse mesmo dia.
  const routine = {
    id: ROUTINE_ID,
    text: "job",
    type: "daily",
    days: [1],
    startDate: "2026-11-23",
  };

  const stats = mod.computeRoutineStats([], [routine], "2025-11-24", "2026-11-23");

  assert.equal(stats.length, 1);
  assert.equal(stats[0].expected, 1);
}],
]);

testGroup("stats: ocorrências anteriores à criação da rotina não contam nas estatísticas (+2)", [
  ["ocorrências anteriores à criação da rotina não contam nas estatísticas", async (t) => {
  const mod = await loadComputeStatsOrSkip(t);
  if (!mod) return;

  const routine = {
    id: ROUTINE_ID,
    text: "job",
    type: "daily",
    days: [1],
    startDate: "2026-11-23",
  };

  const notes = [
    periodNote({ id: "antes", date: "2026-11-16", completed: true }),
    periodNote({ id: "no-dia", date: "2026-11-23", completed: true }),
  ];

  const stats = mod.computeRoutineStats(notes, [routine], "2025-11-24", "2026-11-23");

  assert.equal(stats[0].completed, 1);
  assert.equal(stats[0].expected, 1);
  assert.equal(stats[0].rate, 1);
}],
  ["rotina apagada não aparece nas estatísticas", async (t) => {
  const mod = await loadComputeStatsOrSkip(t);
  if (!mod) return;

  const notes = [
    periodNote({ id: "apagada", date: "2026-11-16", completed: true, routineId: DELETED_ROUTINE_ID }),
  ];

  const stats = mod.computeRoutineStats(notes, [], "2026-11-01", "2026-11-30");

  assert.deepEqual(stats, []);
}],
  ["rotina criada depois da janela consultada não aparece", async (t) => {
  const mod = await loadComputeStatsOrSkip(t);
  if (!mod) return;

  const routine = {
    id: ROUTINE_ID,
    text: "nova",
    type: "daily",
    days: [1],
    startDate: "2026-12-01",
  };

  const stats = mod.computeRoutineStats([], [routine], "2026-11-01", "2026-11-30");

  assert.deepEqual(stats, []);
}],
]);

testGroup("stats: computeRoutineWeekdayByRoutine ignora rotina apagada e dias anteriores à criação (+2)", [
  ["computeRoutineWeekdayByRoutine ignora rotina apagada e dias anteriores à criação", async (t) => {
  const mod = await loadComputeStatsOrSkip(t);
  if (!mod) return;

  const routine = {
    id: ROUTINE_ID,
    text: "job",
    type: "daily",
    days: [1],
    startDate: "2026-11-23",
  };

  const notes = [
    periodNote({ id: "antes", date: "2026-11-16", completed: true }),
    periodNote({ id: "no-dia", date: "2026-11-23", completed: true }),
    periodNote({ id: "apagada", date: "2026-11-23", completed: true, routineId: DELETED_ROUTINE_ID }),
  ];

  const series = mod.computeRoutineWeekdayByRoutine(notes, [routine]);

  assert.equal(series.length, 1);
  assert.equal(series[0].total, 1);
  assert.equal(series[0].points[1], 1);
}],
  ["matcher só considera a rotina a partir da data de criação", async () => {
  const { matchesRoutine, matchesLunarRoutine } = await import(
    "../app/features/routines/domain/routineSchedule.ts"
  );

  const daily = { id: ROUTINE_ID, text: "job", type: "daily", days: [1], startDate: "2026-11-23" };
  const lunar = { id: ROUTINE_ID, text: "faxina", type: "lunar", moonPhase: "full", startDate: "2026-11-23" };

  assert.equal(matchesRoutine(daily, new Date("2026-11-16T12:00:00")), false);
  assert.equal(matchesRoutine(daily, new Date("2026-11-23T12:00:00")), true);

  const lunarData = {
    "2026-11-16": { emoji: "🌕" },
    "2026-11-24": { emoji: "🌕" },
  };
  assert.equal(matchesLunarRoutine(lunar, new Date("2026-11-16T12:00:00"), lunarData), false);
  assert.equal(matchesLunarRoutine(lunar, new Date("2026-11-24T12:00:00"), lunarData), true);
}],
  ["computeRoutineSubtaskBucketSeries devolve uma série por subtarefa", async (t) => {
  const mod = await loadComputeStatsOrSkip(t);
  if (!mod) return;

  // 2026-11-23 é segunda-feira.
  const notes = [
    note({ id: "p1", date: "2026-11-23" }),
    note({ id: "c1", date: "2026-11-23", parentId: "p1", text: "Aquecer" }),
    note({ id: "c2", date: "2026-11-24", parentId: "p1", text: "Alongar" }),
    note({ id: "c3", date: "2026-11-24", parentId: "p1", text: "Alongar" }),
    note({ id: "c4", date: "2026-11-24", parentId: "p1", text: "Pular", completed: false }),
    note({ id: "p2", date: "2026-11-25" }),
  ];
  const buckets = mod.buildRoutineChartBuckets("week", "2026-11-23", "2026-11-29");

  const series = mod.computeRoutineSubtaskBucketSeries(
    notes,
    [ACADEMIA],
    buckets,
    "day",
  );

  assert.equal(series.length, 2);
  const aquecer = series.find((item) => item.text === "Aquecer");
  const alongar = series.find((item) => item.text === "Alongar");

  assert.deepEqual(aquecer.values, [1, 0, 0, 0, 0, 0, 0]);
  assert.equal(aquecer.total, 1);
  assert.deepEqual(alongar.values, [0, 2, 0, 0, 0, 0, 0]);
  assert.equal(alongar.total, 2);
  assert.equal(alongar.routineText, "Academia");
}],
]);

testGroup("stats: subtarefas iguais em rotinas diferentes ficam em séries separadas (+2)", [
  ["subtarefas iguais em rotinas diferentes ficam em séries separadas", async (t) => {
  const mod = await loadComputeStatsOrSkip(t);
  if (!mod) return;

  const notes = [
    note({ id: "a1", date: "2026-11-23", parentId: "p1", text: "Aquecer" }),
    note({ id: "l1", date: "2026-11-23", routineId: LEITURA_ID, parentId: "p2", text: "Aquecer" }),
  ];
  const buckets = mod.buildRoutineChartBuckets("week", "2026-11-23", "2026-11-29");

  const series = mod.computeRoutineSubtaskBucketSeries(
    notes,
    [ACADEMIA, LEITURA],
    buckets,
    "day",
  );

  assert.equal(series.length, 2);
  assert.deepEqual(
    series.map((item) => item.routineId).sort(),
    [ACADEMIA_ID, LEITURA_ID].sort(),
  );
  for (const item of series) assert.equal(item.total, 1);
}],
  ["computeRoutineSubtaskBucketSeries agrega por semana no modo range", async (t) => {
  const mod = await loadComputeStatsOrSkip(t);
  if (!mod) return;

  const notes = [
    note({ id: "c1", date: "2026-11-02", parentId: "p1", text: "Aquecer" }),
    note({ id: "c2", date: "2026-11-04", parentId: "p1", text: "Aquecer" }),
    note({ id: "c3", date: "2026-11-25", parentId: "p2", text: "Aquecer" }),
  ];
  const buckets = mod.buildRoutineChartBuckets("range", "2026-11-02", "2026-11-29");

  const [series] = mod.computeRoutineSubtaskBucketSeries(
    notes,
    [ACADEMIA],
    buckets,
    "week",
  );

  assert.deepEqual(series.values, [2, 0, 0, 1]);
}],
  ["computeRoutineSubtaskBucketSeries ignora pai, não concluídas e rotina apagada", async (t) => {
  const mod = await loadComputeStatsOrSkip(t);
  if (!mod) return;

  const notes = [
    note({ id: "p1", date: "2026-11-23" }),
    note({ id: "c1", date: "2026-11-23", parentId: "p1", text: "Aquecer", completed: false }),
    note({ id: "c2", date: "2026-11-23", parentId: "p9", text: "Aquecer", routineId: "apagada" }),
    note({ id: "c3", date: "2026-11-23", parentId: "p1", text: "   " }),
  ];
  const buckets = mod.buildRoutineChartBuckets("week", "2026-11-23", "2026-11-29");

  const series = mod.computeRoutineSubtaskBucketSeries(
    notes,
    [ACADEMIA],
    buckets,
    "day",
  );

  assert.deepEqual(series, []);
}],
]);

testGroup("stats: computeRoutineSubtaskWeekday devolve uma série por subtarefa (+2)", [
  ["computeRoutineSubtaskWeekday devolve uma série por subtarefa", async (t) => {
  const mod = await loadComputeStatsOrSkip(t);
  if (!mod) return;

  const notes = [
    note({ id: "c1", date: "2026-11-23", parentId: "p1", text: "Aquecer" }),
    note({ id: "c2", date: "2026-11-25", parentId: "p1", text: "Aquecer" }),
    note({ id: "c3", date: "2026-11-25", parentId: "p1", text: "Alongar" }),
  ];

  const series = mod.computeRoutineSubtaskWeekday(notes, [ACADEMIA]);

  assert.equal(series.length, 2);
  const aquecer = series.find((item) => item.text === "Aquecer");
  const alongar = series.find((item) => item.text === "Alongar");

  assert.deepEqual(aquecer.points, [0, 1, 0, 1, 0, 0, 0]);
  assert.equal(aquecer.total, 2);
  assert.deepEqual(alongar.points, [0, 0, 0, 1, 0, 0, 0]);
  assert.equal(alongar.total, 1);
  assert.equal(series[0].text, "Aquecer");
}],
  ["computeRoutineSubtaskWeekday respeita a criação da rotina", async (t) => {
  const mod = await loadComputeStatsOrSkip(t);
  if (!mod) return;

  const routine = { ...ACADEMIA, startDate: "2026-11-25" };
  const notes = [
    note({ id: "antes", date: "2026-11-23", parentId: "p1", text: "Aquecer" }),
    note({ id: "depois", date: "2026-11-25", parentId: "p2", text: "Aquecer" }),
  ];

  const series = mod.computeRoutineSubtaskWeekday(notes, [routine]);

  assert.equal(series.length, 1);
  assert.deepEqual(series[0].points, [0, 0, 0, 1, 0, 0, 0]);
  assert.equal(series[0].total, 1);
}],
  ["subtaskColor deriva da cor da rotina e diferencia as subtarefas", async () => {
  const { routineColor, subtaskColor } = await import(
    "../app/components/StatisticsView/palette.ts"
  );

  assert.equal(subtaskColor(0, 0), routineColor(0));
  assert.notEqual(subtaskColor(0, 0), subtaskColor(0, 1));
  assert.notEqual(subtaskColor(0, 1), subtaskColor(0, 2));
  assert.match(subtaskColor(0, 1), /color-mix\(in srgb, var\(--color-theme-accent-primary\)/);
  assert.match(subtaskColor(1, 0), /var\(--color-theme-accent-secondary\)/);
}],
]);

testGroup("stats: gera uma série por rotina com contagem por dia da semana (+2)", [
  ["gera uma série por rotina com contagem por dia da semana", async (t) => {
  const mod = await loadComputeStatsOrSkip(t);
  if (!mod) return;

  // 2026-11-23 é segunda, 2026-11-24 terça, 2026-11-25 quarta.
  const notes = [
    note({ id: "a1", date: "2026-11-23", routineId: ACADEMIA_ID }),
    note({ id: "a2", date: "2026-11-25", routineId: ACADEMIA_ID }),
    note({ id: "a3", date: "2026-11-23", routineId: ACADEMIA_ID, completed: false }),
    note({ id: "l1", date: "2026-11-24", routineId: LEITURA_ID }),
  ];

  const series = mod.computeRoutineWeekdayByRoutine(notes, [ACADEMIA_WEEKDAY, LEITURA_WEEKDAY]);

  assert.equal(series.length, 2);
  const academia = series.find((item) => item.routineId === ACADEMIA_ID);
  const leitura = series.find((item) => item.routineId === LEITURA_ID);

  assert.equal(academia.points.length, 7);
  assert.equal(academia.points[1], 1);
  assert.equal(academia.points[3], 1);
  assert.equal(academia.points[2], 0);
  assert.equal(academia.total, 2);

  assert.equal(leitura.points[2], 1);
  assert.equal(leitura.total, 1);
}],
  ["ordena as rotinas pelo total de conclusões", async (t) => {
  const mod = await loadComputeStatsOrSkip(t);
  if (!mod) return;

  const notes = [
    note({ id: "a1", date: "2026-11-23", routineId: ACADEMIA_ID }),
    note({ id: "l1", date: "2026-11-24", routineId: LEITURA_ID }),
    note({ id: "l2", date: "2026-11-26", routineId: LEITURA_ID }),
  ];

  const series = mod.computeRoutineWeekdayByRoutine(notes, [ACADEMIA_WEEKDAY, LEITURA_WEEKDAY]);

  assert.deepEqual(
    series.map((item) => item.routineId),
    [LEITURA_ID, ACADEMIA_ID],
  );
}],
  ["ignora ocorrências anteriores à criação da rotina", async (t) => {
  const mod = await loadComputeStatsOrSkip(t);
  if (!mod) return;

  const routine = { ...ACADEMIA_WEEKDAY, startDate: "2026-11-25" };
  const notes = [
    note({ id: "antes", date: "2026-11-23" }),
    note({ id: "depois", date: "2026-11-25" }),
  ];

  const series = mod.computeRoutineWeekdayByRoutine(notes, [routine]);

  assert.deepEqual(series[0].points, [0, 0, 0, 1, 0, 0, 0]);
  assert.equal(series[0].total, 1);
}],
]);

testGroup("stats: separa subtarefas das ocorrências pai por dia da semana (+2)", [
  ["separa subtarefas das ocorrências pai por dia da semana", async (t) => {
  const mod = await loadComputeStatsOrSkip(t);
  if (!mod) return;

  const notes = [
    note({ id: "parent", date: "2026-11-23", routineId: ACADEMIA_ID }),
    note({ id: "child-1", date: "2026-11-23", routineId: ACADEMIA_ID, parentId: "parent" }),
    note({ id: "child-2", date: "2026-11-25", routineId: ACADEMIA_ID, parentId: "parent" }),
    note({ id: "child-3", date: "2026-11-25", routineId: ACADEMIA_ID, parentId: "parent", completed: false }),
  ];

  const series = mod.computeRoutineWeekdayByRoutine(notes, [ACADEMIA_WEEKDAY]);

  assert.deepEqual(series[0].points, [0, 1, 0, 0, 0, 0, 0]);
  assert.equal(series[0].total, 1);
  assert.deepEqual(series[0].subtaskPoints, [0, 1, 0, 1, 0, 0, 0]);
  assert.equal(series[0].subtaskTotal, 2);
}],
  ["mantém na série a rotina que só tem subtarefas concluídas", async (t) => {
  const mod = await loadComputeStatsOrSkip(t);
  if (!mod) return;

  const notes = [
    note({ id: "parent", date: "2026-11-23", routineId: ACADEMIA_ID, completed: false }),
    note({ id: "child", date: "2026-11-23", routineId: ACADEMIA_ID, parentId: "parent" }),
  ];

  const series = mod.computeRoutineWeekdayByRoutine(notes, [ACADEMIA_WEEKDAY]);

  assert.equal(series.length, 1);
  assert.equal(series[0].total, 0);
  assert.equal(series[0].subtaskTotal, 1);
}],
  ["ignora rotina apagada e rotinas sem conclusão", async (t) => {
  const mod = await loadComputeStatsOrSkip(t);
  if (!mod) return;

  const notes = [
    note({ id: "apagada", date: "2026-11-23", routineId: DELETED_ID }),
    note({ id: "apagada-filha", date: "2026-11-23", routineId: DELETED_ID, parentId: "apagada" }),
    note({ id: "parent", date: "2026-11-25", routineId: ACADEMIA_ID }),
  ];

  const series = mod.computeRoutineWeekdayByRoutine(notes, [ACADEMIA_WEEKDAY, LEITURA_WEEKDAY]);

  assert.deepEqual(
    series.map((item) => item.routineId),
    [ACADEMIA_ID],
  );
  assert.equal(series[0].total, 1);
}],
]);

test("expõe o texto da rotina para a legenda", async (t) => {
  const mod = await loadComputeStatsOrSkip(t);
  if (!mod) return;

  const series = mod.computeRoutineWeekdayByRoutine(
    [note({ id: "a1", date: "2026-11-23" })],
    [ACADEMIA_WEEKDAY],
  );

  assert.equal(series[0].text, "Academia");
});
