import type { NoteBlock } from "@shared/types";

export function removeRoutineLinkedNotes(
  notes: NoteBlock[],
  routineId: string,
): NoteBlock[] {
  return notes.filter((note) => note.routineId !== routineId);
}

export function updateRoutineLinkedNoteText(
  notes: NoteBlock[],
  routineId: string,
  newText: string,
): NoteBlock[] {
  return notes.map((note) =>
    note.routineId === routineId && !note.parentId
      ? { ...note, text: newText }
      : note,
  );
}

export function areAllRoutineTasksCompleted(notes: NoteBlock[]): boolean {
  const routineTasks = notes.filter(
    (note) => note.routineId && note.isCheckbox && !note.parentId,
  );
  return routineTasks.length > 0 && routineTasks.every((note) => note.completed);
}

export function partitionNotesByRoutine(notes: NoteBlock[]): {
  regularNotes: NoteBlock[];
  routineNotes: NoteBlock[];
} {
  const regularNotes: NoteBlock[] = [];
  const routineNotes: NoteBlock[] = [];
  for (const note of notes) {
    (note.routineId ? routineNotes : regularNotes).push(note);
  }
  return { regularNotes, routineNotes };
}
