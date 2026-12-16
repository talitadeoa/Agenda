import type { ProjectsState } from "./state";

export function selectProjects(state: ProjectsState) {
  return state.projects;
}

export function selectSelectedProjectId(state: ProjectsState) {
  return state.selectedProjectId;
}

export function selectProjectsLoaded(state: ProjectsState) {
  return state.isLoaded;
}
