import type { NoteBlock } from "@shared/types";

export type NotesAction =
  | { type: "notes/set"; payload: NoteBlock[] }
  | { type: "notes/setForDate"; payload: { date: string; notes: NoteBlock[] } }
  | { type: "notes/setFocusedNoteId"; payload: string | null }
  | { type: "notes/toggleExpanded"; payload: string }
  | { type: "notes/expand"; payload: string }
  | { type: "notes/setExpanded"; payload: string[] }
  | { type: "notes/setLoaded"; payload: boolean };

export const notesActions = {
  setNotes(notes: NoteBlock[]): NotesAction {
    return { type: "notes/set", payload: notes };
  },
  setNotesForDate(date: string, notes: NoteBlock[]): NotesAction {
    return { type: "notes/setForDate", payload: { date, notes } };
  },
  setFocusedNoteId(noteId: string | null): NotesAction {
    return { type: "notes/setFocusedNoteId", payload: noteId };
  },
  toggleExpanded(noteId: string): NotesAction {
    return { type: "notes/toggleExpanded", payload: noteId };
  },
  expand(noteId: string): NotesAction {
    return { type: "notes/expand", payload: noteId };
  },
  setExpanded(noteIds: string[]): NotesAction {
    return { type: "notes/setExpanded", payload: noteIds };
  },
  setLoaded(isLoaded: boolean): NotesAction {
    return { type: "notes/setLoaded", payload: isLoaded };
  },
};
