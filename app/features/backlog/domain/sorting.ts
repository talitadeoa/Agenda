import type { BacklogItem } from "@shared/types";

/** Mantido por compatibilidade: sem tags, preserva a ordem original. */
export function backlogImportantFirstComparator(
  _a: BacklogItem,
  _b: BacklogItem,
): number {
  return 0;
}

/** Cópia da lista sem reordenar (a prioridade por tag foi removida). */
export function sortBacklogImportantFirst(
  items: BacklogItem[],
): BacklogItem[] {
  return [...items];
}
