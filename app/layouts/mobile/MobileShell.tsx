import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ComponentProps,
  type ReactNode,
} from "react";
import type {
  AgendaTab,
  BacklogItem,
  LunarDayInfo,
  NoteBlock,
  PrimaryView,
  Routine,
} from "@shared/types";
import { useMobileKeyboard } from "@shared/hooks/useMobileKeyboard";
import {
  formatDateForURL,
  getWeekDateRange,
  parseDateFromURL,
  type UpcomingWindow,
} from "@shared/utils/dateUtils";
import { getSeasonEventForDate } from "@api/seasons";
import { SwipeToDeleteRow } from "@shared/ui";
import {
  BacklogItemComponent,
  Calendar,
  CalendarView,
  DayMoodBadge,
  FABMenu,
  LunarCalendar,
  MetasCarousel,
  PagesView,
  ProjectsView,
} from "~/components";
import { useDatePillSwipe, usePagesShellSwipe } from "@features/interaction";
import { useTheme } from "@features/settings";
import { useMoonPhase } from "@features/calendar";
import { useAuth } from "@core/auth";
import { useMobileContext } from "@features/mobile/store";
import { SurfaceHost } from "./SurfaceHost";
import { MobileNotesTopbar, MobilePagesTopbar, MobileProjectsTopbar } from "./MobileTopbars";
import { createDoubleTapActionHandler } from "./calendarSheetUtils";
import {
  createMobileSurfaceHostProps,
  resolveActiveMobileSurface,
  toggleMobileWeekLayout,
} from "./mobileSurfaceProps";

type CalendarViewProps = ComponentProps<typeof CalendarView>;
type PagesViewProps = ComponentProps<typeof PagesView>;
type ProjectsViewProps = ComponentProps<typeof ProjectsView>;

export interface MobileShellProps {
  // Date navigation
  selectedDate: Date;
  navigateDays: (days: number) => void;
  navigateToDate: (date: Date) => void;
  goToToday: () => void;

  // Calendar
  calendarMode: "classic" | "lunar";
  setCalendarMode: (mode: "classic" | "lunar") => void;
  dateHasNotes: (date: Date) => boolean;
  lunarData: Record<string, LunarDayInfo>;

  // Modal triggers
  onOpenRoutines: () => void;
  onOpenMetas: () => void;

  // Backlog (used for inline backlog list rendering)
  filteredBacklog: BacklogItem[];
  handleUpdateBacklog: (id: string, updates: Partial<BacklogItem>) => void;
  moveBacklogToNotes: (id: string) => void;
  addBacklogItem: (afterId?: string) => string;
  removeBacklogItem: (id: string) => void;
  focusedBacklogId: string | null;
  setFocusedBacklogId: (id: string | null) => void;

  // Notes
  addNote: (afterId?: string, isCheckbox?: boolean) => Promise<string | null>;
  onAddPage: () => Promise<{ id: string } | null | void> | { id: string } | null | void;
  onSelectPage: (pageId: string | null) => void;
  selectedPageTitle: string;

