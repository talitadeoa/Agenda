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

const ACADEMIA_ID = "d0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11";
const LEITURA_ID = "d0eebc99-9c0b-4ef8-bb6d-6bb9bd380a12";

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

function note(overrides) {
  return {
    id: overrides.id ?? "note",
    date: overrides.date,
    text: overrides.text ?? "rotina",
    isCheckbox: true,
    completed: overrides.completed ?? true,
    completedAt: null,
    routineId: overrides.routineId ?? ACADEMIA_ID,
    parentId: overrides.parentId ?? null,
    createdAt: null,
  };
}

test("computeRoutineSubtaskBucketSeries devolve uma série por subtarefa", async (t) => {
  const mod = await loadComputeStats();
  if (!mod) {
    t.skip("computeStats indisponível neste ambiente");
    return;
  }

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
});

test("subtarefas iguais em rotinas diferentes ficam em séries separadas", async (t) => {
  const mod = await loadComputeStats();
  if (!mod) {
    t.skip("computeStats indisponível neste ambiente");
    return;
  }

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
});

test("computeRoutineSubtaskBucketSeries agrega por semana no modo range", async (t) => {
  const mod = await loadComputeStats();
  if (!mod) {
    t.skip("computeStats indisponível neste ambiente");
    return;
  }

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
});

test("computeRoutineSubtaskBucketSeries ignora pai, não concluídas e rotina apagada", async (t) => {
  const mod = await loadComputeStats();
  if (!mod) {
    t.skip("computeStats indisponível neste ambiente");
    return;
  }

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
});

test("computeRoutineSubtaskWeekday devolve uma série por subtarefa", async (t) => {
  const mod = await loadComputeStats();
  if (!mod) {
    t.skip("computeStats indisponível neste ambiente");
    return;
  }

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
});

test("computeRoutineSubtaskWeekday respeita a criação da rotina", async (t) => {
  const mod = await loadComputeStats();
  if (!mod) {
    t.skip("computeStats indisponível neste ambiente");
    return;
  }

  const routine = { ...ACADEMIA, startDate: "2026-11-25" };
  const notes = [
    note({ id: "antes", date: "2026-11-23", parentId: "p1", text: "Aquecer" }),
    note({ id: "depois", date: "2026-11-25", parentId: "p2", text: "Aquecer" }),
  ];

  const series = mod.computeRoutineSubtaskWeekday(notes, [routine]);

  assert.equal(series.length, 1);
  assert.deepEqual(series[0].points, [0, 0, 0, 1, 0, 0, 0]);
  assert.equal(series[0].total, 1);
});

test("subtaskColor deriva da cor da rotina e diferencia as subtarefas", async () => {
  const { routineColor, subtaskColor } = await import(
    "../app/components/StatisticsView/palette.ts"
  );

  assert.equal(subtaskColor(0, 0), routineColor(0));
  assert.notEqual(subtaskColor(0, 0), subtaskColor(0, 1));
  assert.notEqual(subtaskColor(0, 1), subtaskColor(0, 2));
  assert.match(subtaskColor(0, 1), /color-mix\(in srgb, var\(--color-theme-accent-primary\)/);
  assert.match(subtaskColor(1, 0), /var\(--color-theme-accent-secondary\)/);
});
