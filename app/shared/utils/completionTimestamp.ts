/**
 * Marca de tempo de conclusão.
 *
 * Regra única para todas as listas (notas do dia, semana, lunações e
 * pendências): a data é gravada quando a tarefa vira concluída, preservada se
 * ela já estava concluída e apagada quando é desmarcada.
 */

export function normalizeCompletedAt(value: unknown): string | undefined {
  if (typeof value !== "string" || !value.trim()) return undefined;
  const time = Date.parse(value);
  if (Number.isNaN(time)) return undefined;
  return new Date(time).toISOString();
}

export function resolveCompletedAt(
  completed: boolean,
  previousCompletedAt?: string | null,
  now: Date = new Date(),
): string | undefined {
  if (!completed) return undefined;
  return normalizeCompletedAt(previousCompletedAt) ?? now.toISOString();
}