  // Weekly view
  weekNotesByDate: Record<string, NoteBlock[]>;
  /** Notas da grade do Time blocking (com prévias de rotina da semana). */
  weekBlockNotesByDate?: Record<string, NoteBlock[]>;
  weekNotesLoading: boolean;
  weekUpcoming: UpcomingWindow;
  weekFocusedNoteId: string | null;
  onWeekNoteFocused: () => void;
  onAddWeekNote: (
    dateStr: string,
    afterId?: string,
    isCheckbox?: boolean,
    initial?: { parentId?: string },
  ) => Promise<string | null>;
  onUpdateWeekNote: (
    dateStr: string,
    noteId: string,
    updates: Partial<NoteBlock>,
  ) => void;
  onRemoveWeekNote: (dateStr: string, noteId: string) => void;
  onMoveWeekNoteToBacklog: (dateStr: string, noteId: string) => void;
  onMoveWeekBacklogItemToDate: (dateStr: string, backlogId: string) => void;
  /** Time blocking mobile: move/redimensiona um bloco (pode trocar de dia). */
  onMoveWeekNoteSchedule?: (
    fromDate: string,
    noteId: string,
    target: { date: string; startTime: string; endTime: string },
  ) => void;
  /** Time blocking mobile: agenda/edita o horário de uma rotina. */
  onScheduleRoutine?: (
    routineId: string,
    schedule: { startTime?: string; endTime?: string; date?: string },
  ) => void;
  onUpdateRoutineText?: (routineId: string, text: string) => void;
  /** Edita a rotina inteira (menu completo do bloco: recorrência e subtarefas). */
  onUpdateRoutine?: (routineId: string, updates: Partial<Routine>) => void;
  /** Exclui a rotina de um bloco (e as ocorrências dela). */
  onRemoveRoutine?: (routineId: string) => void;
  /** Cria subtarefa do dia a partir do bloco. */
  onCreateSubtask?: (dateStr: string, parentId: string, text: string) => void;
  onAddRoutine?: (text: string, initial: Partial<Routine>) => void;

  // Tab / view state
  activeTab: AgendaTab;
  primaryView: PrimaryView;

  // Search
  searchQuery: string;
  onSearchChange: (query: string) => void;

  // Content nodes
  notesContent: ReactNode;
  backlogList: ReactNode;

  // View component props
  calendarViewProps: CalendarViewProps;
  pagesViewProps: PagesViewProps;
  projectsViewProps: ProjectsViewProps;

  // Navigation actions
  onOpenNotesTab: () => void;
}

