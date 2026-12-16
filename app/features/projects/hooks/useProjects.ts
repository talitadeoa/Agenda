import { useProjectsContext } from "@features/projects/store";

export function useProjects() {
  return useProjectsContext();
}
