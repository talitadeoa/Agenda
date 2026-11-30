import type { NotesState } from "./state";

export function selectNotes(state: NotesState) {
  return state.notes;
}

export function selectNotesDate(state: NotesState) {
  return state.notesDate;
}

export function selectFocusedNoteId(state: NotesState) {
  return state.focusedNoteId;
}

export function selectExpandedNoteIds(state: NotesState) {
  return state.expandedNoteIds;
}

export function selectIsNotesLoaded(state: NotesState) {
  return state.isLoaded;
}

export function selectNoteProgress(state: NotesState) {
  let completed = 0;
  let total = 0;

  for (const note of state.notes) {
    if (!note.isCheckbox) continue;
    if (note.parentId) continue;
    total++;
    if (note.completed) completed++;
  }

  return {
    completed,
    total,
  };
}
