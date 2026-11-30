import type { NotesAction } from "./actions";
import type { NotesState } from "./state";

export function notesReducer(state: NotesState, action: NotesAction): NotesState {
  switch (action.type) {
    case "notes/set":
      return {
        ...state,
        notes: action.payload,
      };
    case "notes/setForDate":
      return {
        ...state,
        notes: action.payload.notes,
        notesDate: action.payload.date,
      };
    case "notes/setFocusedNoteId":
      return {
        ...state,
        focusedNoteId: action.payload,
      };
    case "notes/toggleExpanded": {
      const id = action.payload;
      const isExpanded = state.expandedNoteIds.includes(id);
      return {
        ...state,
        expandedNoteIds: isExpanded
          ? state.expandedNoteIds.filter((item) => item !== id)
          : [...state.expandedNoteIds, id],
      };
    }
    case "notes/expand":
      return state.expandedNoteIds.includes(action.payload)
        ? state
        : { ...state, expandedNoteIds: [...state.expandedNoteIds, action.payload] };
    case "notes/setExpanded":
      return { ...state, expandedNoteIds: action.payload };
    case "notes/setLoaded":
      return {
        ...state,
        isLoaded: action.payload,
      };
    default:
      return state;
  }
}
