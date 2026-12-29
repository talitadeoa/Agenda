import test from "node:test";
import assert from "node:assert/strict";

import { read } from "./helpers/source.js";
import {
  createMobileSurfaceHostProps,
  resolveActiveMobileSurface,
  resolveMobilePrimaryView,
  toggleMobileWeekLayout,
} from "../app/layouts/mobile/mobileSurfaceProps.ts";

test("resolveActiveMobileSurface prioritizes menu, week, calendar, backlog and pages", () => {
  assert.equal(
    resolveActiveMobileSurface({
      isMobileMenuOpen: true,
      mobileWeekOpen: true,
      mobileCalendarOpen: true,
      mobileBacklogOpen: true,
      mobilePageSheetOpen: true,
    }),
    "menu",
  );

  assert.equal(
    resolveActiveMobileSurface({
      isMobileMenuOpen: false,
      mobileWeekOpen: true,
      mobileCalendarOpen: true,
      mobileBacklogOpen: true,
      mobilePageSheetOpen: true,
    }),
    "week",
  );

  assert.equal(
    resolveActiveMobileSurface({
      isMobileMenuOpen: false,
      mobileWeekOpen: false,
      mobileCalendarOpen: true,
      mobileBacklogOpen: true,
      mobilePageSheetOpen: true,
    }),
    "calendar",
  );

  assert.equal(
    resolveActiveMobileSurface({
      isMobileMenuOpen: false,
      mobileWeekOpen: false,
      mobileCalendarOpen: false,
      mobileBacklogOpen: true,
      mobilePageSheetOpen: true,
    }),
    "backlog",
  );

  assert.equal(
    resolveActiveMobileSurface({
      isMobileMenuOpen: false,
      mobileWeekOpen: false,
      mobileCalendarOpen: false,
      mobileBacklogOpen: false,
      mobilePageSheetOpen: true,
    }),
    "pages",
  );

  assert.equal(
    resolveActiveMobileSurface({
      isMobileMenuOpen: false,
      mobileWeekOpen: false,
      mobileCalendarOpen: false,
      mobileBacklogOpen: false,
      mobilePageSheetOpen: false,
    }),
    null,
  );
});

