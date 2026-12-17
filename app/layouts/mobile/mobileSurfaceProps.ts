import type {
  PointerEvent as ReactPointerEvent,
  ReactNode,
} from "react";
import type { BacklogItem, CheckboxStyle, NoteBlock, Routine } from "@shared/types";
import type { UpcomingWindow } from "@shared/utils/dateUtils";
import type { InteractionSurface } from "@features/interaction";
import type { MobileWeekLayout } from "@features/mobile/store";
import type { SurfaceHostProps } from "./SurfaceHost";

/**
 * Escala que o mobile deve mostrar no `CalendarView`.
 *
 * O `primaryView` é salvo em `Agenda_ui_settings` e é compartilhado entre
 * desktop e celular. No desktop existe navegação para alternar entre notas e
 * calendário; no mobile não existe — a tela do dia é o ponto de entrada e a
 * semana/calendário são folhas. Herdar `"calendar"` travava o celular numa
 * visão sem caminho de volta.
 */
export function resolveMobilePrimaryView(
  storedPrimaryView: "notes" | "calendar" | undefined,
): "notes" {
  void storedPrimaryView;
  return "notes";
}

interface ResolveActiveMobileSurfaceParams {
  isMobileMenuOpen: boolean;
  mobileWeekOpen: boolean;
  mobileCalendarOpen: boolean;
  mobileBacklogOpen: boolean;
  mobilePageSheetOpen: boolean;
}

export function resolveActiveMobileSurface({
  isMobileMenuOpen,
  mobileWeekOpen,
  mobileCalendarOpen,
  mobileBacklogOpen,
  mobilePageSheetOpen,
}: ResolveActiveMobileSurfaceParams) {
  if (isMobileMenuOpen) return "menu";
  if (mobileWeekOpen) return "week";
  if (mobileCalendarOpen) return "calendar";
  if (mobileBacklogOpen) return "backlog";
  if (mobilePageSheetOpen) return "pages";
  return null;
}

/**
 * Próximo formato da semana. A semana mobile tem duas visualizações: a grade de
 * horários (aberta pelo toque na data) e a lista de dias (ícone ao lado do
 * calendário). O botão da folha alterna entre elas sem fechar a superfície.
 */
export function toggleMobileWeekLayout(layout: MobileWeekLayout): MobileWeekLayout {
  return layout === "time-blocking" ? "list" : "time-blocking";
}

interface CreateMobileSurfaceHostPropsParams {
  onOpenRoutines: () => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  mobileCalendarOpen: boolean;
  mobileWeekOpen: boolean;
  /** Formato atual da semana mobile (grade de horários ou lista). */
  mobileWeekLayout: MobileWeekLayout;
  onToggleMobileWeekLayout: () => void;
  weekNotesByDate: Record<string, NoteBlock[]>;
  /** Notas da grade (com prévias de rotina) para o Time blocking mobile. */
  weekBlockNotesByDate?: Record<string, NoteBlock[]>;
  weekNotesLoading: boolean;
  weekUpcoming: UpcomingWindow;
  weekFocusedNoteId: string | null;
  showMoonPhase: boolean;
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
      projectId?: string;
    },
  ) => Promise<string | null>;
  onUpdateWeekNote: (
    dateStr: string,
    noteId: string,
    updates: Partial<NoteBlock>,
  ) => void;
  onRemoveWeekNote: (dateStr: string, noteId: string) => void;
  onMoveWeekNoteToBacklog: (dateStr: string, noteId: string) => void;
  /** Time blocking: move/redimensiona um bloco (pode trocar de dia). */
  onMoveWeekNoteSchedule?: (
    fromDate: string,
    noteId: string,
    target: { date: string; startTime: string; endTime: string },
  ) => void;
  onScheduleRoutine?: (
    routineId: string,
    schedule: { startTime?: string; endTime?: string; date?: string },
  ) => void;
  onUpdateRoutineText?: (routineId: string, text: string) => void;
  /** Edita a rotina inteira pelo menu completo do bloco. */
  onUpdateRoutine?: (routineId: string, updates: Partial<Routine>) => void;
  /** Exclui a rotina de um bloco (e as ocorrências dela). */
  onRemoveRoutine?: (routineId: string) => void;
  /** Cria subtarefa do dia a partir do bloco. */
  onCreateSubtask?: (dateStr: string, parentId: string, text: string) => void;
  onAddRoutine?: (text: string, initial: Partial<Routine>) => void;
  /** Dias da grade (semana da data selecionada). */
  weekDates: string[];
  weekBacklogItems: BacklogItem[];
  onOpenBacklogForDate: (dateStr: string) => void;
  backlogTargetDate: Date | null;
  onNavigateFromWeek: (date: Date) => void;
  /** Navega mantendo a folha da semana aberta (swipe dia a dia / setas). */
  onNavigateDaysInWeek: (date: Date) => void;
  openMobileCalendar: () => void;
  closeMobileWeek: () => void;
  checkboxStyle: CheckboxStyle;
  selectedDate: Date;
  mobileBacklogOpen: boolean;
  calendarMode: "classic" | "lunar";
  onGoToToday: () => void;
  onToggleCalendarMode: () => void;
  onCalendarSwipePrevious: () => void;
  onCalendarSwipeNext: () => void;
  closeMobileCalendar: () => void;
  mobileCalendarContent: ReactNode;
  mobileBacklogHeight: string;
  closeMobileBacklog: () => void;
  onBacklogHandlePointerDown: (e: ReactPointerEvent) => void;
  onAddBacklogItem: () => void;
  backlogSurfaceContent: ReactNode;
  closeMobilePageSheet: () => void;
  onOpenNotesTab: () => void;
  onSelectPage: (pageId: string | null) => void;
  activeTab: "calendar" | "pages" | "projects";
  /** Superfície por trás do backlog (mantém a folha visível sob ele). */
  surfaceBehindBacklog?: InteractionSurface;
}

