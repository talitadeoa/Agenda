// Feature barrel exports
export { useNotes, useLunarNotes, useWeekNotes, useNoteIndicators, NotesProvider } from "./notes";
export { useBacklog, BacklogProvider } from "./backlog";
export { useRoutines, useRoutineTimeBlocks, RoutinesProvider } from "./routines";
export { useMetas, MetasProvider } from "./metas";
export { usePages, PagesProvider } from "./pages";
export {
  useProjects,
  useProjectSummaries,
  useProjectTasks,
  ProjectsProvider,
} from "./projects";
export {
  useDateNavigation,
  useLunarData,
  useMoonPhase,
  usePrincipalPhases,
  getLunarDay,
  getLunarDays,
  CalendarProvider,
} from "./calendar";
export type { MoonPhaseDisplay } from "./calendar";
export { useCelebration, CelebrationProvider } from "./celebration";
export { useTags, TagsProvider } from "./tags";
export { useDayMood, DayMoodProvider } from "./dayMood";
export {
  useTheme,
  useUiSettings,
  useDatabase,
  SettingsProvider,
} from "./settings";
export { useMobileUI, MobileProvider } from "./mobile";
export * from "./interaction";
export { FeatureProviders } from "./providers/FeatureProviders";
