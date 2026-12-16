import type { Project } from "@shared/types";
import type { ProjectsState } from "./state";

export type ProjectsAction =
  | { type: "projects/set"; payload: Project[] }
  | { type: "projects/setSelectedProjectId"; payload: string | null }
  | { type: "projects/setLoaded"; payload: boolean }
  | { type: "projects/replaceState"; payload: ProjectsState };

export const projectsActions = {
  setProjects(projects: Project[]): ProjectsAction {
    return { type: "projects/set", payload: projects };
  },
  setSelectedProjectId(projectId: string | null): ProjectsAction {
    return { type: "projects/setSelectedProjectId", payload: projectId };
  },
  setLoaded(isLoaded: boolean): ProjectsAction {
    return { type: "projects/setLoaded", payload: isLoaded };
  },
  replaceState(state: ProjectsState): ProjectsAction {
    return { type: "projects/replaceState", payload: state };
  },
};
