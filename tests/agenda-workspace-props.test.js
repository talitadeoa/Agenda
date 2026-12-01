import test from "node:test";
import assert from "node:assert/strict";

import {
  createDesktopWorkspaceProps,
  createMobileWorkspaceProps,
} from "../app/routes/agenda/workspaceProps.ts";
import { createAgendaDerivedCollections } from "../app/routes/agenda/agendaDerivedCollections.ts";

function noop() {}

test("createDesktopWorkspaceProps maps shell state and sidebar callbacks", () => {
  const backlogSidebarProps = {
    backlog: [{ id: "b1", text: "x", completed: false }],
    onUpdateBacklog: noop,
    onMoveToNotes: noop,
    onAddBacklogItem: noop,
    onRemoveBacklogItem: noop,
    checkboxStyle: "minimal",
    focusedBacklogId: "b1",
    onFocused: noop,
    width: 320,
  };

  const props = createDesktopWorkspaceProps({
    showHeader: true,
    autoHideHeader: true,
    headerProps: { activeTab: "calendar" },
    isPagesMode: false,
    activeTab: "calendar",
    primaryView: "notes",
    calendarMode: "classic",
    leftPanel: { width: 300 },
    rightPanel: { width: 320 },
    showResizeDividers: true,
    calendarContent: "calendar",
    notesContent: "notes",
    calendarViewProps: { id: "cal" },
    pagesViewProps: { id: "pages" },
    backlogList: "backlog",
    onBacklogAreaClick: noop,
    backlogSidebarProps,
  });

  assert.equal(props.showHeader, true);
  assert.equal(props.autoHideHeader, true);
  assert.equal(props.activeTab, "calendar");
  assert.equal(props.primaryView, "notes");
  assert.equal(props.backlogSidebarProps, backlogSidebarProps);
  assert.equal(props.onBacklogAreaClick, noop);
});

test("createMobileWorkspaceProps composes mobile shell props and applies page title fallback", () => {
  const calendarViewBaseProps = { id: "cal-base" };

  const propsWithFallback = createMobileWorkspaceProps({
    selectedDate: new Date("2026-02-25T10:00:00.000Z"),
    navigateDays: noop,
    navigateToDate: noop,
    goToToday: noop,
    calendarMode: "lunar",
    setCalendarMode: noop,
    dateHasNotes: noop,
    lunarData: {},
    onOpenRoutines: noop,
    filteredBacklog: [],
    handleUpdateBacklog: noop,
    moveBacklogToNotes: noop,
    addBacklogItem: noop,
    removeBacklogItem: noop,
    focusedBacklogId: null,
    setFocusedBacklogId: noop,
    handleBacklogAreaClick: noop,
    addNote: noop,
    activeTab: "pages",
    primaryView: "calendar",
    notesContent: "notes",
    backlogList: "backlog",
    calendarViewBaseProps,
    pagesViewProps: { id: "pages-mobile" },
    onOpenNotesTab: noop,
    onAddPage: noop,
    onSelectPage: noop,
    selectedPageTitle: null,
  });

  assert.equal(propsWithFallback.selectedPageTitle, "Selecionar página");
  assert.equal(propsWithFallback.activeTab, "pages");
  assert.equal(propsWithFallback.primaryView, "calendar");
  assert.equal(propsWithFallback.pagesViewProps.id, "pages-mobile");
  assert.equal(propsWithFallback.goToToday, noop);
  assert.equal(propsWithFallback.calendarViewProps.id, "cal-base");
  assert.equal(propsWithFallback.calendarViewProps.showBacklogCard, false);

  const propsWithTitle = createMobileWorkspaceProps({
    ...propsWithFallback,
    selectedPageTitle: "Minha Página",
    calendarViewBaseProps,
  });

  assert.equal(propsWithTitle.selectedPageTitle, "Minha Página");
});

test("createAgendaDerivedCollections computes filtered lists and progress for search query", () => {
  const noteA = { id: "n1" };
  const noteB = { id: "n2" };
  const backlogA = { id: "b1" };

  let seenNotesQuery = null;
  let seenBacklogQuery = null;

  const result = createAgendaDerivedCollections({
    searchQuery: "moon",
    filterNotes(query) {
      seenNotesQuery = query;
      return [noteA, noteB];
    },
    filterBacklog(query) {
      seenBacklogQuery = query;
      return [backlogA];
    },
    getProgress() {
      return { completedCount: 3, totalCheckboxes: 5 };
    },
  });

  assert.equal(seenNotesQuery, "moon");
  assert.equal(seenBacklogQuery, "moon");
  assert.deepEqual(result.filteredNotes, [noteA, noteB]);
  assert.deepEqual(result.filteredBacklog, [backlogA]);
  assert.equal(result.completedCount, 3);
  assert.equal(result.totalCheckboxes, 5);
});

test("createMobileWorkspaceProps abre o mobile na visao de dia, sem herdar a semana do desktop", () => {
  // Bug: abrir o app no desktop na visão de SEMANA e depois reduzir a janela
  // (ou abrir no celular com o mesmo perfil) fazia o mobile herdar
  // `calendarRange: "week"`, renderizando a grade semanal espremida em 390px:
  // cabeçalho quebrando em 3 linhas, botões sobrepostos e texto vertical.
  const baseProps = {
    selectedDate: new Date("2026-11-30T12:00:00.000Z"),
    navigateDays: noop,
    navigateToDate: noop,
    goToToday: noop,
    calendarMode: "classic",
    setCalendarMode: noop,
    dateHasNotes: noop,
    lunarData: {},
    onOpenRoutines: noop,
    filteredBacklog: [],
    handleUpdateBacklog: noop,
    moveBacklogToNotes: noop,
    addBacklogItem: noop,
    removeBacklogItem: noop,
    focusedBacklogId: null,
    setFocusedBacklogId: noop,
    handleBacklogAreaClick: noop,
    addNote: noop,
    activeTab: "calendar",
    primaryView: "calendar",
    notesContent: "notes",
    backlogList: "backlog",
    pagesViewProps: { id: "pages-mobile" },
    onOpenNotesTab: noop,
    onAddPage: noop,
    onSelectPage: noop,
    selectedPageTitle: null,
  };

  const props = createMobileWorkspaceProps({
    ...baseProps,
    calendarViewBaseProps: { id: "cal-base" },
    // Estado vindo do desktop, que estava em "/2026-11-30" na visão de semana.
    calendarWeekProps: {
      calendarRange: "week",
      onCalendarRangeChange: noop,
      weekDates: ["2026-11-30"],
      weekNotesByDate: {},
    },
  });

  assert.equal(
    props.calendarViewProps.calendarRange,
    "month",
    "o mobile deve começar no dia, não na semana herdada do desktop",
  );
  assert.equal(
    props.calendarViewProps.onCalendarRangeChange,
    undefined,
    "sem callback de escala o CalendarView não liga alternância de semana/mês",
  );
  // `weekDates` pode continuar indo para a folha da semana; o que não pode é
  // a escala (`calendarRange`) do desktop decidir a tela do celular.
  assert.equal(props.calendarViewProps.includeRoutinePreviews, true);
});
