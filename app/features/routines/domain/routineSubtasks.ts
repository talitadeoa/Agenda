import type { RoutineSubtask } from "@shared/types";

/** Assinatura estável das subtarefas (id + texto), para comparar listas. */
export function routineSubtasksSignature(
  subtasks: readonly RoutineSubtask[] | undefined,
): string {
  return (subtasks ?? [])
    .map((subtask) => `${subtask.id}\u0000${subtask.text}`)
    .join("\u0001");
}

export interface IncomingRoutineSubtasksInput {
  incoming: readonly RoutineSubtask[] | undefined;
  local: readonly RoutineSubtask[];
  /** Assinatura da última lista emitida por `onUpdate` (null = nenhuma). */
  lastEmittedSignature: string | null;
}

/**
 * Decide se o editor deve adotar a lista de subtarefas vinda das props.
 * Retorna `null` quando o estado local deve ser mantido:
 * - a lista recebida é o eco da nossa própria emissão (o pai filtra vazias);
 * - o conteúdo é igual ao que já está local.
 */
export function resolveIncomingRoutineSubtasks(
  input: IncomingRoutineSubtasksInput,
): RoutineSubtask[] | null {
  const incoming = input.incoming ?? [];
  const incomingSignature = routineSubtasksSignature(incoming);
  if (
    input.lastEmittedSignature !== null &&
    incomingSignature === input.lastEmittedSignature
  ) {
    return null;
  }
  if (incomingSignature === routineSubtasksSignature(input.local)) {
    return null;
  }
  return incoming.map((subtask) => ({ ...subtask }));
}
