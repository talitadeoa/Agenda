export { useProjects } from "./hooks/useProjects";
export { useProjectSummaries, useProjectTasks } from "./hooks/useProjectTasks";
export {
  useProjectTaskSchedule,
  useProjectTaskSchedules,
} from "./hooks/useProjectTaskSchedule";
export { ProjectsProvider } from "./store";
export {
  buildProjectProgressSummaries,
  buildProjectTaskReorder,
  computeProjectProgress,
  detachProjectTasks,
  filterProjects,
  groupProjectsByArea,
  groupTasksBySection,
  selectProjectRoutines,
  selectProjectTasks,
  sortProjectTasks,
  sortProjectsByOrder,
  splitProjectTasks,
} from "./domain/projectProgress";
export type {
  ProjectGroup,
  ProjectProgress,
  ProjectProgressSummary,
} from "./domain/projectProgress";
export { PROJECT_COLOR_LABELS, PROJECT_COLOR_OPTIONS } from "./domain/projectColors";
