import type {
  AgendaTab,
  BacklogItem,
  CheckboxStyle,
  LunarDayInfo,
  NoteBlock,
  Page,
  Project,
  Routine,
} from "@shared/types";

interface SharedNavPropsParams {
  activeTab: AgendaTab;
  onTabChange: (tab: AgendaTab) => void;
  currentTime: Date;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  onOpenRoutines: () => void;
  onOpenMetas: () => void;
}

interface CalendarViewBasePropsParams {
  selectedDate: Date;
  onSelectDate: (date: Date) => void;
  notes: NoteBlock[];
  backlog: BacklogItem[];
  onUpdateNote: (id: string, updates: Partial<NoteBlock>) => void;
  onAddNote: (
    afterId?: string,
    isCheckbox?: boolean,
    initial?: {
      text?: string;
      completed?: boolean;
      completedAt?: string;
      parentId?: string;
      startTime?: string;
      endTime?: string;
    },
  ) => unknown;
  onRemoveNote: (id: string) => unknown;
  onMoveNoteToBacklog: (id: string) => void;
  focusedNoteId: string | null;
  setFocusedNoteId: (id: string | null) => void;
  onUpdateBacklog: (id: string, updates: Partial<BacklogItem>) => void;
  onMoveBacklogToNotes: (id: string) => void;
  onAddBacklogItem: (afterId?: string, initial?: Partial<BacklogItem>) => string;
  onRemoveBacklogItem: (id: string) => unknown;
  checkboxStyle: CheckboxStyle;
  focusedBacklogId: string | null;
  setFocusedBacklogId: (id: string | null) => void;
  dateHasNotes: (date: Date) => boolean;
  getDatePreviewItems: (date: Date) => Array<{
    id: string;
    text: string;
    isCheckbox: boolean;
    completed: boolean;
  }>;
  lunarData: Record<string, LunarDayInfo>;
  searchQuery: string;
  onOpenMetas: () => void;
  activeTag?: string | null;
  weekTagFilterTexts?: string[];
}

interface CalendarWeekPropsParams {
  calendarRange: "month" | "week";
  onCalendarRangeChange: (range: "month" | "week") => void;
  weekDates: string[];
  weekNotesByDate: Record<string, NoteBlock[]>;
  weekNotesLoading: boolean;
  weekFocusedNoteId: string | null;
  onWeekNoteFocused: () => void;
  onAddWeekNote: (
    dateStr: string,
    afterId?: string,
    isCheckbox?: boolean,
    initial?: {
      parentId?: string;
      text?: string;
      startTime?: string;
      endTime?: string;
    },
  ) => Promise<string | null>;
  onUpdateWeekNote: (
    dateStr: string,
    noteId: string,
    updates: Partial<NoteBlock>,
  ) => void;
  onRemoveWeekNote: (dateStr: string, noteId: string) => void;
  onMoveWeekNoteToBacklog: (dateStr: string, noteId: string) => void;
  onMoveWeekNoteSchedule: (
    fromDate: string,
    noteId: string,
    target: { date: string; startTime: string; endTime: string },
  ) => void;
  /** Agenda uma rotina pelo Time blocking (o horário fica na rotina). */
  onScheduleRoutine?: (
    routineId: string,
    schedule: { startTime?: string; endTime?: string; date?: string },
  ) => void;
  /** Editar o título de um bloco de rotina pelo Time blocking. */
  onUpdateRoutineText?: (routineId: string, text: string) => void;
  /**
   * Salva a rotina pelo menu completo do bloco no Time blocking (recorrência,
   * horários, subtarefas) — o mesmo editor do menu de rotinas.
   */
  onUpdateRoutine?: (routineId: string, updates: Partial<Routine>) => void;
  /** Exclui a rotina de um bloco (e as ocorrências dela). */
  onRemoveRoutine?: (routineId: string) => void;
  /** Cria subtarefa do dia a partir do bloco (mesma nota filha da lista). */
  onCreateSubtask?: (dateStr: string, parentId: string, text: string) => void;
  /**
   * Cria uma rotina a partir de um espaço vazio do Time blocking (slot com dia
   * da semana e horário já escolhidos). Sem esta prop o diálogo do slot só
   * cria tarefa do dia.
   */
  onAddRoutine?: (text: string, initial: Partial<Routine>) => void;
}

interface PagesViewBasePropsParams {
  pages: Page[];
  selectedPage: Page | null;
  onAddPage: () => unknown;
  onDeletePage: (id: string) => unknown;
  onSelectPage: (id: string | null) => void;
  onUpdatePage: (
    id: string,
    updates: Partial<Omit<Page, "id" | "createdAt">>,
  ) => unknown;
  onSendPageToBacklog: (page: Page) => unknown;
  searchQuery: string;
}

interface MobilePagesStateParams {
  onMobilePageSheetOpen: () => void;
}

