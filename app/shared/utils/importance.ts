interface TextLike {
  text: string | null | undefined;
}

interface PreviewNoteLike extends TextLike {
  isCheckbox: boolean;
  completed: boolean;
}

/** Mantido por compatibilidade: sem tags, a ordenação preserva a original. */
export function importantFirstComparator(_a: TextLike, _b: TextLike): number {
  return 0;
}

/** Cópia da lista sem reordenar (a prioridade por tag foi removida). */
export function sortImportantFirst<T extends TextLike>(items: T[]): T[] {
  return [...items];
}

/**
 * Ordem do resumo do calendário: tarefas pendentes, notas e concluídas,
 * preservando a ordem original dentro de cada grupo.
 */
export function sortPreviewNotesImportantFirst<T extends PreviewNoteLike>(
  notes: T[],
): T[] {
  const score = (note: PreviewNoteLike) => {
    if (note.isCheckbox && !note.completed) return 0;
    if (!note.isCheckbox) return 1;
    return 2;
  };

  return [...notes].sort((a, b) => score(a) - score(b));
}
