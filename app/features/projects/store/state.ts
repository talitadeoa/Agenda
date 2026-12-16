import type { Project } from "@shared/types";

export interface ProjectsState {
  projects: Project[];
  selectedProjectId: string | null;
  isLoaded: boolean;
}

export const initialProjectsState: ProjectsState = {
  projects: [],
  selectedProjectId: null,
  isLoaded: false,
};