interface ProjectsViewBasePropsParams {
  projects: Project[];
  selectedProject: Project | null;
  checkboxStyle: CheckboxStyle;
  onSelectProject: (id: string | null) => void;
  onAddProject: (initial?: Partial<Project>) => Promise<Project | null>;
  onDeleteProject: (id: string) => Promise<void>;
  onUpdateProject: (
    id: string,
    updates: Partial<
      Pick<Project, "name" | "description" | "area" | "color" | "archived">
    >,
  ) => Promise<void>;
  onAddProjectTask: (
    projectId: string,
    text?: string,
    section?: string,
  ) => Promise<string>;
  onUpdateProjectTask: (id: string, updates: Partial<BacklogItem>) => void;
  onRemoveProjectTask: (id: string) => void;
  onReorderProject: (fromId: string, toId: string) => void;
  onReorderProjectTask: (fromId: string, toId: string) => void;
  onScheduleProjectTask: (taskId: string) => void;
  onAddProjectRoutine: (projectId: string) => void;
  onUpdateProjectRoutine: (id: string, updates: Partial<Routine>) => void;
  onRemoveProjectRoutine: (id: string) => void;
  searchQuery: string;
}

export function createSharedNavProps({
  activeTab,
  onTabChange,
  currentTime,
  searchQuery,
  onSearchChange,
  onOpenRoutines,
  onOpenMetas,
}: SharedNavPropsParams) {
  return {
    activeTab,
    onTabChange,
    currentTime,
    searchQuery,
    onSearchChange,
    onOpenRoutines,
    onOpenMetas,
  };
}

export function createCalendarViewBaseProps(params: CalendarViewBasePropsParams) {
  return {
    selectedDate: params.selectedDate,
    onSelectDate: params.onSelectDate,
    notes: params.notes,
    backlog: params.backlog,
    onUpdateNote: params.onUpdateNote,
    onAddNote: params.onAddNote,
    onRemoveNote: params.onRemoveNote,
    onMoveNoteToBacklog: params.onMoveNoteToBacklog,
    focusedNoteId: params.focusedNoteId,
    setFocusedNoteId: params.setFocusedNoteId,
    onUpdateBacklog: params.onUpdateBacklog,
    onMoveBacklogToNotes: params.onMoveBacklogToNotes,
    onAddBacklogItem: params.onAddBacklogItem,
    onRemoveBacklogItem: params.onRemoveBacklogItem,
    checkboxStyle: params.checkboxStyle,
    focusedBacklogId: params.focusedBacklogId,
    setFocusedBacklogId: params.setFocusedBacklogId,
    dateHasNotes: params.dateHasNotes,
    getDatePreviewItems: params.getDatePreviewItems,
    lunarData: params.lunarData,
    searchQuery: params.searchQuery,
    onOpenMetas: params.onOpenMetas,
    activeTag: params.activeTag ?? null,
    weekTagFilterTexts: params.weekTagFilterTexts,
  };
}

export function createDesktopCalendarViewProps(
  base: ReturnType<typeof createCalendarViewBaseProps>,
  week: CalendarWeekPropsParams,
) {
  return {
    ...base,
    ...week,
    includeRoutinePreviews: true,
  };
}

export function createPagesViewBaseProps(params: PagesViewBasePropsParams) {
  return {
    pages: params.pages,
    selectedPage: params.selectedPage,
    onAddPage: params.onAddPage,
    onDeletePage: params.onDeletePage,
    onSelectPage: params.onSelectPage,
    onUpdatePage: params.onUpdatePage,
    onSendPageToBacklog: params.onSendPageToBacklog,
    searchQuery: params.searchQuery,
  };
}

export function createProjectsViewBaseProps(params: ProjectsViewBasePropsParams) {
  return {
    projects: params.projects,
    selectedProject: params.selectedProject,
    checkboxStyle: params.checkboxStyle,
    onSelectProject: params.onSelectProject,
    onAddProject: params.onAddProject,
    onDeleteProject: params.onDeleteProject,
    onUpdateProject: params.onUpdateProject,
    onAddTask: params.onAddProjectTask,
    onUpdateTask: params.onUpdateProjectTask,
    onRemoveTask: params.onRemoveProjectTask,
    onReorderProject: params.onReorderProject,
    onReorderTask: params.onReorderProjectTask,
    onScheduleTask: params.onScheduleProjectTask,
    onAddRoutine: params.onAddProjectRoutine,
    onUpdateRoutine: params.onUpdateProjectRoutine,
    onRemoveRoutine: params.onRemoveProjectRoutine,
    searchQuery: params.searchQuery,
  };
}

export function createMobilePagesViewProps(
  pagesViewBaseProps: ReturnType<typeof createPagesViewBaseProps>,
  mobilePagesState: MobilePagesStateParams,
) {
  return {
    ...pagesViewBaseProps,
    isMobile: true,
    onMobilePageSheetOpen: mobilePagesState.onMobilePageSheetOpen,
  };
}
