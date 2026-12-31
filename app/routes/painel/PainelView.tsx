import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { useNavigate } from "react-router";
import type { BacklogItem, NoteBlock } from "@shared/types";
import { useResizablePanel } from "@shared/hooks";
import { Celebration, ResizeDivider } from "~/components";
import { MobileDrawer, PagesSheet } from "~/layouts";
import { useCelebration } from "@features/celebration";
import {
  formatDateForURL,
  generateId,
  parseDateFromURL,
  shiftDateString,
} from "@shared/utils/dateUtils";
import { useAuth } from "@core/auth";
import { useLunarData } from "@features/calendar";
import { useNotes, useWeekNotes } from "@features/notes";
import { useBacklog } from "@features/backlog";
import { updateSubtask } from "@features/backlog/domain/subtasks";
import { useRoutines } from "@features/routines";
import { useProjectTaskSchedules, useProjects } from "@features/projects";
import { usePages } from "@features/pages";
import { useDayMood } from "@features/dayMood";
import { useDayMoodStats } from "@features/stats";
import { useTheme } from "@features/settings";
import { useFeatureRuntime } from "@features/providers/FeatureRuntime";
import { useMobileUI } from "@features/mobile";
import {
  buildBacklogToNoteMove,
  buildNoteToBacklogMove,
  buildProjectTaskToNoteDraft,
  findScheduledNoteForTask,
} from "../agenda/application/use-cases/taskTransferUseCases";
import {
  buildCalendarPath,
  buildPagesPath,
  buildProjectsPath,
  PANEL_PATH,
  PANEL_V1_PATH,
} from "../agenda/navigation";
import { PanelActiveProjects } from "./PanelActiveProjects";
import { PanelDayTasks } from "./PanelDayTasks";
import { PanelGreeting } from "./PanelGreeting";
import { PanelMobileTopbar } from "./PanelMobileTopbar";
import { PanelMood } from "./PanelMood";
import { PanelPending } from "./PanelPending";
import { PanelPinnedPages } from "./PanelPinnedPages";
import { PanelRoutines } from "./PanelRoutines";
import { PanelWeekCalendar } from "./PanelWeekCalendar";
import { usePanelCardInteraction } from "./usePanelCardInteraction";
import {
  buildPanelActiveProjects,
  buildPanelDayTasks,
  buildPanelMood,
  buildPanelPending,
  buildPanelRoutines,
  buildPanelWeekDays,
  PANEL_CONTEXT_MAX_WIDTH,
  PANEL_CONTEXT_MIN_WIDTH,
  resolvePanelContextDefaultWidth,
  resolvePanelDocumentTitle,
  selectPanelPinnedPages,
  selectPanelRecentPages,
  shiftPanelWeek,
} from "./panelViewModel";

export type PanelVariant = "v1" | "v2";

interface PainelViewProps {
  today: Date;
  variant?: PanelVariant;
}

const MOOD_WINDOW_DAYS = 30;
const PENDING_OPEN_STORAGE_KEY = "Agenda_panel_pending_open";

