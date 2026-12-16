import type { ProjectsAction } from "./actions";
import type { ProjectsState } from "./state";

export function projectsReducer(
  state: ProjectsState,
  action: ProjectsAction,
): ProjectsState {
  switch (action.type) {
    case "projects/set":
      return {
        ...state,
        projects: action.payload,
      };
    case "projects/setSelectedProjectId":
      return {
        ...state,
        selectedProjectId: action.payload,
      };
    case "projects/setLoaded":
      return {
        ...state,
        isLoaded: action.payload,
      };
    case "projects/replaceState":
      return action.payload;
    default:
      return state;
  }
}
