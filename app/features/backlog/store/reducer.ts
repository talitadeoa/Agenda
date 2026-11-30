import type { BacklogAction } from "./actions";
import type { BacklogState } from "./state";

export function backlogReducer(
  state: BacklogState,
  action: BacklogAction,
): BacklogState {
  switch (action.type) {
    case "backlog/set":
      return {
        ...state,
        backlog: action.payload,
      };
    case "backlog/setLoaded":
      return {
        ...state,
        isLoaded: action.payload,
      };
    case "backlog/setFocusedBacklogId":
      return {
        ...state,
        focusedBacklogId: action.payload,
      };
    default:
      return state;
  }
}
