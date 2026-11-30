import { useNotesContext } from "@features/notes/store";

export function useNotes() {
  return useNotesContext();
}
