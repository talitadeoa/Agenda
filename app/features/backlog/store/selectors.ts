import type { BacklogState } from "./state";

export function selectBacklog(state: BacklogState) {
  return state.backlog;
}

export function selectIsBacklogLoaded(state: BacklogState) {
  return state.isLoaded;
}

export function selectFocusedBacklogId(state: BacklogState) {
  return state.focusedBacklogId;
}

export function selectCompletedBacklogCount(state: BacklogState) {
  return state.backlog.filter((item) => item.completed).length;
}
