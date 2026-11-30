import type { BacklogItem } from "@shared/types";

export interface BacklogState {
  backlog: BacklogItem[];
  isLoaded: boolean;
  focusedBacklogId: string | null;
}

export const initialBacklogState: BacklogState = {
  backlog: [],
  isLoaded: false,
  focusedBacklogId: null,
};
