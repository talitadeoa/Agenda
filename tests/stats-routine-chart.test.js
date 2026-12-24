import test from "node:test";
import assert from "node:assert/strict";

// computeStats depends on astronomy-engine; load it lazily and skip when the
// environment cannot resolve the module (same strategy as the other stats
// tests).
async function loadComputeStats() {
  try {
    return await import("../app/features/stats/domain/computeStats.ts");
  } catch {
    return null;
  }
}

const ROUTINE_ID = "d0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11";
const DELETED_ROUTINE_ID = "d0eebc99-9c0b-4ef8-bb6d-6bb9bd380a12";

const ROUTINE = {
  id: ROUTINE_ID,
  text: "Academia",
  type: "daily",
  days: [1, 2, 3, 4, 5],
  subtasks: [
    { id: "s1", text: "Aquecer" },
    { id: "s2", text: "Alongar" },
  ],
};

function note(overrides) {
  return {
    id: overrides.id ?? "note",
    date: overrides.date,
    text: overrides.text ?? "rotina",
    isCheckbox: true,
    completed: overrides.completed ?? true,
    completedAt: null,
    routineId: overrides.routineId ?? ROUTINE_ID,
    parentId: overrides.parentId ?? null,
    createdAt: null,
  };
}

test("computeRoutineStats conta subtarefas separadas das ocorrências pai", async (t) => {
  const mod = await loadComputeStats();
  if (!mod) {
    t.skip("computeStats indisponível neste ambiente");
    return;
  }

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
});

test("subtarefas de rotinas sem template não têm taxa esperada", async (t) => {
  const mod = await loadComputeStats();
  if (!mod) {
    t.skip("computeStats indisponível neste ambiente");
    return;
  }

  const routine = { id: ROUTINE_ID, text: "Academia", type: "daily", days: [1] };
  const notes = [note({ id: "c1", date: "2026-02-02", parentId: "p1" })];

  const [stat] = mod.computeRoutineStats(notes, [routine], "2026-02-02", "2026-02-02");

  assert.equal(stat.completed, 0);
  assert.equal(stat.subtaskCompleted, 1);
  assert.equal(stat.subtaskExpected, null);
  assert.equal(stat.subtaskRate, null);
});

test("subtarefas de rotina apagada ou anterior à criação ficam fora", async (t) => {
  const mod = await loadComputeStats();
  if (!mod) {
    t.skip("computeStats indisponível neste ambiente");
    return;
  }

  const routine = { ...ROUTINE, startDate: "2026-02-02" };
  const notes = [
    note({ id: "apagada", date: "2026-02-02", parentId: "p0", routineId: DELETED_ROUTINE_ID }),
    note({ id: "antes", date: "2026-01-26", parentId: "p1" }),
    note({ id: "ok", date: "2026-02-02", parentId: "p1" }),
  ];

  const [stat] = mod.computeRoutineStats(notes, [routine], "2026-01-01", "2026-02-28");

  assert.equal(stat.subtaskCompleted, 1);
});

test("resolveRoutineChartWindow devolve a semana corrente terminando no domingo", async (t) => {
  const mod = await loadComputeStats();
  if (!mod) {
    t.skip("computeStats indisponível neste ambiente");
    return;
  }

  // 2026-11-25 é quarta-feira.
  const window = mod.resolveRoutineChartWindow(
    "week",
    0,
    4,
    new Date("2026-11-25T12:00:00"),
  );

  assert.deepEqual(window, { startDate: "2026-11-23", endDate: "2026-11-29" });
});

test("resolveRoutineChartWindow no modo range agrega N semanas", async (t) => {
  const mod = await loadComputeStats();
  if (!mod) {
    t.skip("computeStats indisponível neste ambiente");
    return;
  }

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
});

test("buildRoutineChartBuckets usa os sete dias da semana no modo semana", async (t) => {
  const mod = await loadComputeStats();
  if (!mod) {
    t.skip("computeStats indisponível neste ambiente");
    return;
  }

  const buckets = mod.buildRoutineChartBuckets("week", "2026-11-23", "2026-11-29");

  assert.equal(buckets.length, 7);
  assert.equal(buckets[0].key, "2026-11-23");
  assert.match(buckets[0].label, /^Seg/);
  assert.equal(buckets[6].key, "2026-11-29");
});

test("buildRoutineChartBuckets usa uma entrada por semana no modo range", async (t) => {
  const mod = await loadComputeStats();
  if (!mod) {
    t.skip("computeStats indisponível neste ambiente");
    return;
  }

  const buckets = mod.buildRoutineChartBuckets("range", "2026-11-02", "2026-11-29");

  assert.equal(buckets.length, 4);
  assert.equal(buckets[0].key, "2026-11-02");
  assert.equal(buckets[3].key, "2026-11-23");
});

test("buildRoutineChartBuckets agrega por mês em ranges acima de 12 semanas", async (t) => {
  const mod = await loadComputeStats();
  if (!mod) {
    t.skip("computeStats indisponível neste ambiente");
    return;
  }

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
});

test("computeRoutineBucketSeries separa pai e subtarefas por bucket", async (t) => {
  const mod = await loadComputeStats();
  if (!mod) {
    t.skip("computeStats indisponível neste ambiente");
    return;
  }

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
});

test("computeRoutineBucketSeries agrega por semana no modo range", async (t) => {
  const mod = await loadComputeStats();
  if (!mod) {
    t.skip("computeStats indisponível neste ambiente");
    return;
  }

  const notes = [
    note({ id: "p1", date: "2026-11-02" }),
    note({ id: "c1", date: "2026-11-04", parentId: "p1" }),
    note({ id: "p2", date: "2026-11-23" }),
  ];
  const buckets = mod.buildRoutineChartBuckets("range", "2026-11-02", "2026-11-29");

  const [series] = mod.computeRoutineBucketSeries(notes, [ROUTINE], buckets, "week");

  assert.deepEqual(series.parents, [1, 0, 0, 1]);
  assert.deepEqual(series.subtasks, [1, 0, 0, 0]);
});

test("computeRoutineBucketSeries ordena pelo total e ignora rotinas sem dados", async (t) => {
  const mod = await loadComputeStats();
  if (!mod) {
    t.skip("computeStats indisponível neste ambiente");
    return;
  }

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
});
