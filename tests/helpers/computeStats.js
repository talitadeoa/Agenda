export async function loadComputeStats() {
  try {
    return await import("../../app/features/stats/domain/computeStats.ts");
  } catch {
    return null;
  }
}

export async function loadComputeStatsOrSkip(t) {
  const mod = await loadComputeStats();
  if (!mod) t.skip("computeStats indisponível neste ambiente");
  return mod;
}

export function createRoutineNote(defaults = {}) {
  const base = {
    id: "note",
    text: "rotina",
    isCheckbox: true,
    completed: false,
    completedAt: null,
    routineId: null,
    parentId: null,
    createdAt: null,
    ...defaults,
  };

  return (overrides = {}) => ({
    id: overrides.id ?? base.id,
    date: overrides.date ?? base.date,
    text: overrides.text ?? base.text,
    isCheckbox: overrides.isCheckbox ?? base.isCheckbox,
    completed: overrides.completed ?? base.completed,
    completedAt: overrides.completedAt ?? base.completedAt,
    routineId: overrides.routineId ?? base.routineId,
    parentId: overrides.parentId ?? base.parentId,
    createdAt: overrides.createdAt ?? base.createdAt,
  });
}
