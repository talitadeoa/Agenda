import type { NotesState } from "./state";
import { computeDayProgress } from "@shared/utils/dayProgress";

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
  const progress = computeDayProgress(state.notes);
  return {
    completed: progress.completedCount,
    total: progress.totalCheckboxes,
  };
}
