import type { NoteBlock } from "@shared/types";

export interface NotesTree {
  roots: NoteBlock[];
  childrenByParent: Record<string, NoteBlock[]>;
}

/**
 * Splits a flat list into root notes and their direct children (one level).
 * A note whose parent is not present in the list is treated as a root.
 */
export function groupNotesByParent(notes: NoteBlock[]): NotesTree {
  const roots: NoteBlock[] = [];
  const childrenByParent: Record<string, NoteBlock[]> = {};
  const ids = new Set(notes.map((note) => note.id));

  for (const note of notes) {
    if (note.parentId && ids.has(note.parentId)) {
      const siblings = childrenByParent[note.parentId] ?? [];
      siblings.push(note);
      childrenByParent[note.parentId] = siblings;
    } else {
      roots.push(note);
    }
  }

  return { roots, childrenByParent };
}

/**
 * Returns the parent candidate for indenting `id`: the nearest previous
 * root-level, non-routine checkbox task. Only root-level checkboxes can be
 * indented; already-nested notes are not eligible.
 */
export function resolveIndentParent(notes: NoteBlock[], id: string): string | null {
  const index = notes.findIndex((note) => note.id === id);
  if (index < 0) return null;

  const note = notes[index];
  if (!note.isCheckbox || note.parentId) return null;

  for (let i = index - 1; i >= 0; i--) {
    const candidate = notes[i];
    if (candidate.parentId || candidate.routineId) continue;
    if (!candidate.isCheckbox) continue;
    return candidate.id;
  }

  return null;
}

/**
 * Index where a new child of `parentId` must be inserted: right after the last
 * note that already points to `parentId`, or right after the parent when it has
 * none. The parent keeps its position. Returns null when the parent is absent.
 */
export function resolveChildInsertIndex(
  notes: NoteBlock[],
  parentId: string,
): number | null {
  const parentIndex = notes.findIndex((note) => note.id === parentId);
  if (parentIndex < 0) return null;

  let lastChildIndex = parentIndex;
  for (let i = 0; i < notes.length; i++) {
    if (notes[i].parentId === parentId) lastChildIndex = i;
  }
  return lastChildIndex + 1;
}

/**
 * Applies a completion change to a single note. Never touches the parent — the
 * parent only changes when the user toggles it directly.
 */
export function applyCompletion(
  notes: NoteBlock[],
  id: string,
  completed: boolean,
  completedAt?: string,
): NoteBlock[] {
  return notes.map((note) => {
    if (note.id !== id) return note;
    const { completedAt: previousCompletedAt, ...rest } = note;
    return {
      ...rest,
      completed,
      ...(completed && (completedAt ?? previousCompletedAt)
        ? { completedAt: completedAt ?? previousCompletedAt }
        : {}),
    };
  });
}

/**
 * Returns the parent id to collapse after `toggledId` was set to `completed`,
 * or null. It collapses only when the toggle leaves every subtask of that
 * parent completed (the toggled one counted as completed). Unchecking never
 * collapses, so the parent stays open when a subtask is reopened.
 */
export function resolveCollapsedParentId(
  notes: NoteBlock[],
  toggledId: string,
  completed: boolean,
): string | null {
  if (!completed) return null;

  const parentId = notes.find((note) => note.id === toggledId)?.parentId;
  if (!parentId) return null;

  const allCompleted = notes
    .filter((note) => note.parentId === parentId)
    .every((note) => note.id === toggledId || note.completed);

  return allCompleted ? parentId : null;
}

/** Ids of every note below `id` (recursive), for local cascade removal. */
export function collectDescendantIds(notes: NoteBlock[], id: string): string[] {
  const result = new Set<string>();
  let changed = true;

  while (changed) {
    changed = false;
    for (const note of notes) {
      if (!note.parentId) continue;
      if (note.parentId !== id && !result.has(note.parentId)) continue;
      if (result.has(note.id)) continue;
      result.add(note.id);
      changed = true;
    }
  }

  return [...result];
}
