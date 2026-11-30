import type { BacklogItem } from "@shared/types";
import { hasImportantTag } from "@shared/utils/tags";

function backlogItemIsImportant(item: BacklogItem): boolean {
  if (hasImportantTag(item.text)) return true;
  return (item.subtasks ?? []).some((subtask) => hasImportantTag(subtask.text));
}

/**
 * Sort comparator that places backlog items tagged with #importante first
 * (either on the item text or on one of its subtasks), keeping the original
 * relative order otherwise (stable sort).
 */
export function backlogImportantFirstComparator(
  a: BacklogItem,
  b: BacklogItem,
): number {
  const aImportant = backlogItemIsImportant(a);
  const bImportant = backlogItemIsImportant(b);
  if (aImportant === bImportant) return 0;
  return aImportant ? -1 : 1;
}

/** Copy of `items` with #importante ones first (never mutates the input). */
export function sortBacklogImportantFirst(
  items: BacklogItem[],
): BacklogItem[] {
  return [...items].sort(backlogImportantFirstComparator);
}