export function MobileShell({
  selectedDate,
  navigateDays,
  navigateToDate,
  goToToday,
  calendarMode,
  setCalendarMode,
  dateHasNotes,
  lunarData,
  onOpenRoutines,
  onOpenMetas,
  filteredBacklog,
  handleUpdateBacklog,
  moveBacklogToNotes,
  addBacklogItem,
  removeBacklogItem,
  focusedBacklogId,
  setFocusedBacklogId,
  addNote,
  onAddPage,
  onSelectPage,
  selectedPageTitle,
  weekNotesByDate,
  weekBlockNotesByDate,
  weekNotesLoading,
  weekUpcoming,
  weekFocusedNoteId,
  onWeekNoteFocused,
  onAddWeekNote,
  onUpdateWeekNote,
  onRemoveWeekNote,
  onMoveWeekNoteToBacklog,
  onMoveWeekBacklogItemToDate,
  onMoveWeekNoteSchedule,
  onScheduleRoutine,
  onUpdateRoutineText,
  onUpdateRoutine,
  onRemoveRoutine,
  onCreateSubtask,
  onAddRoutine,
  activeTab,
  primaryView,
  searchQuery,
  onSearchChange,
  notesContent,
  backlogList,
  calendarViewProps,
  pagesViewProps,
  projectsViewProps,
  onOpenNotesTab,
}: MobileShellProps) {
  // Consume contexts directly — no more prop drilling
  const { user } = useAuth();
  const { checkboxStyle, showMoonPhase } = useTheme();

  const {
    isMobileMenuOpen,
    mobileCalendarOpen,
    mobileWeekOpen,
    mobileBacklogOpen,
    mobileBacklogHeight,
    mobilePageSheetOpen,
    mobileWeekLayout,
    surfaceBehindBacklog,
    openMobileMenu,
    closeMobileCalendar,
    openMobileCalendar,
    toggleMobileWeek,
    openMobileWeek,
    closeMobileWeek,
    setMobileWeekLayout,
    openMobilePageSheet,
    closeMobilePageSheet,
    openMobileBacklog,
    closeMobileBacklog,
    handleMobileTouchStart,
    handleMobileTouchEnd,
    handleBacklogHandlePointerDown,
  } = useMobileContext();

  const isPagesMode = activeTab === "pages";
  const isProjectsMode = activeTab === "projects";

  /** Semana da grade de horários: sempre a semana da data selecionada. */
  const weekDates = useMemo(
    () => getWeekDateRange(selectedDate, 0).dates,
    [selectedDate],
  );

  const handleToggleWeekLayout = useCallback(() => {
    setMobileWeekLayout(toggleMobileWeekLayout(mobileWeekLayout));
  }, [mobileWeekLayout, setMobileWeekLayout]);

  const mobileDateLabel = useMemo(() => {
    const dayOfWeek = selectedDate.toLocaleDateString("pt-BR", { weekday: "short" }).slice(0, 3);
    const day = selectedDate.toLocaleDateString("pt-BR", { day: "numeric" });
    const month = selectedDate.toLocaleDateString("pt-BR", { month: "short" });
    return `${dayOfWeek}, ${day} de ${month}`;
  }, [selectedDate]);

  const moonPhase = useMoonPhase(selectedDate, showMoonPhase);
  const seasonEvent = useMemo(
    () => getSeasonEventForDate(formatDateForURL(selectedDate)),
    [selectedDate],
  );

  const activeSurface = resolveActiveMobileSurface({
    isMobileMenuOpen,
    mobileWeekOpen,
    mobileCalendarOpen,
    mobileBacklogOpen,
    mobilePageSheetOpen,
  });

  useMobileKeyboard(true);

  const {
    handleTouchStart: handlePagesShellTouchStart,
    handleTouchMove: handlePagesShellTouchMove,
    handleTouchEnd: handlePagesShellTouchEnd,
  } = usePagesShellSwipe({
    onSwipeOpenPages: openMobilePageSheet,
  });

  const {
    handleTouchStart: handleDateTouchStart,
    handleTouchMove: handleDateTouchMove,
    handleTouchEnd: handleDateTouchEnd,
  } = useDatePillSwipe({
    onSwipePrevious: () => navigateDays(-1),
    onSwipeNext: () => navigateDays(1),
  });

  const handleAddBacklogItem = useCallback(() => {
    const newId = addBacklogItem();
    if (newId) setFocusedBacklogId(newId);
  }, [addBacklogItem, setFocusedBacklogId]);

  /**
   * Toque na data abre a semana na grade de horários (Time blocking). A lista
   * de dias — a visualização semanal anterior — fica no ícone da folha, ao
   * lado do botão do calendário. Toque duplo volta para hoje.
   */
  const handleDateSingleTap = useCallback(() => {
    if (mobileWeekOpen) {
      toggleMobileWeek();
      return;
    }
    setMobileWeekLayout("time-blocking");
    openMobileWeek();
  }, [mobileWeekOpen, toggleMobileWeek, setMobileWeekLayout, openMobileWeek]);

  const { handleTap: handleDateTap, cancelPendingTap } = useMemo(
    () =>
      createDoubleTapActionHandler({
        onSingleTap: handleDateSingleTap,
        onDoubleTap: goToToday,
      }),
    [handleDateSingleTap, goToToday],
  );

  useEffect(() => () => cancelPendingTap(), [cancelPendingTap]);

  // Opening Pendências should not keep the keyboard open from a previous edit.
  useEffect(() => {
    if (!mobileBacklogOpen) return;
    const active = document.activeElement;
    if (active instanceof HTMLElement) active.blur();
  }, [mobileBacklogOpen]);

  // Quando o painel de pendências abre vindo de um dia da semana, ele age
  // naquele dia; ao fechar, volta ao comportamento padrão (dia selecionado).
  const [backlogTargetDate, setBacklogTargetDate] = useState<string | null>(null);

  useEffect(() => {
    if (!mobileBacklogOpen) setBacklogTargetDate(null);
  }, [mobileBacklogOpen]);

  const handleOpenBacklogForDate = useCallback(
    (dateStr: string) => {
      setBacklogTargetDate(dateStr);
      openMobileBacklog();
    },
    [openMobileBacklog],
  );

  /**
   * Calendário aberto a partir da grade da semana: escolher o dia volta para a
   * grade (na semana do dia escolhido) e não para as notas do dia, que é o
   * comportamento do calendário aberto pela data.
   */
  const [calendarFromWeek, setCalendarFromWeek] = useState(false);

  useEffect(() => {
    if (!mobileCalendarOpen) setCalendarFromWeek(false);
  }, [mobileCalendarOpen]);

  const handleOpenCalendarFromWeek = useCallback(() => {
    setCalendarFromWeek(true);
    openMobileCalendar();
  }, [openMobileCalendar]);

  /** Fechar o calendário aberto pela semana devolve para a grade, não às notas. */
  const handleCloseMobileCalendar = useCallback(() => {
    const returnToWeek = calendarFromWeek;
    closeMobileCalendar();
    if (!returnToWeek) return;
    setMobileWeekLayout("time-blocking");
    openMobileWeek();
  }, [
    calendarFromWeek,
    closeMobileCalendar,
    openMobileWeek,
    setMobileWeekLayout,
  ]);

  const handleMobileCalendarSelect = useCallback(
    (date: Date) => {
      navigateToDate(date);
      if (!calendarFromWeek) return;
      setCalendarFromWeek(false);
      closeMobileCalendar();
      setMobileWeekLayout("time-blocking");
      openMobileWeek();
    },
    [
      navigateToDate,
      calendarFromWeek,
      closeMobileCalendar,
      setMobileWeekLayout,
      openMobileWeek,
    ],
  );

  const handleNavigateFromWeek = useCallback(
    (date: Date) => {
      closeMobileWeek();
      navigateToDate(date);
    },
    [closeMobileWeek, navigateToDate],
  );

  /**
   * Navega mantendo a folha da semana aberta: o deslize horizontal anda dia a
   * dia e as setas do cabeçalho pulam a semana, sem fechar a grade.
   */
  const handleNavigateDaysInWeek = useCallback(
    (date: Date) => {
      navigateToDate(date);
    },
    [navigateToDate],
  );

  const mobileCalendarContent =
    calendarMode === "classic" ? (
      <Calendar selectedDate={selectedDate} onSelectDate={handleMobileCalendarSelect} dateHasNotes={dateHasNotes} showTodayButton={false} />
    ) : (
      <LunarCalendar
        selectedDate={selectedDate}
        lunarData={lunarData}
        onSelectDate={handleMobileCalendarSelect}
      />
    );

  const notesBacklogList = filteredBacklog.map((item) => (
    <SwipeToDeleteRow
      key={item.id}
      onDelete={() => removeBacklogItem(item.id)}
      resetKey={mobileBacklogOpen}
    >
      <BacklogItemComponent
        item={item}
        onUpdate={(updates) => handleUpdateBacklog(item.id, updates)}
        onMoveToNotes={() =>
          backlogTargetDate
            ? onMoveWeekBacklogItemToDate(backlogTargetDate, item.id)
            : moveBacklogToNotes(item.id)
        }
        onAddAfter={async () => {
          const newId = await addBacklogItem(item.id);
          if (newId) setFocusedBacklogId(newId);
        }}
        onRemove={() => removeBacklogItem(item.id)}
        checkboxStyle={checkboxStyle}
        shouldFocus={focusedBacklogId === item.id}
        onFocused={() => setFocusedBacklogId(null)}
      />
    </SwipeToDeleteRow>
  ));

  const backlogSurfaceContent =
    activeTab === "calendar" && primaryView === "notes"
      ? notesBacklogList
      : backlogList;

  const handleToggleCalendarMode = useCallback(() => {
    setCalendarMode(calendarMode === "classic" ? "lunar" : "classic");
  }, [calendarMode, setCalendarMode]);

  const { onCalendarSwipePrevious, onCalendarSwipeNext } = useMemo(() => {
    if (calendarMode === "lunar") {
      const shiftMonth = (delta: number) => {
        const day = selectedDate.getDate();
        const target = new Date(
          selectedDate.getFullYear(),
          selectedDate.getMonth() + delta,
          1,
          12,
        );
        const lastDay = new Date(
          target.getFullYear(),
          target.getMonth() + 1,
          0,
        ).getDate();
        target.setDate(Math.min(day, lastDay));
        return target;
      };
      return {
        onCalendarSwipePrevious: () => navigateToDate(shiftMonth(-1)),
        onCalendarSwipeNext: () => navigateToDate(shiftMonth(1)),
      };
    }
    return {
      onCalendarSwipePrevious: () => navigateDays(-7),
      onCalendarSwipeNext: () => navigateDays(7),
    };
  }, [calendarMode, navigateDays, navigateToDate, selectedDate]);

  const surfaceHostProps = useMemo(
    () =>
      createMobileSurfaceHostProps({
        onOpenRoutines,
        onOpenMetas,
        searchQuery,
        onSearchChange,
        mobileCalendarOpen,
        selectedDate,
        mobileWeekOpen,
        mobileWeekLayout,
        onToggleMobileWeekLayout: handleToggleWeekLayout,
        weekDates,
        onMoveWeekNoteSchedule,
        onScheduleRoutine,
        onUpdateRoutineText,
        onUpdateRoutine,
        onRemoveRoutine,
        onCreateSubtask,
        onAddRoutine,
        weekNotesByDate,
        weekBlockNotesByDate,
        weekNotesLoading,
        weekUpcoming,
        weekFocusedNoteId,
        showMoonPhase,
        onWeekNoteFocused,
        onAddWeekNote,
        onUpdateWeekNote,
        onRemoveWeekNote,
        onMoveWeekNoteToBacklog,
        weekBacklogItems: filteredBacklog,
        onOpenBacklogForDate: handleOpenBacklogForDate,
        backlogTargetDate: backlogTargetDate
          ? parseDateFromURL(backlogTargetDate)
          : null,
        onNavigateFromWeek: handleNavigateFromWeek,
        onNavigateDaysInWeek: handleNavigateDaysInWeek,
        openMobileCalendar: handleOpenCalendarFromWeek,
        closeMobileWeek,
        checkboxStyle,
        mobileBacklogOpen,
        calendarMode,
        onGoToToday: goToToday,
        onToggleCalendarMode: handleToggleCalendarMode,
        onCalendarSwipePrevious,
        onCalendarSwipeNext,
        closeMobileCalendar: handleCloseMobileCalendar,
        mobileCalendarContent,
        mobileBacklogHeight,
        closeMobileBacklog,
        onBacklogHandlePointerDown: handleBacklogHandlePointerDown,
        onAddBacklogItem: handleAddBacklogItem,
        backlogSurfaceContent,
        closeMobilePageSheet,
        onOpenNotesTab,
        onSelectPage,
        activeTab,
      }),
    [
      onOpenRoutines,
      onOpenMetas,
      searchQuery,
      onSearchChange,
      mobileCalendarOpen,
      selectedDate,
      mobileWeekOpen,
      mobileWeekLayout,
      handleToggleWeekLayout,
      weekDates,
      onMoveWeekNoteSchedule,
      onScheduleRoutine,
      onUpdateRoutineText,
      onUpdateRoutine,
      onRemoveRoutine,
      onCreateSubtask,
      onAddRoutine,
      weekNotesByDate,
      weekBlockNotesByDate,
      weekNotesLoading,
      weekUpcoming,
      weekFocusedNoteId,
      showMoonPhase,
      onWeekNoteFocused,
      onAddWeekNote,
      onUpdateWeekNote,
      onRemoveWeekNote,
      onMoveWeekNoteToBacklog,
      filteredBacklog,
      handleOpenBacklogForDate,
      backlogTargetDate,
      handleNavigateFromWeek,
      handleNavigateDaysInWeek,
      handleOpenCalendarFromWeek,
      handleCloseMobileCalendar,
      closeMobileCalendar,
      openMobileWeek,
      closeMobileWeek,
      checkboxStyle,
      mobileBacklogOpen,
      calendarMode,
      goToToday,
      handleToggleCalendarMode,
      onCalendarSwipePrevious,
      onCalendarSwipeNext,
      closeMobileCalendar,
      mobileCalendarContent,
      mobileBacklogHeight,
      closeMobileBacklog,
      handleBacklogHandlePointerDown,
      handleAddBacklogItem,
      backlogSurfaceContent,
      closeMobilePageSheet,
      onOpenNotesTab,
      onSelectPage,
      activeTab,
    ],
  );

  return (
    <>
      <div
        className={`flex flex-1 overflow-hidden ${isPagesMode || isProjectsMode ? "pages-body" : ""}`}
        data-mobile-surface={activeSurface}
        data-mobile-behind-surface={surfaceBehindBacklog ?? undefined}
      >
        <main className={`main-content ${isPagesMode || isProjectsMode ? "pages-main" : ""}`}>
          {activeTab === "calendar" && primaryView === "notes" && (
            <div
              className="Agenda-notes-shell mobile-shell"
              onTouchStart={handleMobileTouchStart}
              onTouchEnd={handleMobileTouchEnd}
            >
              <MobileNotesTopbar
                user={user}
                mobileDateLabel={mobileDateLabel}
                moonPhase={moonPhase}
                seasonEvent={moonPhase ? seasonEvent : null}
                onOpenMenu={openMobileMenu}
                onDateTap={handleDateTap}
                onOpenPages={openMobilePageSheet}
                onDateTouchStart={handleDateTouchStart}
                onDateTouchMove={handleDateTouchMove}
                onDateTouchEnd={handleDateTouchEnd}
              />

              <DayMoodBadge date={selectedDate} />

              <MetasCarousel variant="mobile" onOpen={onOpenMetas} />

              {notesContent}

              {!mobileBacklogOpen &&
                !mobileWeekOpen &&
                !mobileCalendarOpen &&
                !isMobileMenuOpen && (
                <FABMenu
                  onAddNote={() => addNote(undefined, false)}
                  onAddTask={() => addNote(undefined, true)}
                  onAddPage={onAddPage}
                  mode={mobilePageSheetOpen ? "pages" : "notes"}
                  contextKey={`${activeTab}-${primaryView}-${mobilePageSheetOpen ? "pages" : "notes"}`}
                />
              )}
            </div>
          )}

          {activeTab === "calendar" && primaryView === "calendar" && (
            <div
              className="Agenda-notes-shell mobile-shell mobile-calendar-view-shell"
              onTouchStart={handleMobileTouchStart}
              onTouchEnd={handleMobileTouchEnd}
            >
              <CalendarView {...calendarViewProps} />
            </div>
          )}

          {activeTab === "pages" && (
            <div
              className="pages-shell"
              onTouchStart={handlePagesShellTouchStart}
              onTouchMove={handlePagesShellTouchMove}
              onTouchEnd={handlePagesShellTouchEnd}
            >
              <MobilePagesTopbar
                selectedPageTitle={selectedPageTitle}
                onBackToNotes={onOpenNotesTab}
                onOpenPageSheet={openMobilePageSheet}
              />
              <PagesView {...pagesViewProps} />
              <aside className="pages-backlog">
                <h2 className="pages-backlog-title">Pendências</h2>
                <div className="pages-backlog-list">
                  {backlogList}
                </div>
              </aside>
              {!pagesViewProps.selectedPage && (
                <button className="pages-mobile-fab-add" onClick={() => { void onAddPage(); }} aria-label="Nova página">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="12" y1="5" x2="12" y2="19" />
                    <line x1="5" y1="12" x2="19" y2="12" />
                  </svg>
                </button>
              )}
            </div>
          )}

          {activeTab === "projects" && (
            <div className="pages-shell projects-shell-mobile">
              <MobileProjectsTopbar
                selectedProjectName={projectsViewProps.selectedProject?.name ?? null}
                onBackToProjects={() => projectsViewProps.onSelectProject(null)}
                onBackToNotes={onOpenNotesTab}
                onAddProject={() => {
                  void projectsViewProps.onAddProject();
                }}
              />
              <ProjectsView {...projectsViewProps} isMobile />
            </div>
          )}
        </main>

        <SurfaceHost {...surfaceHostProps} />
      </div>
    </>
  );
}
