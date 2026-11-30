import { useBacklogContext } from "@features/backlog/store";

export function useBacklog() {
  return useBacklogContext();
}
