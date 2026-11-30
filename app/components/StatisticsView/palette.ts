/**
 * Paleta das séries de rotina nos gráficos de estatísticas. Mantida em um
 * módulo próprio para que os gráficos usem a mesma cor para a mesma rotina.
 */
export const ROUTINE_SERIES_COLORS = [
  "var(--color-theme-accent-primary)",
  "var(--color-theme-accent-secondary)",
  "var(--color-theme-accent-tertiary)",
  "var(--color-theme-accent-quaternary)",
  "var(--color-theme-accent-strong)",
];

/**
 * Acima disso a legenda e as linhas ficam ilegíveis, então os gráficos por
 * subtarefa mostram as mais concluídas e avisam quantas ficaram de fora.
 */
export const MAX_SUBTASK_SERIES = 8;

const SUBTASK_MIX_STEPS = [0, 24, -24, 42, -42];

export function routineColor(index: number): string {
  return ROUTINE_SERIES_COLORS[index % ROUTINE_SERIES_COLORS.length];
}

/**
 * Cor de uma subtarefa: parte da cor da rotina e clareia/escurece conforme a
 * posição da subtarefa dentro dela, para as linhas da mesma rotina ficarem
 * relacionadas mas distinguíveis.
 */
export function subtaskColor(routineIndex: number, subtaskIndex: number): string {
  const base = routineColor(routineIndex);
  const step = SUBTASK_MIX_STEPS[subtaskIndex % SUBTASK_MIX_STEPS.length];
  const amount = Math.abs(step);
  if (amount === 0) return base;
  const target = step > 0 ? "#ffffff" : "#000000";
  return `color-mix(in srgb, ${base} ${100 - amount}%, ${target} ${amount}%)`;
}
