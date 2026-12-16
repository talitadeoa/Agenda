import { useState, useCallback, useMemo, useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router";

import { useUiSettings } from "@features/settings/hooks/useUiSettings";
import {
  useCelebration,
  useNoteIndicators,
  useLunarNotes,
  useRoutineTimeBlocks,
  useWeekNotes,
  useTheme,
  useTags,
} from "@features/index";
import {
  filterBacklogByTag,
  filterNotesByDateByTag,
  filterNotesByTag,
} from "@features/tags";
import { sortNotesByDateImportantFirst } from "@features/notes";
import { buildProjectTaskReorder, detachProjectTasks } from "@features/projects";
import { useAutoHideBarPreference, useResizablePanel } from "@shared/hooks";
import {
  buildUpcomingWindow,
  formatDateForURL,
  getWeekDateRange,
  isSameCalendarDay,
  parseDateFromURL,
} from "@shared/utils/dateUtils";
import type { BacklogItem, NoteBlock, Page, Routine } from "@shared/types";
import { useFeatureRuntime } from "@features/providers/FeatureRuntime";

import {
  buildBacklogToNoteMove,
  buildBacklogToProjectMove,
  buildNoteToBacklogMove,
  buildPageToBacklogDrafts,
} from "./application/use-cases/taskTransferUseCases";
import { areAllRoutineTasksCompleted } from "./application/use-cases/routineNotesUseCases";
import {
  applyRoutineScheduleChange,
  resolveRoutineScheduleTarget,
  weekdayOfDate,
} from "@features/routines/domain/routineSchedule";
import { buildAgendaPanels } from "./agendaPanels";
import {
  renderAgendaBacklogPanel,
  renderAgendaCalendarPanel,
  renderAgendaNotesPanel,
} from "./agendaPanelRenderers";
import {
  useAgendaClock,
  useAgendaDocumentTitle,
  useAgendaKeyboardShortcuts,
  useAgendaLunarPrefetch,
  useAgendaMobileUiSync,
} from "./useAgendaEffects";
import { useTaskInteractions } from "./useTaskInteractions";
import { useAgendaRouting } from "./useAgendaRouting";
import { createAgendaDerivedCollections } from "./agendaDerivedCollections";
import { useAgendaDataSources } from "./useAgendaDataSources";
import { buildBacklogSwipeResetKey } from "./layout";
import {
  createAgendaLayoutState,
  createAgendaModalProps,
} from "./useAgendaViewAssembly";
import {
  createCalendarViewBaseProps,
  createDesktopCalendarViewProps,
  createMobilePagesViewProps,
  createPagesViewBaseProps,
  createProjectsViewBaseProps,
  createSharedNavProps,
} from "./viewProps";
import {
  createDesktopWorkspaceProps,
  createMobileWorkspaceProps,
} from "./workspaceProps";
import { resolveMobilePrimaryView } from "~/layouts/mobile/mobileSurfaceProps";
import { createAgendaControllerOutput } from "./agendaControllerOutput";

interface UseAgendaControllerParams {
  activeTab: "calendar" | "pages" | "projects";
  routePageId?: string | null;
  routeProjectId?: string | null;
}

export function useAgendaController({
  activeTab,
  routePageId = null,
  routeProjectId = null,
}: UseAgendaControllerParams) {
  const {
    selectedDate,
    selectedDateStr,
    navigateToDate,
    navigateDays,
    goToToday,
    routines,
    addRoutine,
    removeRoutine,
    updateRoutine,
    reorderRoutines,
    metas,
    addMeta,
    removeMeta,
    updateMeta,
    toggleMetaActive,
    reorderMetas,
    checkboxStyle,
    backlog,
    focusedBacklogId,
    setFocusedBacklogId,
    filterBacklog,
    updateBacklog,
    addBacklogItem,
    removeBacklogItem,
    lunarData,
    ensureLunarDates,
    pages,
    selectedPage,
    selectedPageId,
    addPage,
    updatePage,
    deletePage,
    selectPage,
    projects,
    selectedProject,
    selectedProjectId,
    addProject,
    updateProject,
    deleteProject,
    reorderProjects,
    selectProject,
    user,
    isAuthenticated,
    displayName,
    barOrientation,
    primaryView,
    setPrimaryView,
    mobile,
    notes,
    setNotes,
    focusedNoteId,
    setFocusedNoteId,
    filterNotes,
    reorderNotes,
    getProgress,
    updateNote,
    addNote,
    removeNote,
    indentNote,
    outdentNote,
    expandedNoteIds,
    toggleExpanded,
    addChildNote,
    syncRoutineNotes,
    isNotesLoaded,
  } = useAgendaDataSources();

  const { activeTag, markPendingTag } = useTags();
  const { showMoonPhase } = useTheme();
  const { calendarRange, setCalendarRange } = useUiSettings();
  const { notifyFeedback } = useFeatureRuntime();

  const [currentTime, setCurrentTime] = useState(new Date());
  const [searchQuery, setSearchQuery] = useState("");
  const [calendarMode, setCalendarMode] = useState<"classic" | "lunar">("classic");
  const location = useLocation();
  const navigate = useNavigate();
  const initialRouteState = location.state as
    | { openMetas?: boolean; openRoutines?: boolean }
    | null;
  const [showRoutinesModal, setShowRoutinesModal] = useState(
    () => Boolean(initialRouteState?.openRoutines),
  );
  const [showMetasModal, setShowMetasModal] = useState(
    () => Boolean(initialRouteState?.openMetas),
  );

  useEffect(() => {
    const state = location.state as
      | { openMetas?: boolean; openRoutines?: boolean }
      | null;
    if (state?.openMetas || state?.openRoutines) {
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [location, navigate]);

  useEffect(() => {
    if (!showMoonPhase) setCalendarMode("classic");
  }, [showMoonPhase]);

  const addNoteWithActiveTag = useCallback(
    async (
      afterId?: string,
      isCheckbox?: boolean,
      initial?: {
        text?: string;
        completed?: boolean;
        completedAt?: string;
        parentId?: string;
        startTime?: string;
        endTime?: string;
        projectId?: string;
        sourceId?: string;
      },
    ) => {
      const newId = await addNote(afterId, isCheckbox, initial);
      if (newId && activeTag) markPendingTag(newId, activeTag);
      return newId;
    },
    [addNote, activeTag, markPendingTag],
  );

  const addBacklogItemWithActiveTag = useCallback(
    (afterId?: string, initial?: Partial<BacklogItem>) => {
      const newId = addBacklogItem(afterId, initial);
      if (newId && activeTag) markPendingTag(newId, activeTag);
      return newId;
    },
    [addBacklogItem, activeTag, markPendingTag],
  );

  const addChildNoteWithActiveTag = useCallback(
    async (parentId: string) => {
      const newId = await addChildNote(parentId);
      if (newId && activeTag) markPendingTag(newId, activeTag);
      return newId;
    },
    [addChildNote, activeTag, markPendingTag],
  );

  const {
    notesByDate: lunarNotesByDateRaw,
    loading: lunarNotesLoading,
    updateNoteCompletion: toggleLunarNoteCompletion,
  } = useLunarNotes({
    selectedDate,
    enabled: calendarMode === "lunar",
    currentDayNotes: notes,
    currentDateStr: selectedDateStr,
    currentDayNotesLoaded: isNotesLoaded,
  });

  const lunarNotesByDate = useMemo(
    () =>
      sortNotesByDateImportantFirst(
        filterNotesByDateByTag(lunarNotesByDateRaw, activeTag),
      ),
    [lunarNotesByDateRaw, activeTag],
  );

  const { celebrationTrigger, celebrationLabel, trackCompletion } = useCelebration();

  const { dateHasNotes, getCalendarDayPreview } = useNoteIndicators({
    selectedDate,
    selectedDateStr,
    notes,
    searchQuery,
    activeTag,
    includeRoutines: !mobile.isMobile,
    notesLoaded: isNotesLoaded,
  });

  const todayStr = formatDateForURL(new Date());
  const weekUpcoming = useMemo(
    () => buildUpcomingWindow(parseDateFromURL(todayStr)),
    [todayStr],
  );

  const weekDates = useMemo(
    () => getWeekDateRange(selectedDate, 0).dates,
    [selectedDate],
  );

  const [weekFocusedNoteId, setWeekFocusedNoteId] = useState<string | null>(null);

  /**
   * Datas carregadas da semana no mobile: a janela "próximos" (lista de dias)
   * mais a semana da data selecionada — a grade de horários navega entre
   * semanas, inclusive para trás, e precisa das notas daquele intervalo.
   */
  const mobileWeekFetchDates = useMemo(() => {
    const dates = new Set<string>([...weekUpcoming.allDates, ...weekDates]);
    return [...dates].sort();
  }, [weekUpcoming, weekDates]);

  const {
    notesByDate: weekNotesByDateRaw,
    loading: weekNotesLoading,
    addNoteOnDate: addWeekNoteOnDate,
    updateNoteOnDate: updateWeekNoteOnDate,
    updateNoteScheduleOnDate: updateWeekNoteScheduleOnDate,
    removeNoteOnDate: removeWeekNoteOnDate,
  } = useWeekNotes({
    dates: mobile.isMobile ? mobileWeekFetchDates : weekDates,
    enabled: mobile.isMobile || calendarRange === "week",
    currentDayNotes: notes,
    currentDateStr: selectedDateStr,
    currentDayNotesLoaded: isNotesLoaded,
    focusedNoteId: weekFocusedNoteId,
    includeRoutines: true,
  });

  /**
   * Time blocking do mobile: a grade da semana recebe as ocorrências de rotina
   * já materializadas com o horário atual da rotina e as prévias dos dias que
   * ainda não têm nota (só nascem no dia corrente). No desktop a grade recebe
   * esse mesmo mapa do `CalendarView`.
   */
  const mobileWeekRoutineNotes = useRoutineTimeBlocks(
    weekDates,
    weekNotesByDateRaw,
    { activeTag },
  );

  const mobileWeekRoutineNotesByDate = useMemo(
    () =>
      sortNotesByDateImportantFirst(
        filterNotesByDateByTag(mobileWeekRoutineNotes, activeTag),
      ),
    [mobileWeekRoutineNotes, activeTag],
  );

  const weekNotesByDate = useMemo(
    () =>
      sortNotesByDateImportantFirst(
        filterNotesByDateByTag(weekNotesByDateRaw, activeTag),
      ),
    [weekNotesByDateRaw, activeTag],
  );

  const weekTagFilterTexts = useMemo(
    () => Object.values(weekNotesByDateRaw).flat().map((note) => note.text),
    [weekNotesByDateRaw],
  );

  const {
    handleDayShortcut,
    handleTabChange,
    openNotesTab,
    handleAddPage,
    handleDeletePage,
    handleSelectPage,
    handleAddProject,
    handleSelectProject,
  } = useAgendaRouting({
    activeTab,
    routePageId,
    routeProjectId,
    selectedDateStr,
    selectedPageId,
    selectedProjectId,
    navigateDays,
    setPrimaryView,
    addPage,
    deletePage,
    selectPage,
    addProject,
    deleteProject,
    selectProject,
  });

  useAgendaClock(setCurrentTime);
  useAgendaDocumentTitle(selectedDateStr, isAuthenticated, displayName);
  useAgendaKeyboardShortcuts(addNoteWithActiveTag, handleDayShortcut);
  useAgendaLunarPrefetch(calendarMode, selectedDate, ensureLunarDates);
  useAgendaMobileUiSync(activeTab, primaryView, mobile);

  const {
    handleRemoveRoutine,
    handleUpdateRoutine,
    moveBacklogToNotes,
    scheduleProjectTaskForToday,
    moveNoteToBacklog,
    handleUpdateNote,
    handleUpdateBacklog,
  } = useTaskInteractions({
    user,
    notes,
    backlog,
    selectedDateStr,
    setNotes,
    removeRoutine,
    updateRoutine,
    addNote,
    removeNote,
    updateNote,
    addBacklogItem,
    removeBacklogItem,
    updateBacklog,
    trackCompletion,
    syncRoutineNotes,
  });

  const handleToggleLunarNoteCompletion = useCallback(
    (noteId: string, dateStr: string, completed: boolean) => {
      if (dateStr === selectedDateStr) {
        handleUpdateNote(noteId, { completed });
        return;
      }
      void toggleLunarNoteCompletion(noteId, dateStr, completed);
    },
    [selectedDateStr, handleUpdateNote, toggleLunarNoteCompletion],
  );

  const handleWeekAddNote = useCallback(
    async (
      dateStr: string,
      afterId?: string,
      isCheckbox = true,
      initial?: {
        parentId?: string;
        text?: string;
        startTime?: string;
        endTime?: string;
      },
    ) => {
      const newId =
        dateStr === selectedDateStr
          ? await addNote(afterId, isCheckbox, initial)
          : await addWeekNoteOnDate(dateStr, afterId, isCheckbox, initial);
      if (newId) {
        setWeekFocusedNoteId(newId);
        if (activeTag) markPendingTag(newId, activeTag);
      }
      return newId;
    },
    [selectedDateStr, addNote, addWeekNoteOnDate, activeTag, markPendingTag],
  );

  const handleWeekUpdateNote = useCallback(
    (dateStr: string, noteId: string, updates: Partial<NoteBlock>) => {
      if (dateStr === selectedDateStr) {
        handleUpdateNote(noteId, updates);
        return;
      }
      void updateWeekNoteOnDate(dateStr, noteId, updates);
    },
    [selectedDateStr, handleUpdateNote, updateWeekNoteOnDate],
  );

  /**
   * Move/redimensiona um bloco do Time blocking. A nota pode trocar de dia:
   * um único caminho (`updateNoteScheduleOnDate`) atualiza o cache semanal e
   * persiste (remote/local); o dia aberto é espelhado no estado ao vivo que
   * alimenta as duas visualizações.
   */
  const handleWeekMoveNoteSchedule = useCallback(
    (
      fromDate: string,
      noteId: string,
      target: { date: string; startTime: string; endTime: string },
    ) => {
      const entersOpenDay =
        fromDate !== selectedDateStr && target.date === selectedDateStr;
      const leavesOpenDay =
        fromDate === selectedDateStr && target.date !== selectedDateStr;

      if (fromDate === selectedDateStr && target.date === selectedDateStr) {
        handleUpdateNote(noteId, {
          startTime: target.startTime,
          endTime: target.endTime,
        });
        return;
      }

      if (leavesOpenDay) {
        setNotes((prev) => prev.filter((note) => note.id !== noteId));
        setWeekFocusedNoteId((current) => (current === noteId ? null : current));
      }

      if (entersOpenDay) {
        const moved = (weekNotesByDateRaw[fromDate] ?? []).find(
          (note) => note.id === noteId,
        );
        if (moved) {
          setNotes((prev) => [
            ...prev.filter((note) => note.id !== noteId),
            {
              ...moved,
              startTime: target.startTime,
              endTime: target.endTime,
            },
          ]);
        }
      }

      void updateWeekNoteScheduleOnDate(fromDate, noteId, target);
    },
    [
      selectedDateStr,
      handleUpdateNote,
      setNotes,
      weekNotesByDateRaw,
      updateWeekNoteScheduleOnDate,
    ],
  );

  const handleWeekRemoveNote = useCallback(
    (dateStr: string, noteId: string) => {
      setWeekFocusedNoteId((current) => (current === noteId ? null : current));
      if (dateStr === selectedDateStr) {
        void removeNote(noteId);
        return;
      }
      void removeWeekNoteOnDate(dateStr, noteId);
    },
    [selectedDateStr, removeNote, removeWeekNoteOnDate],
  );

  /**
   * Time blocking: horário de uma rotina (bloco de prévia ou da régua "Sem
   * horário"). Fica salvo na rotina — por isso o horário definido na grade tem
   * permanência nas próximas ocorrências, igual ao definido no menu de rotinas.
   *
   * Rotina com horários por dia da semana: o ajuste vale só para o dia do bloco
   * (`schedule.date`); o padrão e os outros dias ficam intactos.
   */
  const handleScheduleRoutine = useCallback(
    (
      routineId: string,
      schedule: { startTime?: string; endTime?: string; date?: string },
    ) => {
      const routine = routines.find((item) => item.id === routineId);
      if (!routine) return;

      const weekday = schedule.date ? weekdayOfDate(schedule.date) : undefined;
      const target = resolveRoutineScheduleTarget(routine, weekday);

      void handleUpdateRoutine(
        routineId,
        applyRoutineScheduleChange(routine, target, {
          startTime: schedule.startTime,
          endTime: schedule.endTime,
        }),
      );
    },
    [routines, handleUpdateRoutine],
  );

  /** Título editado pelo bloco da rotina no Time blocking. */
  const handleUpdateRoutineText = useCallback(
    (routineId: string, text: string) => {
      const routine = routines.find((item) => item.id === routineId);
      if (!routine || routine.text === text) return;
      void handleUpdateRoutine(routineId, { text });
    },
    [routines, handleUpdateRoutine],
  );

  /**
   * Rotina editada pelo menu completo do bloco no Time blocking: o diálogo
   * manda o mesmo patch que o menu de rotinas (recorrência, horários,
   * subtarefas), então os dois caminhos ficam consistentes.
   */
  const handleSaveRoutineFromBlock = useCallback(
    (routineId: string, updates: Partial<Routine>) => {
      void handleUpdateRoutine(routineId, updates);
    },
    [handleUpdateRoutine],
  );


  /**
   * Rotina criada por um espaço vazio do Time blocking: semanal, repetindo nos
   * dias escolhidos no diálogo, no horário do slot. A recorrência fina (dias,
   * intervalo, subtarefas) continua editável no menu de rotinas.
   */
  const handleAddRoutineFromSlot = useCallback(
    (text: string, initial: Partial<Routine>) => {
      void addRoutine(text, initial.type ?? "weekly", initial);
    },
    [addRoutine],
  );

  /** Subtarefa criada pelo bloco: nota filha do dia, como na lista do dia. */
  const handleCreateBlockSubtask = useCallback(
    (dateStr: string, parentId: string, text: string) => {
      void handleWeekAddNote(dateStr, undefined, true, { parentId, text });
    },
    [handleWeekAddNote],
  );

  const handleWeekMoveToBacklog = useCallback(
    (dateStr: string, noteId: string) => {
      const movePlan = buildNoteToBacklogMove(weekNotesByDateRaw[dateStr] ?? [], noteId, {
        date: dateStr,
      });
      if (!movePlan) return;
      if (movePlan.shouldCreateBacklogItem && movePlan.draft) {
        addBacklogItem(undefined, {
          text: movePlan.draft.text,
          completed: movePlan.draft.completed,
          completedAt: movePlan.draft.completedAt,
          subtasks: movePlan.draft.subtasks,
        });
      }
      handleWeekRemoveNote(dateStr, noteId);
    },
    [weekNotesByDateRaw, addBacklogItem, handleWeekRemoveNote],
  );

  const handleWeekMoveBacklogToDate = useCallback(
    async (dateStr: string, backlogId: string) => {
      const movePlan = buildBacklogToNoteMove(backlog, backlogId);
      if (!movePlan) return;

      const createdNoteId =
        dateStr === selectedDateStr
          ? await addNote(undefined, true, {
              text: movePlan.text,
              completed: movePlan.completed,
              completedAt: movePlan.completedAt,
            })
          : await addWeekNoteOnDate(dateStr, undefined, true, {
              text: movePlan.text,
              completed: movePlan.completed,
              completedAt: movePlan.completedAt,
            });

      if (!createdNoteId) {
        notifyFeedback({
          level: "error",
          message: "Não foi possível mover a pendência para o dia.",
        });
        return;
      }

      for (const subtask of movePlan.subtasks) {
        const initial = {
          text: subtask.text,
          completed: subtask.completed,
          completedAt: subtask.completedAt,
          parentId: createdNoteId,
        };
        if (dateStr === selectedDateStr) {
          await addNote(undefined, true, initial);
        } else {
          await addWeekNoteOnDate(dateStr, undefined, true, initial);
        }
      }

      await removeBacklogItem(backlogId);
    },
    [
      backlog,
      selectedDateStr,
      addNote,
      addWeekNoteOnDate,
      removeBacklogItem,
      notifyFeedback,
    ],
  );

  const filterNotesForView = useCallback(
    (query: string) => filterNotesByTag(filterNotes(query), activeTag),
    [filterNotes, activeTag],
  );

  const filterBacklogForView = useCallback(
    (query: string) => filterBacklogByTag(filterBacklog(query), activeTag),
    [filterBacklog, activeTag],
  );

  const { filteredNotes, filteredBacklog, completedCount, totalCheckboxes } = useMemo(
    () =>
      createAgendaDerivedCollections({
        searchQuery,
        filterNotes: filterNotesForView,
        filterBacklog: filterBacklogForView,
        getProgress,
      }),
    [searchQuery, filterNotesForView, filterBacklogForView, getProgress],
  );

  /**
   * Tarefas que têm projeto ficam no projeto, não na lista de Pendências: o
   * mesmo item em dois lugares quebra a leitura do dia. Para o dia, só as
   * pendências soltas; o projeto continua dono das suas tarefas.
   */
  const looseBacklog = useMemo(
    () => filteredBacklog.filter((item) => !item.projectId),
    [filteredBacklog],
  );

  const isToday = isSameCalendarDay(selectedDate, new Date());
  const [routineSectionOpen, setRoutineSectionOpen] = useState(isToday);
  const allRoutineTasksCompleted = areAllRoutineTasksCompleted(filteredNotes);
  const prevAllRoutineTasksCompletedRef = useRef(false);

  useEffect(() => {
    setRoutineSectionOpen(isToday);
    prevAllRoutineTasksCompletedRef.current = false;
  }, [selectedDateStr, isToday]);

  useEffect(() => {
    const wasCompleted = prevAllRoutineTasksCompletedRef.current;
    prevAllRoutineTasksCompletedRef.current = allRoutineTasksCompleted;
    if (!wasCompleted && allRoutineTasksCompleted) {
      setRoutineSectionOpen(false);
    }
  }, [allRoutineTasksCompleted, selectedDateStr]);

  const mobileWeekNotesByDate = useMemo(() => {
    const result: Record<string, NoteBlock[]> = {};
    for (const [dateStr, dayNotes] of Object.entries(weekNotesByDate)) {
      result[dateStr] = dayNotes.filter((note) => {
        if (note.parentId) return false;
        if (!routineSectionOpen && note.routineId) return false;
        return true;
      });
    }
    return result;
  }, [weekNotesByDate, routineSectionOpen]);

  const { autoHideBar } = useAutoHideBarPreference();

  const {
    isPagesMode,
    isProjectsMode,
    isVerticalLayout,
    showMobileAgendaShell,
    showResizeDividers,
    layoutClasses,
  } = createAgendaLayoutState({
    activeTab,
    primaryView,
    barOrientation,
    isMobile: mobile.isMobile,
  });

  const leftPanel = useResizablePanel({
    key: "sidebar-left",
    defaultWidth: calendarMode === "lunar" ? 352 : 328,
    minWidth: 220,
    maxWidth: 500,
    side: "left",
  });

  const rightPanel = useResizablePanel({
    key: "sidebar-right",
    defaultWidth: 320,
    minWidth: 200,
    maxWidth: 480,
    side: "right",
  });

  /**
   * A setinha das Pendências: com um projeto aberto na aba Projetos, a
   * pendência solta vai para esse projeto (continua no backlog); nos demais
   * contextos segue o fluxo antigo de mover para as anotações do dia.
   */
  const handleBacklogArrowAction = useCallback(
    (id: string) => {
      if (activeTab === "projects" && selectedProjectId) {
        const plan = buildBacklogToProjectMove(backlog, id, selectedProjectId);
        if (plan) {
          handleUpdateBacklog(id, {
            projectId: plan.projectId,
            order: plan.order,
          });
          return;
        }
      }
      void moveBacklogToNotes(id);
    },
    [activeTab, selectedProjectId, backlog, handleUpdateBacklog, moveBacklogToNotes],
  );

  const backlogArrowTitle =
    activeTab === "projects" && selectedProject
      ? `Mover para o projeto ${selectedProject.name}`
      : undefined;

  const addBacklogItemAndFocus = useCallback(
    async (afterId?: string) => {
      const newId = await Promise.resolve(addBacklogItemWithActiveTag(afterId));
      if (newId) setFocusedBacklogId(newId);
      return newId || null;
    },
    [addBacklogItemWithActiveTag, setFocusedBacklogId],
  );

  const openRoutinesModal = useCallback(() => setShowRoutinesModal(true), []);
  const openMetasModal = useCallback(() => setShowMetasModal(true), []);

  const sendPageToBacklog = useCallback(
    (page: Page) => {
      const drafts = buildPageToBacklogDrafts(page.content);
      if (drafts.length === 0) {
        notifyFeedback({
          level: "info",
          message: "Esta página não tem linhas para enviar às Pendências.",
        });
        return;
      }

      let afterId: string | undefined;
      for (const draft of drafts) {
        afterId = addBacklogItem(afterId, draft);
      }
      void updatePage(page.id, { content: "" });

      notifyFeedback({
        level: "success",
        message:
          drafts.length === 1
            ? "1 linha enviada para as Pendências."
            : `${drafts.length} linhas enviadas para as Pendências.`,
      });
    },
    [addBacklogItem, updatePage, notifyFeedback],
  );

  const sharedNavProps = createSharedNavProps({
    activeTab,
    onTabChange: handleTabChange,
    currentTime,
    searchQuery,
    onSearchChange: setSearchQuery,
    onOpenRoutines: openRoutinesModal,
    onOpenMetas: openMetasModal,
  });

  const calendarViewBaseProps = createCalendarViewBaseProps({
    selectedDate,
    onSelectDate: navigateToDate,
    notes: filteredNotes,
    backlog: looseBacklog,
    onUpdateNote: handleUpdateNote,
    onAddNote: addNoteWithActiveTag,
    onRemoveNote: removeNote,
    onMoveNoteToBacklog: moveNoteToBacklog,
    focusedNoteId,
    setFocusedNoteId,
    onUpdateBacklog: handleUpdateBacklog,
    onMoveBacklogToNotes: handleBacklogArrowAction,
    onAddBacklogItem: addBacklogItemWithActiveTag,
    onRemoveBacklogItem: removeBacklogItem,
    checkboxStyle,
    focusedBacklogId,
    setFocusedBacklogId,
    dateHasNotes,
    getDatePreviewItems: getCalendarDayPreview,
    lunarData,
    searchQuery,
    onOpenMetas: openMetasModal,
    activeTag,
    weekTagFilterTexts,
  });

  const pagesViewBaseProps = createPagesViewBaseProps({
    pages,
    selectedPage,
    onAddPage: handleAddPage,
    onDeletePage: handleDeletePage,
    onSelectPage: handleSelectPage,
    onUpdatePage: updatePage,
    onSendPageToBacklog: sendPageToBacklog,
    searchQuery,
  });

  const mobilePagesViewProps = createMobilePagesViewProps(pagesViewBaseProps, {
    onMobilePageSheetOpen: mobile.openMobilePageSheet,
  });

  const addProjectTask = useCallback(
    async (projectId: string, text = "", section?: string) => {
      // Tarefa nova vai para o fim da ordem manual do projeto.
      const nextOrder =
        backlog.reduce(
          (max, item) =>
            item.projectId === projectId
              ? Math.max(max, item.order ?? 0)
              : max,
          -1,
        ) + 1;
      const newId = await Promise.resolve(
        addBacklogItemWithActiveTag(undefined, {
          projectId,
          text,
          section,
          order: nextOrder,
        }),
      );
      return newId || "";
    },
    [addBacklogItemWithActiveTag, backlog],
  );

  /**
   * Ordena as tarefas do projeto movendo `fromId` para a posição de `toId`.
   * Atualiza só o `order` das tarefas que mudaram de posição.
   */
  const reorderProjectTask = useCallback(
    (fromId: string, toId: string) => {
      const fromTask = backlog.find((item) => item.id === fromId);
      const toTask = backlog.find((item) => item.id === toId);
      if (!fromTask?.projectId || fromTask.projectId !== toTask?.projectId) return;

      const projectTasks = backlog.filter(
        (item) => item.projectId === fromTask.projectId,
      );
      const reordered = buildProjectTaskReorder(projectTasks, fromId, toId);
      for (const { id, order } of reordered) {
        const current = projectTasks.find((item) => item.id === id);
        if (current && (current.order ?? 0) !== order) {
          void handleUpdateBacklog(id, { order });
        }
      }
    },
    [backlog, handleUpdateBacklog],
  );

  /**
   * Excluir o projeto desvincula as tarefas antes: sem isso elas sobrevivem no
   * backlog apontando para um projeto inexistente — e somem da UI, porque a
   * lista de Pendências esconde itens com `projectId`.
   */
  const removeProjectAndDetachTasks = useCallback(
    async (projectId: string) => {
      const linked = detachProjectTasks(backlog, projectId);
      for (const task of linked) {
        await handleUpdateBacklog(task.id, {
          projectId: undefined,
          section: undefined,
        });
      }
      await deleteProject(projectId);
    },
    [backlog, handleUpdateBacklog, deleteProject],
  );

  const projectsViewBaseProps = createProjectsViewBaseProps({
    projects,
    selectedProject,
    checkboxStyle,
    onSelectProject: handleSelectProject,
    onAddProject: handleAddProject,
    onDeleteProject: removeProjectAndDetachTasks,
    onUpdateProject: updateProject,
    onAddProjectTask: addProjectTask,
    onUpdateProjectTask: handleUpdateBacklog,
    onRemoveProjectTask: removeBacklogItem,
    onReorderProject: (fromId: string, toId: string) => {
      void reorderProjects(fromId, toId);
    },
    onReorderProjectTask: reorderProjectTask,
    onScheduleProjectTask: (taskId: string) => {
      void scheduleProjectTaskForToday(taskId);
    },
    onAddProjectRoutine: (projectId: string) => {
      addRoutine("Nova rotina", "weekly", {
        days: [1, 2, 3, 4, 5],
        projectId,
      });
    },
    onUpdateProjectRoutine: (id: string, updates: Partial<Routine>) => {
      void handleUpdateRoutine(id, updates);
    },
    onRemoveProjectRoutine: (id: string) => {
      void handleUpdateRoutine(id, { projectId: undefined });
    },
    searchQuery,
  });

  const { calendarContent, notesContent, backlogList } = buildAgendaPanels({
    calendarProps: {
      calendarMode,
      onCalendarModeChange: setCalendarMode,
      selectedDate,
      onSelectDate: navigateToDate,
      dateHasNotes,
      lunarData,
    },
    notesProps: {
      calendarMode,
      showMobileAgendaShell,
      selectedDate,
      selectedDateStr,
      lunarNotesByDate,
      lunarData,
      lunarNotesLoading,
      onNavigateToDate: navigateToDate,
      onToggleLunarNoteCompletion: handleToggleLunarNoteCompletion,
      onOpenMetas: openMetasModal,
      checkboxStyle,
      filteredNotes,
      completedCount,
      totalCheckboxes,
      focusedNoteId,
      setFocusedNoteId,
      onUpdateNote: handleUpdateNote,
      onAddNote: addNoteWithActiveTag,
      onRemoveNote: (id: string) => {
        void removeNote(id);
      },
      onReorderNote: (fromId: string, toId: string) => {
        void reorderNotes(fromId, toId);
      },
      onIndentNote: (id: string) => {
        void indentNote(id);
      },
      onOutdentNote: (id: string) => {
        void outdentNote(id);
      },
      expandedNoteIds,
      onToggleExpanded: (id: string) => {
        toggleExpanded(id);
      },
      onAddChildNote: (id: string) => {
        void addChildNoteWithActiveTag(id);
      },
      onMoveNoteToBacklog: moveNoteToBacklog,
      routineSectionOpen,
      onRoutineSectionOpenChange: setRoutineSectionOpen,
    },
    backlogProps: {
      backlog: looseBacklog,
      checkboxStyle,
      focusedBacklogId,
      setFocusedBacklogId,
      onUpdateBacklog: handleUpdateBacklog,
      onMoveBacklogToNotes: handleBacklogArrowAction,
      moveToNotesTitle: backlogArrowTitle,
      onAddBacklogItem: addBacklogItemAndFocus,
      onRemoveBacklogItem: removeBacklogItem,
      enableSwipeDelete: mobile.isMobile,
      swipeResetKey: buildBacklogSwipeResetKey(
        activeTab,
        primaryView,
        mobile.mobileBacklogOpen,
      ),
    },
    renderCalendar: renderAgendaCalendarPanel,
    renderNotes: renderAgendaNotesPanel,
    renderBacklog: renderAgendaBacklogPanel,
  });

  const desktopWorkspaceProps = createDesktopWorkspaceProps({
    showHeader: !isVerticalLayout,
    autoHideHeader: autoHideBar,
    headerProps: sharedNavProps,
    isPagesMode,
    isProjectsMode,
    activeTab,
    primaryView,
    calendarMode,
    leftPanel,
    rightPanel,
    showResizeDividers,
    calendarContent,
    notesContent,
    calendarViewProps: createDesktopCalendarViewProps(calendarViewBaseProps, {
      calendarRange,
      onCalendarRangeChange: setCalendarRange,
      weekDates,
      weekNotesByDate,
      weekNotesLoading,
      weekFocusedNoteId,
      onWeekNoteFocused: () => setWeekFocusedNoteId(null),
      onAddWeekNote: handleWeekAddNote,
      onUpdateWeekNote: handleWeekUpdateNote,
      onRemoveWeekNote: handleWeekRemoveNote,
      onMoveWeekNoteToBacklog: handleWeekMoveToBacklog,
      onMoveWeekNoteSchedule: handleWeekMoveNoteSchedule,
      onScheduleRoutine: handleScheduleRoutine,
      onUpdateRoutineText: handleUpdateRoutineText,
      onUpdateRoutine: handleSaveRoutineFromBlock,
      onRemoveRoutine: handleRemoveRoutine,
      onCreateSubtask: handleCreateBlockSubtask,
      onAddRoutine: handleAddRoutineFromSlot,
    }),
    pagesViewProps: pagesViewBaseProps,
    projectsViewProps: projectsViewBaseProps,
    backlogList,
    backlogSidebarProps: {
      backlog: looseBacklog,
      onUpdateBacklog: handleUpdateBacklog,
      onMoveToNotes: handleBacklogArrowAction,
      onAddBacklogItem: async (afterId?: string) => {
        const newId = await addBacklogItemAndFocus(afterId);
        return newId || "";
      },
      onRemoveBacklogItem: removeBacklogItem,
      checkboxStyle,
      focusedBacklogId,
      onFocused: setFocusedBacklogId,
      width: rightPanel.width,
    },
  });

  const mobileWorkspaceProps = createMobileWorkspaceProps({
    selectedDate,
    navigateDays,
    navigateToDate,
    goToToday,
    calendarMode,
    setCalendarMode,
    dateHasNotes,
    lunarData,
    onOpenRoutines: openRoutinesModal,
    onOpenMetas: openMetasModal,
    filteredBacklog: looseBacklog,
    handleUpdateBacklog,
    moveBacklogToNotes: handleBacklogArrowAction,
    addBacklogItem: addBacklogItemWithActiveTag,
    removeBacklogItem,
    focusedBacklogId,
    setFocusedBacklogId,
    addNote: addNoteWithActiveTag,
    activeTab,
    // O mobile não navega entre notas e calendário: a tela do dia é a porta de
    // entrada e a semana/calendário são folhas. Herdar `primaryView` do desktop
    // prendia o celular na visão de calendário sem caminho de volta.
    primaryView: resolveMobilePrimaryView(primaryView),
    notesContent,
    backlogList,
    weekNotesByDate: mobileWeekNotesByDate,
    weekBlockNotesByDate: mobileWeekRoutineNotesByDate,
    weekNotesLoading,
    weekUpcoming,
    weekFocusedNoteId,
    onWeekNoteFocused: () => setWeekFocusedNoteId(null),
    onAddWeekNote: handleWeekAddNote,
    onUpdateWeekNote: handleWeekUpdateNote,
    onRemoveWeekNote: handleWeekRemoveNote,
    onMoveWeekNoteToBacklog: handleWeekMoveToBacklog,
    onMoveWeekBacklogItemToDate: handleWeekMoveBacklogToDate,
    onMoveWeekNoteSchedule: handleWeekMoveNoteSchedule,
    onScheduleRoutine: handleScheduleRoutine,
    onUpdateRoutineText: handleUpdateRoutineText,
    onUpdateRoutine: handleSaveRoutineFromBlock,
    onRemoveRoutine: handleRemoveRoutine,
    onCreateSubtask: handleCreateBlockSubtask,
    onAddRoutine: handleAddRoutineFromSlot,
    calendarViewBaseProps: calendarViewBaseProps,
    calendarWeekProps: {
      calendarRange,
      onCalendarRangeChange: setCalendarRange,
      weekDates,
      weekNotesByDate,
      weekNotesLoading,
      weekFocusedNoteId,
      onWeekNoteFocused: () => setWeekFocusedNoteId(null),
      onAddWeekNote: handleWeekAddNote,
      onUpdateWeekNote: handleWeekUpdateNote,
      onRemoveWeekNote: handleWeekRemoveNote,
      onMoveWeekNoteToBacklog: handleWeekMoveToBacklog,
      onMoveWeekNoteSchedule: handleWeekMoveNoteSchedule,
      onScheduleRoutine: handleScheduleRoutine,
      onUpdateRoutineText: handleUpdateRoutineText,
      onUpdateRoutine: handleSaveRoutineFromBlock,
      onRemoveRoutine: handleRemoveRoutine,
      onCreateSubtask: handleCreateBlockSubtask,
      onAddRoutine: handleAddRoutineFromSlot,
    },
    pagesViewProps: mobilePagesViewProps,
    projectsViewProps: projectsViewBaseProps,
    searchQuery,
    onSearchChange: setSearchQuery,
    onOpenNotesTab: openNotesTab,
    onAddPage: handleAddPage,
    onSelectPage: handleSelectPage,
    selectedPageTitle: selectedPage?.title ?? null,
  });

  const { routinesModalProps, metasModalProps } = createAgendaModalProps({
    isMobile: mobile.isMobile,
    routines,
    onAddRoutine: addRoutine,
    onRemoveRoutine: handleRemoveRoutine,
    onUpdateRoutine: handleUpdateRoutine,
    onReorderRoutine: reorderRoutines,
    onCloseRoutines: () => setShowRoutinesModal(false),
    metas,
    onAddMeta: addMeta,
    onRemoveMeta: removeMeta,
    onUpdateMeta: updateMeta,
    onToggleMetaActive: toggleMetaActive,
    onReorderMeta: reorderMetas,
    onCloseMetas: () => setShowMetasModal(false),
  });

  return createAgendaControllerOutput({
    layoutClasses,
    isVerticalLayout,
    autoHideBar,
    sharedNavProps,
    isMobile: mobile.isMobile,
    desktopWorkspaceProps,
    mobileWorkspaceProps,
    celebrationTrigger,
    celebrationLabel,
    showRoutinesModal,
    routinesModalProps,
    showMetasModal,
    metasModalProps,
  });
}
