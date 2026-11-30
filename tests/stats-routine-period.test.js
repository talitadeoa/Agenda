import test from "node:test";
import assert from "node:assert/strict";

// computeStats pulls in astronomy-engine; carrega sob demanda e ignora quando
// o ambiente não conseguir resolver o módulo (mesma estratégia de
// routines-subtasks.test.js).
async function loadComputeStats() {
  try {
    return await import("../app/features/stats/domain/computeStats.ts");
  } catch {
    return null;
  }
}

const ROUTINE_ID = "d0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11";
const DELETED_ROUTINE_ID = "d0eebc99-9c0b-4ef8-bb6d-6bb9bd380a12";

function note(overrides) {
  return {
    id: overrides.id ?? "note",
    date: overrides.date,
    text: overrides.text ?? "rotina",
    isCheckbox: overrides.isCheckbox ?? true,
    completed: overrides.completed ?? false,
    completedAt: overrides.completedAt ?? null,
    routineId: overrides.routineId ?? ROUTINE_ID,
    parentId: overrides.parentId ?? null,
    createdAt: overrides.createdAt ?? null,
  };
}

test("rotina criada hoje só conta ocorrências a partir da data de criação", async (t) => {
  const mod = await loadComputeStats();
  if (!mod) {
    t.skip("computeStats indisponível neste ambiente");
    return;
  }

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
});

test("ocorrências anteriores à criação da rotina não contam nas estatísticas", async (t) => {
  const mod = await loadComputeStats();
  if (!mod) {
    t.skip("computeStats indisponível neste ambiente");
    return;
  }

  const routine = {
    id: ROUTINE_ID,
    text: "job",
    type: "daily",
    days: [1],
    startDate: "2026-11-23",
  };

  const notes = [
    note({ id: "antes", date: "2026-11-16", completed: true }),
    note({ id: "no-dia", date: "2026-11-23", completed: true }),
  ];

  const stats = mod.computeRoutineStats(notes, [routine], "2025-11-24", "2026-11-23");

  assert.equal(stats[0].completed, 1);
  assert.equal(stats[0].expected, 1);
  assert.equal(stats[0].rate, 1);
});

test("rotina apagada não aparece nas estatísticas", async (t) => {
  const mod = await loadComputeStats();
  if (!mod) {
    t.skip("computeStats indisponível neste ambiente");
    return;
  }

  const notes = [
    note({ id: "apagada", date: "2026-11-16", completed: true, routineId: DELETED_ROUTINE_ID }),
  ];

  const stats = mod.computeRoutineStats(notes, [], "2026-11-01", "2026-11-30");

  assert.deepEqual(stats, []);
});

test("rotina criada depois da janela consultada não aparece", async (t) => {
  const mod = await loadComputeStats();
  if (!mod) {
    t.skip("computeStats indisponível neste ambiente");
    return;
  }

  const routine = {
    id: ROUTINE_ID,
    text: "nova",
    type: "daily",
    days: [1],
    startDate: "2026-12-01",
  };

  const stats = mod.computeRoutineStats([], [routine], "2026-11-01", "2026-11-30");

  assert.deepEqual(stats, []);
});

test("computeRoutineWeekdayByRoutine ignora rotina apagada e dias anteriores à criação", async (t) => {
  const mod = await loadComputeStats();
  if (!mod) {
    t.skip("computeStats indisponível neste ambiente");
    return;
  }

  const routine = {
    id: ROUTINE_ID,
    text: "job",
    type: "daily",
    days: [1],
    startDate: "2026-11-23",
  };

  const notes = [
    note({ id: "antes", date: "2026-11-16", completed: true }),
    note({ id: "no-dia", date: "2026-11-23", completed: true }),
    note({ id: "apagada", date: "2026-11-23", completed: true, routineId: DELETED_ROUTINE_ID }),
  ];

  const series = mod.computeRoutineWeekdayByRoutine(notes, [routine]);

  assert.equal(series.length, 1);
  assert.equal(series[0].total, 1);
  assert.equal(series[0].points[1], 1);
});

test("matcher só considera a rotina a partir da data de criação", async () => {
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
});
