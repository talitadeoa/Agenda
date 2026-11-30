import type { NoteBlock } from "@shared/types";

/**
 * Garante "uma ocorrência de rotina por dia" mesmo em cima de dados legados.
 *
 * Versões antigas do app criavam a ocorrência com `generateId()` a cada carga,
 * então o mesmo dia podia acumular várias tarefas-pai da mesma rotina (era o
 * caso do dia 27 com 3 tarefas por rotina). Diferente da geração do template,
 * que só roda no dia corrente, esta limpeza pode rodar em qualquer dia
 * carregado: colapsar duplicatas não inventa histórico, só consolida o que já
 * existe.
 */
export interface RoutineOccurrenceCollapse {
  notes: NoteBlock[];
  /** Ids que precisam sair da base (pais duplicados e subtarefas sobras). */
  removedIds: string[];
  changed: boolean;
}

const textKey = (text: string) => text.trim().toLowerCase();

/**
 * Colapsa duplicatas da mesma rotina no mesmo dia. A ocorrência oficial é a que
 * tem texto, depois a que tem mais subtarefas e, por fim, a primeira da lista
 * (ordem estável do dia). As subtarefas dos pais descartados são reaproveitadas:
 * entram no pai oficial quando o texto ainda não existe lá, preservando o estado
 * de conclusão.
 */
export function collapseRoutineOccurrences(
  notes: NoteBlock[],
): RoutineOccurrenceCollapse {
  const parentsByRoutine = new Map<string, NoteBlock[]>();
  const childrenByParent = new Map<string, NoteBlock[]>();

  for (const note of notes) {
    if (!note.routineId) continue;
    if (note.parentId) {
      const bucket = childrenByParent.get(note.parentId) ?? [];
      bucket.push(note);
      childrenByParent.set(note.parentId, bucket);
      continue;
    }
    const bucket = parentsByRoutine.get(note.routineId) ?? [];
    bucket.push(note);
    parentsByRoutine.set(note.routineId, bucket);
  }

  const removedIds: string[] = [];
  const reparentedByParent = new Map<string, NoteBlock[]>();

  for (const parents of parentsByRoutine.values()) {
    if (parents.length < 2) continue;

    const ranked = [...parents].sort((a, b) => {
      const textA = a.text.trim() ? 1 : 0;
      const textB = b.text.trim() ? 1 : 0;
      if (textA !== textB) return textB - textA;
      const childrenA = (childrenByParent.get(a.id) ?? []).length;
      const childrenB = (childrenByParent.get(b.id) ?? []).length;
      return childrenB - childrenA;
    });

    const [winner, ...duplicates] = ranked;
    const keptTexts = new Set(
      (childrenByParent.get(winner.id) ?? []).map((child) => textKey(child.text)),
    );

    for (const duplicate of duplicates) {
      removedIds.push(duplicate.id);
      for (const child of childrenByParent.get(duplicate.id) ?? []) {
        const key = textKey(child.text);
        if (key.length === 0 || keptTexts.has(key)) {
          removedIds.push(child.id);
          continue;
        }
        keptTexts.add(key);
        const bucket = reparentedByParent.get(winner.id) ?? [];
        bucket.push({ ...child, parentId: winner.id });
        reparentedByParent.set(winner.id, bucket);
      }
    }
  }

  if (removedIds.length === 0) {
    return { notes, removedIds: [], changed: false };
  }

  const removed = new Set(removedIds);
  const reparentedIds = new Set(
    [...reparentedByParent.values()].flat().map((child) => child.id),
  );
  const nextNotes: NoteBlock[] = [];

  for (const note of notes) {
    if (removed.has(note.id) || reparentedIds.has(note.id)) continue;
    nextNotes.push(note);
  }

  // As subtarefas herdadas entram depois das subtarefas que o pai oficial já
  // tinha, preservando o bloco da rotina unido.
  for (const [parentId, reparented] of reparentedByParent) {
    let insertAt = -1;
    for (let index = 0; index < nextNotes.length; index++) {
      const note = nextNotes[index];
      if (note.id === parentId || note.parentId === parentId) insertAt = index;
    }
    if (insertAt < 0) continue;
    nextNotes.splice(insertAt + 1, 0, ...reparented);
  }

  return { notes: nextNotes, removedIds, changed: true };
}
