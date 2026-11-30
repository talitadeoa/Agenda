import test from "node:test";
import assert from "node:assert/strict";

// computeStats depends on astronomy-engine; load it lazily and skip when the
// environment cannot resolve the module (same strategy as
// stats-routine-period.test.js).
async function loadComputeStats() {
  try {
    return await import("../app/features/stats/domain/computeStats.ts");
  } catch {
    return null;
  }
}

const ACADEMIA_ID = "d0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11";
const LEITURA_ID = "d0eebc99-9c0b-4ef8-bb6d-6bb9bd380a12";
const DELETED_ID = "d0eebc99-9c0b-4ef8-bb6d-6bb9bd380a13";

const ACADEMIA = {
  id: ACADEMIA_ID,
  text: "Academia",
  type: "daily",
  days: [1, 3, 5],
};

const LEITURA = {
  id: LEITURA_ID,
  text: "Leitura",
  type: "daily",
  days: [2, 4],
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

test("gera uma série por rotina com contagem por dia da semana", async (t) => {
  const mod = await loadComputeStats();
  if (!mod) {
    t.skip("computeStats indisponível neste ambiente");
    return;
  }

  // 2026-11-23 é segunda, 2026-11-24 terça, 2026-11-25 quarta.
  const notes = [
    note({ id: "a1", date: "2026-11-23", routineId: ACADEMIA_ID }),
    note({ id: "a2", date: "2026-11-25", routineId: ACADEMIA_ID }),
    note({ id: "a3", date: "2026-11-23", routineId: ACADEMIA_ID, completed: false }),
    note({ id: "l1", date: "2026-11-24", routineId: LEITURA_ID }),
  ];

  const series = mod.computeRoutineWeekdayByRoutine(notes, [ACADEMIA, LEITURA]);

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
});

test("ordena as rotinas pelo total de conclusões", async (t) => {
  const mod = await loadComputeStats();
  if (!mod) {
    t.skip("computeStats indisponível neste ambiente");
    return;
  }

  const notes = [
    note({ id: "a1", date: "2026-11-23", routineId: ACADEMIA_ID }),
    note({ id: "l1", date: "2026-11-24", routineId: LEITURA_ID }),
    note({ id: "l2", date: "2026-11-26", routineId: LEITURA_ID }),
  ];

  const series = mod.computeRoutineWeekdayByRoutine(notes, [ACADEMIA, LEITURA]);

  assert.deepEqual(
    series.map((item) => item.routineId),
    [LEITURA_ID, ACADEMIA_ID],
  );
});

test("ignora ocorrências anteriores à criação da rotina", async (t) => {
  const mod = await loadComputeStats();
  if (!mod) {
    t.skip("computeStats indisponível neste ambiente");
    return;
  }

  const routine = { ...ACADEMIA, startDate: "2026-11-25" };
  const notes = [
    note({ id: "antes", date: "2026-11-23" }),
    note({ id: "depois", date: "2026-11-25" }),
  ];

  const series = mod.computeRoutineWeekdayByRoutine(notes, [routine]);

  assert.deepEqual(series[0].points, [0, 0, 0, 1, 0, 0, 0]);
  assert.equal(series[0].total, 1);
});

test("separa subtarefas das ocorrências pai por dia da semana", async (t) => {
  const mod = await loadComputeStats();
  if (!mod) {
    t.skip("computeStats indisponível neste ambiente");
    return;
  }

  const notes = [
    note({ id: "parent", date: "2026-11-23", routineId: ACADEMIA_ID }),
    note({ id: "child-1", date: "2026-11-23", routineId: ACADEMIA_ID, parentId: "parent" }),
    note({ id: "child-2", date: "2026-11-25", routineId: ACADEMIA_ID, parentId: "parent" }),
    note({ id: "child-3", date: "2026-11-25", routineId: ACADEMIA_ID, parentId: "parent", completed: false }),
  ];

  const series = mod.computeRoutineWeekdayByRoutine(notes, [ACADEMIA]);

  assert.deepEqual(series[0].points, [0, 1, 0, 0, 0, 0, 0]);
  assert.equal(series[0].total, 1);
  assert.deepEqual(series[0].subtaskPoints, [0, 1, 0, 1, 0, 0, 0]);
  assert.equal(series[0].subtaskTotal, 2);
});

test("mantém na série a rotina que só tem subtarefas concluídas", async (t) => {
  const mod = await loadComputeStats();
  if (!mod) {
    t.skip("computeStats indisponível neste ambiente");
    return;
  }

  const notes = [
    note({ id: "parent", date: "2026-11-23", routineId: ACADEMIA_ID, completed: false }),
    note({ id: "child", date: "2026-11-23", routineId: ACADEMIA_ID, parentId: "parent" }),
  ];

  const series = mod.computeRoutineWeekdayByRoutine(notes, [ACADEMIA]);

  assert.equal(series.length, 1);
  assert.equal(series[0].total, 0);
  assert.equal(series[0].subtaskTotal, 1);
});

test("ignora rotina apagada e rotinas sem conclusão", async (t) => {
  const mod = await loadComputeStats();
  if (!mod) {
    t.skip("computeStats indisponível neste ambiente");
    return;
  }

  const notes = [
    note({ id: "apagada", date: "2026-11-23", routineId: DELETED_ID }),
    note({ id: "apagada-filha", date: "2026-11-23", routineId: DELETED_ID, parentId: "apagada" }),
    note({ id: "parent", date: "2026-11-25", routineId: ACADEMIA_ID }),
  ];

  const series = mod.computeRoutineWeekdayByRoutine(notes, [ACADEMIA, LEITURA]);

  assert.deepEqual(
    series.map((item) => item.routineId),
    [ACADEMIA_ID],
  );
  assert.equal(series[0].total, 1);
});

test("expõe o texto da rotina para a legenda", async (t) => {
  const mod = await loadComputeStats();
  if (!mod) {
    t.skip("computeStats indisponível neste ambiente");
    return;
  }

  const series = mod.computeRoutineWeekdayByRoutine(
    [note({ id: "a1", date: "2026-11-23" })],
    [ACADEMIA],
  );

  assert.equal(series[0].text, "Academia");
});