function readPendingOpenPreference(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(PENDING_OPEN_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

type NewNoteInitial = {
  id?: string;
  text?: string;
  completed?: boolean;
  completedAt?: string;
  parentId?: string;
  startTime?: string;
  endTime?: string;
  projectId?: string;
  sourceId?: string;
};

function ignoreSearchChange(_query: string): void {
  // O painel não tem busca própria; o campo fica oculto no drawer mobile.
}

function addToIdSet(ids: Set<string>, id: string): Set<string> {
  if (ids.has(id)) return ids;
  const next = new Set(ids);
  next.add(id);
  return next;
}

function removeFromIdSet(ids: Set<string>, id: string): Set<string> {
  if (!ids.has(id)) return ids;
  const next = new Set(ids);
  next.delete(id);
  return next;
}

export function PainelView({ today, variant = "v1" }: PainelViewProps) {
  const navigate = useNavigate();
  const isV2 = variant === "v2";
  const panelPath = isV2 ? PANEL_PATH : PANEL_V1_PATH;
  usePanelCardInteraction();
  const { displayName, user } = useAuth();
  const isAuthenticated = Boolean(user);
  const { checkboxStyle } = useTheme();
  const { notifyFeedback } = useFeatureRuntime();
  const {
    celebrationTrigger,
    celebrationLabel,
    trackCompletion,
    claimCelebration,
  } = useCelebration();
  const {
    isMobile,
    isMobileMenuOpen,
    mobilePageSheetOpen,
    openMobilePageSheet,
    closeMobilePageSheet,
  } = useMobileUI();
  const { ensureDates } = useLunarData();
  const accountName =
    displayName?.trim() || user?.email?.split("@")[0]?.trim() || null;

  useEffect(() => {
    document.title = resolvePanelDocumentTitle(accountName);
  }, [accountName]);

  const {
    notes: todayNotes,
    isLoaded: todayNotesLoaded,
    addNote,
    updateNote,
    removeNote,
  } = useNotes();
  const {
    backlog,
    isLoaded: backlogLoaded,
    focusedBacklogId,
    setFocusedBacklogId,
    updateBacklog,
    addBacklogItem,
    removeBacklogItem,
  } = useBacklog();
  // `addBacklogItem` também é usado pelo fluxo de mover tarefa para Pendências.
  const { routines, isLoaded: routinesLoaded, shouldShowRoutine } =
    useRoutines();
  const { projects, isLoaded: projectsLoaded } = useProjects();
  const {
    pages,
    loading: pagesLoading,
    addPage,
  } = usePages();
  const [addingPage, setAddingPage] = useState(false);
  const [pagesSearchQuery, setPagesSearchQuery] = useState("");
  const { byDate: moodByDate, isLoaded: dayMoodLoaded } = useDayMood();

  const todayStr = formatDateForURL(today);
  const activeProjectIds = useMemo(
    () =>
      projects
        .filter((project) => !project.archived)
        .map((project) => project.id),
    [projects],
  );
  const {
    scheduleByTaskId: projectScheduleByTaskId,
    isLoaded: projectScheduleLoaded,
    scheduleTaskOnDate,
    clearTaskSchedule,
    syncTaskCompletion,
  } = useProjectTaskSchedules(activeProjectIds);
  const panelLayoutRef = useRef<HTMLDivElement>(null);
  const [panelLayoutMetrics, setPanelLayoutMetrics] = useState({
    width: 0,
    gap: 0,
  });
  useLayoutEffect(() => {
    const element = panelLayoutRef.current;
    if (!element) return;
    const read = () => {
      const gap = Number.parseFloat(
        getComputedStyle(element).getPropertyValue("--panel-column-gap"),
      );
      const next = {
        width: element.clientWidth,
        gap: Number.isFinite(gap) ? gap : 0,
      };
      setPanelLayoutMetrics((previous) =>
        previous.width === next.width && previous.gap === next.gap
          ? previous
          : next,
      );
    };
    read();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(read);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const contextPanel = useResizablePanel({
    key: "panel-context",
    defaultWidth: resolvePanelContextDefaultWidth({
      layoutWidth: panelLayoutMetrics.width,
      gap: panelLayoutMetrics.gap,
      isAuthenticated,
    }),
    minWidth: PANEL_CONTEXT_MIN_WIDTH,
    maxWidth: PANEL_CONTEXT_MAX_WIDTH,
    side: "right",
    followDefault: true,
  });
  const [selectedDateStr, setSelectedDateStr] = useState(todayStr);
  const [pendingOpen, setPendingOpen] = useState(readPendingOpenPreference);
  const [focusedNoteId, setFocusedNoteId] = useState<string | null>(null);
  const [draftNoteIds, setDraftNoteIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [draftBacklogIds, setDraftBacklogIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [focusedProjectTaskId, setFocusedProjectTaskId] = useState<
    string | null
  >(null);

  useEffect(() => {
    setSelectedDateStr(todayStr);
    setFocusedNoteId(null);
    setDraftNoteIds(new Set());
    setDraftBacklogIds(new Set());
  }, [todayStr]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        PENDING_OPEN_STORAGE_KEY,
        pendingOpen ? "true" : "false",
      );
    } catch {
      // ignore localStorage failures
    }
  }, [pendingOpen]);

  const weekDays = useMemo(
    () => buildPanelWeekDays(selectedDateStr, todayStr),
    [selectedDateStr, todayStr],
  );
  const weekDates = useMemo(
    () => weekDays.map((day) => day.date),
    [weekDays],
  );
  const weekDatesKey = weekDates.join(",");
  const selectedDate = useMemo(
    () => parseDateFromURL(selectedDateStr),
    [selectedDateStr],
  );

  // Rotinas lunares (inclusive as previstas nos outros dias da semana) usam o
  // dado lunar do dia; o CalendarProvider sobe vazio nas rotas standalone.
  useEffect(() => {
    ensureDates([todayStr, ...weekDatesKey.split(",").filter(Boolean)]);
  }, [todayStr, weekDatesKey, ensureDates]);

  const {
    notesByDate: weekNotesByDate,
    loadedDates,
    addNoteOnDate,
    updateNoteOnDate,
    removeNoteOnDate,
  } = useWeekNotes({
    dates: weekDates,
    enabled: true,
    currentDayNotes: todayNotes,
    currentDateStr: todayStr,
    currentDayNotesLoaded: todayNotesLoaded,
    focusedNoteId,
    draftNoteIds,
    includeRoutines: true,
  });

  const isTodaySelected = selectedDateStr === todayStr;
  const selectedNotes = useMemo(
    () => weekNotesByDate[selectedDateStr] ?? [],
    [weekNotesByDate, selectedDateStr],
  );
  const selectedDayLoaded = isTodaySelected
    ? todayNotesLoaded
    : loadedDates.includes(selectedDateStr);

  const createNoteOnSelectedDate = useCallback(
    async (
      afterId: string | undefined,
      isCheckbox: boolean,
      initial?: NewNoteInitial,
    ): Promise<string | null> => {
      if (isTodaySelected) {
        return addNote(afterId, isCheckbox, initial);
      }
      return addNoteOnDate(selectedDateStr, afterId, isCheckbox, initial);
    },
    [isTodaySelected, selectedDateStr, addNote, addNoteOnDate],
  );

  const handleUpdateNote = useCallback(
    (id: string, updates: Partial<NoteBlock>) => {
      if (updates.text !== undefined) {
        const isEmpty = updates.text.trim().length === 0;
        setDraftNoteIds((previous) =>
          isEmpty
            ? addToIdSet(previous, id)
            : removeFromIdSet(previous, id),
        );
      }
      if (updates.completed !== undefined) {
        const previous = selectedNotes.find((note) => note.id === id);
        if (updates.completed && previous && !previous.completed) {
          trackCompletion();
        }
      }
      if (isTodaySelected) {
        void updateNote(id, updates);
        return;
      }
      void updateNoteOnDate(selectedDateStr, id, updates);
    },
    [
      isTodaySelected,
      selectedDateStr,
      updateNote,
      updateNoteOnDate,
      selectedNotes,
      trackCompletion,
    ],
  );

  const handleRemoveNote = useCallback(
    (id: string) => {
      setDraftNoteIds((previous) => removeFromIdSet(previous, id));
      if (isTodaySelected) {
        void removeNote(id);
        return;
      }
      void removeNoteOnDate(selectedDateStr, id);
    },
    [isTodaySelected, selectedDateStr, removeNote, removeNoteOnDate],
  );

  /**
   * Cria a nota já focada no mesmo gesto do toque. O id é gerado no painel
   * para a linha vazia aparecer e receber foco antes da persistência (no
   * mobile, esperar o insert remoto tirava o foco da ativação do usuário e o
   * teclado não abria). Falhou a persistência: o rascunho é descartado.
   */
  const createDraftOnSelectedDate = useCallback(
    (afterId: string | undefined, initial: NewNoteInitial) => {
      const draftId = generateId();
      const noteInitial = { ...initial, id: draftId };
      setDraftNoteIds((previous) => addToIdSet(previous, draftId));
      setFocusedNoteId(draftId);

      void (async () => {
        const id = await createNoteOnSelectedDate(
          afterId,
          true,
          noteInitial,
        );
        if (id) return;
        setDraftNoteIds((previous) => removeFromIdSet(previous, draftId));
        setFocusedNoteId((current) => (current === draftId ? null : current));
      })();
    },
    [createNoteOnSelectedDate],
  );

  const handleAddTask = useCallback(
    (afterId?: string) => {
      createDraftOnSelectedDate(afterId, {});
    },
    [createDraftOnSelectedDate],
  );

  const handleAddSubtask = useCallback(
    (parentId: string) => {
      createDraftOnSelectedDate(parentId, { parentId });
    },
    [createDraftOnSelectedDate],
  );

  const handleUpdateBacklog = useCallback(
    (id: string, updates: Partial<BacklogItem>) => {
      if (updates.text !== undefined) {
        const isEmpty = updates.text.trim().length === 0;
        setDraftBacklogIds((previous) =>
          isEmpty
            ? addToIdSet(previous, id)
            : removeFromIdSet(previous, id),
        );
      }
      if (updates.completed !== undefined) {
        const previous = backlog.find((item) => item.id === id);
        if (updates.completed && previous && !previous.completed) {
          trackCompletion();
        }
      }
      void updateBacklog(id, updates);
    },
    [backlog, updateBacklog, trackCompletion],
  );

  const handleAddBacklog = useCallback(
    (afterId?: string) => {
      const id = addBacklogItem(afterId);
      setDraftBacklogIds((previous) => addToIdSet(previous, id));
      setFocusedBacklogId(id);
    },
    [addBacklogItem, setFocusedBacklogId],
  );

  const handleRemoveBacklog = useCallback(
    (id: string) => {
      setDraftBacklogIds((previous) => removeFromIdSet(previous, id));
      void removeBacklogItem(id);
    },
    [removeBacklogItem],
  );

  const handleMoveBacklogToSelectedDate = useCallback(
    (id: string) => {
      const item = backlog.find((entry) => entry.id === id);
      if (!item) return;

      void (async () => {
        if (item.projectId) {
          if (findScheduledNoteForTask(selectedNotes, item.id)) {
            notifyFeedback({
              level: "info",
              message: "Esta tarefa já está agendada para este dia.",
            });
            return;
          }

          const draft = buildProjectTaskToNoteDraft(backlog, item.id);
          if (!draft) return;

          const createdId = await createNoteOnSelectedDate(undefined, true, {
            text: draft.text,
            completed: draft.completed,
            completedAt: draft.completedAt,
            projectId: draft.projectId,
            sourceId: draft.sourceId,
          });
          if (!createdId) {
            notifyFeedback({
              level: "error",
              message: "Não foi possível agendar a tarefa para este dia.",
            });
            return;
          }

          for (const subtask of draft.subtasks) {
            await createNoteOnSelectedDate(undefined, true, {
              text: subtask.text,
              completed: subtask.completed,
              completedAt: subtask.completedAt,
              parentId: createdId,
            });
          }
          return;
        }

        const draft = buildBacklogToNoteMove(backlog, id);
        if (!draft) return;

        const createdId = await createNoteOnSelectedDate(undefined, true, {
          text: draft.text,
          completed: draft.completed,
          completedAt: draft.completedAt,
        });
        if (!createdId) {
          notifyFeedback({
            level: "error",
            message: "Não foi possível mover a pendência para este dia.",
          });
          return;
        }

        for (const subtask of draft.subtasks) {
          await createNoteOnSelectedDate(undefined, true, {
            text: subtask.text,
            completed: subtask.completed,
            completedAt: subtask.completedAt,
            parentId: createdId,
          });
        }

        setDraftBacklogIds((previous) => removeFromIdSet(previous, id));
        await removeBacklogItem(id);
      })();
    },
    [
      backlog,
      selectedNotes,
      createNoteOnSelectedDate,
      notifyFeedback,
      removeBacklogItem,
    ],
  );

  const handleMoveNoteToBacklog = useCallback(
    (id: string) => {
      const movePlan = buildNoteToBacklogMove(selectedNotes, id, {
        date: selectedDateStr,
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
      setDraftNoteIds((previous) => removeFromIdSet(previous, id));
      handleRemoveNote(id);
    },
    [
      selectedNotes,
      selectedDateStr,
      addBacklogItem,
      handleRemoveNote,
    ],
  );

  const handleAddProjectTask = useCallback(
    (projectId: string) => {
      const nextOrder =
        backlog.reduce(
          (max, item) =>
            item.projectId === projectId
              ? Math.max(max, item.order ?? 0)
              : max,
          -1,
        ) + 1;
      const id = addBacklogItem(undefined, {
        projectId,
        text: "",
        order: nextOrder,
      });
      setFocusedProjectTaskId(id);
    },
    [addBacklogItem, backlog],
  );

  const handleUpdateProjectTask = useCallback(
    (taskId: string, updates: Partial<BacklogItem>) => {
      const task = backlog.find((item) => item.id === taskId);
      if (!task) return;
      handleUpdateBacklog(taskId, updates);
      syncTaskCompletion(task, updates);
    },
    [backlog, handleUpdateBacklog, syncTaskCompletion],
  );

  const handleToggleProjectTask = useCallback(
    (taskId: string, completed: boolean) => {
      handleUpdateProjectTask(taskId, { completed });
    },
    [handleUpdateProjectTask],
  );

  const handleRemoveProjectTask = useCallback(
    (taskId: string) => {
      setDraftBacklogIds((previous) => removeFromIdSet(previous, taskId));
      void removeBacklogItem(taskId);
    },
    [removeBacklogItem],
  );

  const handleToggleProjectSubtask = useCallback(
    (taskId: string, subtaskId: string, completed: boolean) => {
      const task = backlog.find((item) => item.id === taskId);
      if (!task) return;
      handleUpdateBacklog(taskId, {
        subtasks: updateSubtask(task.subtasks, subtaskId, { completed }),
      });
    },
    [backlog, handleUpdateBacklog],
  );

  const handleSelectProjectTaskDate = useCallback(
    (taskId: string, dateStr: string | undefined) => {
      const task = backlog.find((item) => item.id === taskId);
      if (!task) return;
      if (dateStr) void scheduleTaskOnDate(task, dateStr);
      else void clearTaskSchedule(task.id);
    },
    [backlog, scheduleTaskOnDate, clearTaskSchedule],
  );

  const routineItems = useMemo(
    () =>
      buildPanelRoutines({
        routines,
        notes: selectedNotes,
        dateStr: selectedDateStr,
        isVisible: shouldShowRoutine,
      }),
    [routines, selectedNotes, selectedDateStr, shouldShowRoutine],
  );

  const taskGroup = useMemo(
    () => buildPanelDayTasks(selectedNotes, focusedNoteId, draftNoteIds),
    [selectedNotes, focusedNoteId, draftNoteIds],
  );

  const activeProjects = useMemo(
    () =>
      buildPanelActiveProjects({
        projects,
        tasks: backlog,
        scheduleByTaskId: projectScheduleByTaskId,
        selectedDateStr,
        todayDateStr: todayStr,
      }),
    [projects, backlog, projectScheduleByTaskId, selectedDateStr, todayStr],
  );

  const pending = useMemo(
    () =>
      buildPanelPending({
        backlog,
        projects,
        draftItemIds: draftBacklogIds,
      }),
    [backlog, projects, draftBacklogIds],
  );

  const pinnedPages = useMemo(() => selectPanelPinnedPages(pages), [pages]);
  const recentPages = useMemo(
    () => selectPanelRecentPages(pages),
    [pages],
  );

  const handleAddPage = useCallback(() => {
    if (addingPage) return;
    setAddingPage(true);
    void (async () => {
      try {
        const page = await addPage();
        if (page?.id) {
          navigate(buildPagesPath(page.id), {
            state: { returnTo: panelPath },
          });
        }
      } finally {
        setAddingPage(false);
      }
    })();
  }, [addingPage, addPage, navigate, panelPath]);

  const handleSelectPageFromSheet = useCallback(
    (pageId: string) => {
      closeMobilePageSheet();
      navigate(buildPagesPath(pageId), {
        state: { returnTo: panelPath },
      });
    },
    [closeMobilePageSheet, navigate, panelPath],
  );

  const dayMood = moodByDate[todayStr] ?? null;
  const moodStats = useDayMoodStats({
    startDate: shiftDateString(todayStr, -(MOOD_WINDOW_DAYS - 1)),
    endDate: todayStr,
  });
  const mood = useMemo(
    () =>
      buildPanelMood({
        todayEmoji: dayMood?.emoji ?? null,
        todayNote: dayMood?.note ?? "",
        frequency: moodStats.frequency,
        recentNotes: moodStats.notes,
      }),
    [dayMood, moodStats.frequency, moodStats.notes],
  );
  const moodLoaded = dayMoodLoaded && !moodStats.loading;

  const clearDayTransientState = useCallback(() => {
    setFocusedNoteId(null);
    setDraftNoteIds(new Set());
    setDraftBacklogIds(new Set());
  }, []);

  const handleSelectDate = useCallback(
    (dateStr: string) => {
      setSelectedDateStr(dateStr);
      clearDayTransientState();
    },
    [clearDayTransientState],
  );

  const handleShiftWeek = useCallback(
    (weeks: number) => {
      setSelectedDateStr((current) => shiftPanelWeek(current, weeks));
      clearDayTransientState();
    },
    [clearDayTransientState],
  );

  const handleShiftDate = useCallback(
    (days: number) => {
      setSelectedDateStr((current) => shiftDateString(current, days));
      clearDayTransientState();
    },
    [clearDayTransientState],
  );

  const handleGoToday = useCallback(() => {
    setSelectedDateStr(todayStr);
    clearDayTransientState();
  }, [todayStr, clearDayTransientState]);

  const projectsReady = projectsLoaded && backlogLoaded && projectScheduleLoaded;
  const moveTargetLabel = selectedDate.toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
  });

  const openRoutinesFromPanel = useCallback(() => {
    navigate(`/${todayStr}`, { state: { openRoutines: true } });
  }, [navigate, todayStr]);

  const openWeekFromPanel = useCallback(() => {
    navigate(buildCalendarPath(selectedDateStr), {
      state: { openWeekLayout: "time-blocking" },
    });
  }, [navigate, selectedDateStr]);

  const openProjectsFromPanel = useCallback(() => {
    navigate(buildProjectsPath(), { state: { returnTo: panelPath } });
  }, [navigate, panelPath]);

  const openPagesFromPanel = useCallback(() => {
    if (isMobile) {
      openMobilePageSheet();
      return;
    }
    navigate(buildPagesPath(), { state: { returnTo: panelPath } });
  }, [isMobile, openMobilePageSheet, navigate, panelPath]);

  return (
    <>
      <Celebration
        trigger={celebrationTrigger}
        label={celebrationLabel}
        claim={claimCelebration}
      />
      <div
        className={isV2 ? "panel-page panel-v2" : "panel-page"}
        data-mobile-surface={
          isMobileMenuOpen ? "menu" : mobilePageSheetOpen ? "pages" : undefined
        }
      >
        {isMobile && (
          <PanelMobileTopbar
            selectedDateStr={selectedDateStr}
            onShiftDate={handleShiftDate}
            onGoToday={handleGoToday}
          />
        )}

        <div className="panel-body">
        <div
          ref={panelLayoutRef}
          className="panel-layout"
          data-resizing={contextPanel.isResizing ? "true" : "false"}
          style={
            {
              "--panel-context-width": `${contextPanel.width}px`,
            } as CSSProperties
          }
        >
          <div className="panel-main-column">
            <PanelRoutines
              routines={routineItems}
              loaded={routinesLoaded && selectedDayLoaded}
              checkboxStyle={checkboxStyle}
              onToggle={(noteId, completed) =>
                handleUpdateNote(noteId, { completed })
              }
            />

            <div className="panel-day-area">
              <div className="panel-day-left">
                <PanelDayTasks
                  selectedDate={selectedDate}
                  group={taskGroup}
                  loaded={selectedDayLoaded}
                  openDayPath={buildCalendarPath(selectedDateStr)}
                  checkboxStyle={checkboxStyle}
                  focusedNoteId={focusedNoteId}
                  onFocused={setFocusedNoteId}
                  onUpdateNote={handleUpdateNote}
                  onRemoveNote={handleRemoveNote}
                  onAddTask={handleAddTask}
                  onAddSubtask={handleAddSubtask}
                  onMoveToBacklog={handleMoveNoteToBacklog}
                />

                <PanelPending
                  pending={pending}
                  loaded={backlogLoaded}
                  checkboxStyle={checkboxStyle}
                  isOpen={pendingOpen}
                  onToggle={() => setPendingOpen((value) => !value)}
                  moveTargetLabel={moveTargetLabel}
                  focusedBacklogId={focusedBacklogId}
                  onFocusedBacklog={setFocusedBacklogId}
                  onUpdateBacklog={handleUpdateBacklog}
                  onMoveToSelectedDate={handleMoveBacklogToSelectedDate}
                  onAddBacklog={handleAddBacklog}
                  onRemoveBacklog={handleRemoveBacklog}
                />
              </div>
            </div>
          </div>

          <div className="panel-column-divider">
            <ResizeDivider
              orientation="vertical"
              onPointerDown={contextPanel.startResize}
              isResizing={contextPanel.isResizing}
              onDoubleClick={contextPanel.resetWidth}
            />
          </div>

          <aside
            className="panel-context-column"
            aria-label="Contexto e planejamento"
          >
            <PanelGreeting displayName={displayName} date={today} />

            <PanelWeekCalendar
              days={weekDays}
              selectedDateStr={selectedDateStr}
              todayStr={todayStr}
              onSelectDate={handleSelectDate}
              onShiftWeek={handleShiftWeek}
              onGoToday={handleGoToday}
              onOpenWeek={openWeekFromPanel}
            />

            <PanelActiveProjects
              projects={activeProjects}
              loaded={projectsReady}
              checkboxStyle={checkboxStyle}
              focusedTaskId={focusedProjectTaskId}
              returnTo={panelPath}
              onOpenProjects={openProjectsFromPanel}
              onFocusedTask={setFocusedProjectTaskId}
              onToggleTask={handleToggleProjectTask}
              onUpdateTask={handleUpdateProjectTask}
              onRemoveTask={handleRemoveProjectTask}
              onToggleSubtask={handleToggleProjectSubtask}
              onAddTask={handleAddProjectTask}
              onSelectTaskDate={handleSelectProjectTaskDate}
            />

            <PanelMood
              mood={mood}
              loaded={moodLoaded}
              dateStr={todayStr}
            />
          </aside>
        </div>

        <PanelPinnedPages
          pages={pinnedPages}
          recentPages={recentPages}
          loading={pagesLoading}
          addingPage={addingPage}
          returnTo={panelPath}
          onAddPage={handleAddPage}
          onOpenPages={openPagesFromPanel}
        />
        </div>

        {isMobile && (
          <>
            <MobileDrawer
              onOpenRoutines={openRoutinesFromPanel}
              searchQuery=""
              onSearchChange={ignoreSearchChange}
              showSearch={false}
            />
            <PagesSheet
              searchQuery={pagesSearchQuery}
              onSearchChange={setPagesSearchQuery}
              onBack={closeMobilePageSheet}
              onSelectPageFromSheet={handleSelectPageFromSheet}
            />
          </>
        )}
      </div>
    </>
  );
}
