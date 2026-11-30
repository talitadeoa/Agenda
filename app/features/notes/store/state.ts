import type { NoteBlock } from "@shared/types";

export interface NotesState {
  notes: NoteBlock[];
  focusedNoteId: string | null;
  expandedNoteIds: string[];
  /** Dia a que `notes` pertence; `null` até o primeiro load. */
  notesDate: string | null;
  isLoaded: boolean;
}

export const initialNotesState: NotesState = {
  notes: [],
  focusedNoteId: null,
  expandedNoteIds: [],
  notesDate: null,
  isLoaded: false,
};
