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

/** Mantém a ordem de cada dia de um mapa `date -> notes`. */
export function sortNotesByDateImportantFirst(
  notesByDate: Record<string, NoteBlock[]>,
): Record<string, NoteBlock[]> {
  const result: Record<string, NoteBlock[]> = {};
  for (const [dateStr, notes] of Object.entries(notesByDate)) {
    result[dateStr] = [...notes];
  }
  return result;
}
