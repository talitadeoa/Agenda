import type { NoteBlock } from "@shared/types";
import {
  importantFirstComparator,
  sortImportantFirst,
  sortPreviewNotesImportantFirst,
} from "@shared/utils/importance";

export {
  importantFirstComparator,
  sortImportantFirst,
  sortPreviewNotesImportantFirst,
};

/** Applies the #importante priority to every day of a `date -> notes` map. */
export function sortNotesByDateImportantFirst(
  notesByDate: Record<string, NoteBlock[]>,
): Record<string, NoteBlock[]> {
  const result: Record<string, NoteBlock[]> = {};
  for (const [dateStr, notes] of Object.entries(notesByDate)) {
    result[dateStr] = sortImportantFirst(notes);
  }
  return result;
}
