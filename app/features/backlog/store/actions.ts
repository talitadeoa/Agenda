import type { BacklogItem } from "@shared/types";

export type BacklogAction =
  | { type: "backlog/set"; payload: BacklogItem[] }
  | { type: "backlog/setLoaded"; payload: boolean }
  | { type: "backlog/setFocusedBacklogId"; payload: string | null };

export const backlogActions = {
  setBacklog(backlog: BacklogItem[]): BacklogAction {
    return { type: "backlog/set", payload: backlog };
  },
  setLoaded(isLoaded: boolean): BacklogAction {
    return { type: "backlog/setLoaded", payload: isLoaded };
  },
  setFocusedBacklogId(backlogId: string | null): BacklogAction {
    return { type: "backlog/setFocusedBacklogId", payload: backlogId };
  },
};
