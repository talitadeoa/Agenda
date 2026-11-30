import { hasImportantTag } from "./tags";

interface TextLike {
  text: string | null | undefined;
}

interface PreviewNoteLike extends TextLike {
  isCheckbox: boolean;
  completed: boolean;
}

/**
 * Sort comparator that places notes/tasks tagged with #importante first,
 * preserving the original relative order otherwise (stable sort).
 */
export function importantFirstComparator(a: TextLike, b: TextLike): number {
  const aImportant = hasImportantTag(a.text);
  const bImportant = hasImportantTag(b.text);
  if (aImportant === bImportant) return 0;
  return aImportant ? -1 : 1;
}

/** Copy of `items` with #importante entries first (never mutates the input). */
export function sortImportantFirst<T extends TextLike>(items: T[]): T[] {
  return [...items].sort(importantFirstComparator);
}

/**
 * Calendar day preview ordering: #importante first, then pending tasks, then
 * plain notes, then completed tasks — original order kept inside each group.
 */
export function sortPreviewNotesImportantFirst<T extends PreviewNoteLike>(
  notes: T[],
): T[] {
  const score = (note: PreviewNoteLike) => {
    if (note.isCheckbox && !note.completed) return 0;
    if (!note.isCheckbox) return 1;
    return 2;
  };

  return [...notes].sort((a, b) => {
    const important = importantFirstComparator(a, b);
    return important !== 0 ? important : score(a) - score(b);
  });
}