test("createMobileSurfaceHostProps wires pages sheet callbacks and forwards surface params", () => {
  const calls = [];
  const onOpenNotesTab = () => calls.push("openNotesTab");
  const closeMobilePageSheet = () => calls.push("closePageSheet");
  const onSelectPage = (pageId) => calls.push(`select:${pageId}`);

  const onOpenRoutines = () => {};
  const onGoToToday = () => {};
  const onToggleCalendarMode = () => {};
  const onCalendarSwipePrevious = () => {};
  const onCalendarSwipeNext = () => {};
  const closeMobileCalendar = () => {};
  const closeMobileBacklog = () => {};
  const onBacklogHandlePointerDown = () => {};
  const onBacklogAreaClick = () => {};

  const selectedDate = new Date("2026-02-26T10:00:00.000Z");
  const mobileCalendarContent = "calendar";
  const backlogSurfaceContent = "backlog";
  const weekNotesByDate = { "2026-02-26": [] };
  const onToggleWeekNoteCompletion = () => {};
  const weekBacklogItems = [{ id: "backlog-1", text: "Pendência", completed: false }];
  const onOpenBacklogForDate = () => {};
  const onNavigateFromWeek = () => {};
  const onNavigateDaysInWeek = () => calls.push("navigateDaysInWeek");
  const openMobileCalendar = () => {};
  const closeMobileWeek = () => {};
  const onToggleMobileWeekLayout = () => calls.push("toggleWeekLayout");
  const onMoveWeekNoteSchedule = () => {};
  const onScheduleRoutine = () => {};
  const onUpdateRoutineText = () => {};
  const onAddRoutine = () => {};
  const weekDates = ["2026-02-23", "2026-02-24", "2026-02-25", "2026-02-26", "2026-02-27", "2026-02-28", "2026-03-01"];

  const buildHostProps = (activeTab) => createMobileSurfaceHostProps({
    onOpenRoutines,
    mobileCalendarOpen: true,
    mobileWeekOpen: true,
    mobileWeekLayout: "time-blocking",
    onToggleMobileWeekLayout,
    weekNotesByDate,
    weekNotesLoading: false,
    onToggleWeekNoteCompletion,
    weekBacklogItems,
    onOpenBacklogForDate,
    backlogTargetDate: null,
    onNavigateFromWeek,
    onNavigateDaysInWeek,
    openMobileCalendar,
    closeMobileWeek,
    weekDates,
    onMoveWeekNoteSchedule,
    onScheduleRoutine,
    onUpdateRoutineText,
    onAddRoutine,
    checkboxStyle: "minimal",
    selectedDate,
    mobileBacklogOpen: false,
    calendarMode: "classic",
    onGoToToday,
    onToggleCalendarMode,
    onCalendarSwipePrevious,
    onCalendarSwipeNext,
    closeMobileCalendar,
    mobileCalendarContent,
    mobileBacklogHeight: "62dvh",
    closeMobileBacklog,
    onBacklogHandlePointerDown,
    onBacklogAreaClick,
    backlogSurfaceContent,
    closeMobilePageSheet,
    onOpenNotesTab,
    onSelectPage,
    activeTab,
  });

  const hostProps = buildHostProps("calendar");

  assert.equal(hostProps.drawerActions.onOpenRoutines, onOpenRoutines);
  assert.equal(hostProps.calendar.isOpen, true);
  assert.equal(hostProps.calendar.selectedDate, selectedDate);
  assert.equal(hostProps.calendar.onGoToToday, onGoToToday);
  assert.equal(hostProps.calendar.onSwipePrevious, onCalendarSwipePrevious);
  assert.equal(hostProps.calendar.onSwipeNext, onCalendarSwipeNext);
  assert.equal(hostProps.calendar.children, mobileCalendarContent);
  assert.equal(hostProps.week.isOpen, true);
  assert.equal(hostProps.week.layout, "time-blocking");
  assert.equal(hostProps.week.weekDates, weekDates);
  assert.equal(hostProps.week.onToggleLayout, onToggleMobileWeekLayout);
  assert.equal(hostProps.week.onMoveWeekNoteSchedule, onMoveWeekNoteSchedule);
  assert.equal(hostProps.week.onScheduleRoutine, onScheduleRoutine);
  assert.equal(hostProps.week.notesByDate, weekNotesByDate);
  assert.equal(hostProps.week.backlogItems, weekBacklogItems);
  assert.equal(hostProps.week.onOpenBacklogForDate, onOpenBacklogForDate);
  assert.equal(hostProps.week.onNavigateDaysInWeek, onNavigateDaysInWeek);
  assert.equal(hostProps.backlog.targetDate, selectedDate);
  assert.equal(hostProps.week.onOpenCalendar, openMobileCalendar);
  assert.equal(hostProps.week.onClose, closeMobileWeek);
  assert.equal(hostProps.backlog.height, "62dvh");
  assert.equal(hostProps.backlog.children, backlogSurfaceContent);

  hostProps.pages.onBack?.();
  assert.deepEqual(calls, ["closePageSheet", "openNotesTab"]);

  calls.length = 0;
  hostProps.pages.onSelectPageFromSheet("page-1");
  // Vindo das notas a folha continua aberta até a rota de páginas montar,
  // senão as notas aparecem por um instante antes da navegação.
  assert.deepEqual(calls, ["select:page-1"]);

  calls.length = 0;
  buildHostProps("pages").pages.onSelectPageFromSheet("page-1");
  assert.deepEqual(calls, ["select:page-1", "closePageSheet"]);
});

test("toggleMobileWeekLayout alternates between the time blocking grid and the day list", () => {
  assert.equal(toggleMobileWeekLayout("time-blocking"), "list");
  assert.equal(toggleMobileWeekLayout("list"), "time-blocking");
});