export function createMobileSurfaceHostProps({
  onOpenRoutines,
  searchQuery,
  onSearchChange,
  mobileCalendarOpen,
  mobileWeekOpen,
  mobileWeekLayout,
  onToggleMobileWeekLayout,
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
  onMoveWeekNoteSchedule,
  onScheduleRoutine,
  onUpdateRoutineText,
  onUpdateRoutine,
  onRemoveRoutine,
  onCreateSubtask,
  onAddRoutine,
  weekDates,
  weekBacklogItems,
  onOpenBacklogForDate,
  backlogTargetDate,
  onNavigateFromWeek,
  onNavigateDaysInWeek,
  openMobileCalendar,
  closeMobileWeek,
  checkboxStyle,
  selectedDate,
  mobileBacklogOpen,
  calendarMode,
  onGoToToday,
  onToggleCalendarMode,
  onCalendarSwipePrevious,
  onCalendarSwipeNext,
  closeMobileCalendar,
  mobileCalendarContent,
  mobileBacklogHeight,
  closeMobileBacklog,
  onBacklogHandlePointerDown,
  onAddBacklogItem,
  backlogSurfaceContent,
  closeMobilePageSheet,
  onOpenNotesTab,
  onSelectPage,
  activeTab,
}: CreateMobileSurfaceHostPropsParams): SurfaceHostProps {
  return {
    drawerActions: {
      onOpenRoutines,
      searchQuery,
      onSearchChange,
    },
    calendar: {
      isOpen: mobileCalendarOpen,
      selectedDate,
      hasBacklogAbove: mobileBacklogOpen,
      calendarMode,
      onGoToToday,
      onToggleCalendarMode,
      onSwipePrevious: onCalendarSwipePrevious,
      onSwipeNext: onCalendarSwipeNext,
      onClose: closeMobileCalendar,
      children: mobileCalendarContent,
    },
    week: {
      isOpen: mobileWeekOpen,
      layout: mobileWeekLayout,
      onToggleLayout: onToggleMobileWeekLayout,
      selectedDate,
      upcoming: weekUpcoming,
      notesByDate: weekNotesByDate,
      blockNotesByDate: weekBlockNotesByDate,
      loading: weekNotesLoading,
      showMoonPhase,
      weekFocusedNoteId,
      onWeekNoteFocused,
      onAddWeekNote,
      onUpdateWeekNote,
      onRemoveWeekNote,
      onMoveWeekNoteToBacklog,
      backlogItems: weekBacklogItems,
      onOpenBacklogForDate,
      onNavigateToDate: onNavigateFromWeek,
      onNavigateDaysInWeek,
      onOpenCalendar: openMobileCalendar,
      onClose: closeMobileWeek,
      checkboxStyle,
      weekDates,
      onGoToToday,
      onMoveWeekNoteSchedule,
      onScheduleRoutine,
      onUpdateRoutineText,
      onUpdateRoutine,
      onRemoveRoutine,
      onCreateSubtask,
      onAddRoutine,
    },
    backlog: {
      height: mobileBacklogHeight,
      onClose: closeMobileBacklog,
      onHandlePointerDown: onBacklogHandlePointerDown,
      onAddItem: onAddBacklogItem,
      targetDate: backlogTargetDate ?? selectedDate,
      children: backlogSurfaceContent,
    },
    pages: {
      searchQuery,
      onSearchChange,
      onBack: () => {
        closeMobilePageSheet();
        onOpenNotesTab();
      },
      onSelectPageFromSheet: (pageId: string) => {
        onSelectPage(pageId);
        if (activeTab === "pages") closeMobilePageSheet();
      },
    },
  };
}