test("createMobileSurfaceHostProps forwards the week layout and the grid notes", () => {
  const blockNotesByDate = { "2026-02-26": [] };

  const hostProps = createMobileSurfaceHostProps({
    onOpenRoutines: () => {},
    searchQuery: "",
    onSearchChange: () => {},
    mobileCalendarOpen: false,
    mobileWeekOpen: true,
    mobileWeekLayout: "list",
    onToggleMobileWeekLayout: () => {},
    weekNotesByDate: { "2026-02-26": [] },
    weekBlockNotesByDate: blockNotesByDate,
    weekNotesLoading: false,
    weekUpcoming: { currentDates: [], months: [], allDates: [] },
    weekFocusedNoteId: null,
    showMoonPhase: false,
    onWeekNoteFocused: () => {},
    onAddWeekNote: async () => null,
    onUpdateWeekNote: () => {},
    onRemoveWeekNote: () => {},
    onMoveWeekNoteToBacklog: () => {},
    weekDates: ["2026-02-26"],
    weekBacklogItems: [],
    onOpenBacklogForDate: () => {},
    backlogTargetDate: null,
    onNavigateFromWeek: () => {},
    onNavigateDaysInWeek: () => {},
    openMobileCalendar: () => {},
    closeMobileWeek: () => {},
    checkboxStyle: "minimal",
    selectedDate: new Date("2026-02-26T12:00:00.000Z"),
    mobileBacklogOpen: false,
    calendarMode: "classic",
    onGoToToday: () => {},
    onToggleCalendarMode: () => {},
    onCalendarSwipePrevious: () => {},
    onCalendarSwipeNext: () => {},
    closeMobileCalendar: () => {},
    mobileCalendarContent: null,
    mobileBacklogHeight: "50dvh",
    closeMobileBacklog: () => {},
    onBacklogHandlePointerDown: () => {},
    onAddBacklogItem: () => {},
    backlogSurfaceContent: null,
    closeMobilePageSheet: () => {},
    onOpenNotesTab: () => {},
    onSelectPage: () => {},
    activeTab: "calendar",
  });

  assert.equal(hostProps.week.layout, "list");
  assert.equal(hostProps.week.blockNotesByDate, blockNotesByDate);
  assert.equal(hostProps.week.onGoToToday !== undefined, true);
});

test("resolveMobilePrimaryView abre o app no dia mesmo com 'calendar' salvo pelo desktop", () => {
  // O mobile não tem navegação para trocar `primaryView`. Se o desktop salvou
  // `primaryView: "calendar"` (visão de calendário), o celular abria travado
  // nela, sem caminho de volta para as notas do dia.
  assert.equal(resolveMobilePrimaryView("calendar"), "notes");
  assert.equal(resolveMobilePrimaryView("notes"), "notes");
});

test("card de Calendário do painel abre a semana no time blocking no mobile", () => {
  const painel = read("app/routes/painel/PainelView.tsx");
  const calendar = read("app/routes/painel/PanelWeekCalendar.tsx");
  const controller = read("app/routes/agenda/useAgendaController.ts");

  assert.match(
    painel,
    /state: \{ openWeekLayout: "time-blocking" \}/,
    "o painel deve abrir a semana no time blocking",
  );
  assert.equal(
    painel.includes('openWeekLayout: "list"'),
    false,
    "o card do calendário não deve abrir a semana em lista",
  );
  assert.match(painel, /onOpenWeek=\{openWeekFromPanel\}/);
  assert.match(calendar, /onTitleClick=\{onOpenWeek\}/);

  // O controller aceita os dois formatos e aplica o layout pedido antes de
  // abrir a folha da semana.
  assert.match(controller, /openWeekLayout\?: MobileWeekLayout/);
  assert.match(controller, /mobile\.setMobileWeekLayout\(openWeekLayout\)/);
  assert.match(controller, /mobile\.openMobileWeek\(\)/);
});
