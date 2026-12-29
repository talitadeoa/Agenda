import test from "node:test";
import assert from "node:assert/strict";

import { buildAgendaPanels } from "../app/routes/agenda/agendaPanels.ts";
import {
  buildAgendaLayoutClasses,
  buildBacklogSwipeResetKey,
  shouldShowMobileAgendaShell,
  shouldShowResizeDividers,
} from "../app/routes/agenda/layout.ts";
import { createAgendaControllerOutput } from "../app/routes/agenda/agendaControllerOutput.ts";
import {
  createAgendaLayoutState,
  createAgendaModalProps,
} from "../app/routes/agenda/useAgendaViewAssembly.ts";
import {
  createCalendarViewBaseProps,
  createDesktopCalendarViewProps,
  createMobilePagesViewProps,
  createPagesViewBaseProps,
  createSharedNavProps,
} from "../app/routes/agenda/viewProps.ts";
import {
  AGENDA_VIEW_MODES,
  resolveActiveMode,
  selectionForMode,
} from "../app/components/AgendaViewSwitcher/mode.ts";
import {
  createDesktopWorkspaceProps,
  createMobileWorkspaceProps,
} from "../app/routes/agenda/workspaceProps.ts";
import { createAgendaDerivedCollections } from "../app/routes/agenda/agendaDerivedCollections.ts";
import {
  buildBacklogToNoteMove,
  buildBacklogToProjectMove,
  buildNoteToBacklogMove,
  buildPageToBacklogDrafts,
  buildProjectTaskToNoteDraft,
  findScheduledNoteForTask,
  shouldTrackCompletionTransition,
} from "../app/routes/agenda/application/use-cases/taskTransferUseCases.ts";
import {
  areAllRoutineTasksCompleted,
  partitionNotesByRoutine,
  removeRoutineLinkedNotes,
  updateRoutineLinkedNoteText,
} from "../app/routes/agenda/application/use-cases/routineNotesUseCases.ts";
import { lunationNoteId } from "../app/shared/utils/lunarUtils.ts";
import { testGroup } from "./helpers/test.js";

function noop() {}

testGroup("agenda-routes: buildAgendaLayoutClasses includes mode/orientation/platform markers (+2)", [
  ["buildAgendaLayoutClasses includes mode/orientation/platform markers", () => {
  assert.equal(
    buildAgendaLayoutClasses({
      isPagesMode: false,
      isVerticalLayout: false,
      isMobile: false,
    }),
    "layout layout-desktop",
  );

  assert.equal(
    buildAgendaLayoutClasses({
      isPagesMode: true,
      isVerticalLayout: true,
      isMobile: true,
    }),
    "layout pages-mode layout-vertical layout-mobile",
  );
}],
  ["shouldShowMobileAgendaShell only for mobile calendar notes surface", () => {
  assert.equal(shouldShowMobileAgendaShell({ isMobile: false, activeTab: "calendar", primaryView: "notes" }), false);
  assert.equal(shouldShowMobileAgendaShell({ isMobile: true, activeTab: "pages", primaryView: "notes" }), false);
  assert.equal(shouldShowMobileAgendaShell({ isMobile: true, activeTab: "calendar", primaryView: "calendar" }), false);
  assert.equal(shouldShowMobileAgendaShell({ isMobile: true, activeTab: "calendar", primaryView: "notes" }), true);
}],
  ["shouldShowResizeDividers only for desktop calendar notes view", () => {
  assert.equal(shouldShowResizeDividers({ isMobile: true, activeTab: "calendar", primaryView: "notes" }), false);
  assert.equal(shouldShowResizeDividers({ isMobile: false, activeTab: "pages", primaryView: "notes" }), false);
  assert.equal(shouldShowResizeDividers({ isMobile: false, activeTab: "calendar", primaryView: "calendar" }), false);
  assert.equal(shouldShowResizeDividers({ isMobile: false, activeTab: "calendar", primaryView: "notes" }), true);
}],
]);

testGroup("agenda-routes: buildBacklogSwipeResetKey is deterministic (+2)", [
  ["buildBacklogSwipeResetKey is deterministic", () => {
  assert.equal(buildBacklogSwipeResetKey("calendar", "notes", true), "calendar-notes-backlog-open");
  assert.equal(buildBacklogSwipeResetKey("pages", "calendar", false), "pages-calendar-backlog-closed");
}],
  ["buildAgendaPanels delegates each panel to its renderer with matching props", () => {
  const calls = [];

  const calendarProps = { mode: "classic" };
  const notesProps = { mode: "notes" };
  const backlogProps = { mode: "backlog" };

  const renderCalendar = (props) => {
    calls.push(["calendar", props]);
    return { kind: "calendar-node", props };
  };
  const renderNotes = (props) => {
    calls.push(["notes", props]);
    return { kind: "notes-node", props };
  };
  const renderBacklog = (props) => {
    calls.push(["backlog", props]);
    return { kind: "backlog-node", props };
  };

  const panels = buildAgendaPanels({
    calendarProps,
    notesProps,
    backlogProps,
    renderCalendar,
    renderNotes,
    renderBacklog,
  });

  assert.deepEqual(calls, [
    ["calendar", calendarProps],
    ["notes", notesProps],
    ["backlog", backlogProps],
  ]);

  assert.deepEqual(panels, {
    calendarContent: { kind: "calendar-node", props: calendarProps },
    notesContent: { kind: "notes-node", props: notesProps },
    backlogList: { kind: "backlog-node", props: backlogProps },
  });
}],
  ["createAgendaControllerOutput builds view model with derived showVerticalNav", () => {
  const sharedNavProps = { activeTab: "calendar" };
  const desktopWorkspaceProps = { id: "desktop" };
  const mobileWorkspaceProps = { id: "mobile" };
  const routinesModalProps = { variant: "modal" };

  const output = createAgendaControllerOutput({
    layoutClasses: "layout layout-desktop",
    isVerticalLayout: true,
    autoHideBar: true,
    sharedNavProps,
    isMobile: false,
    desktopWorkspaceProps,
    mobileWorkspaceProps,
    celebrationTrigger: 3,
    celebrationLabel: "Dia concluído!",
    showRoutinesModal: true,
    routinesModalProps,
  });

  assert.equal(output.showVerticalNav, true);
  assert.equal(output.autoHideBar, true);
  assert.equal(output.layoutClasses, "layout layout-desktop");
  assert.equal(output.isMobile, false);
  assert.equal(output.sharedNavProps, sharedNavProps);
  assert.equal(output.desktopWorkspaceProps, desktopWorkspaceProps);
  assert.equal(output.mobileWorkspaceProps, mobileWorkspaceProps);
  assert.equal(output.celebrationTrigger, 3);
  assert.equal(output.celebrationLabel, "Dia concluído!");
  assert.equal(output.showRoutinesModal, true);
  assert.equal(output.routinesModalProps, routinesModalProps);
}],
]);

testGroup("agenda-routes: createAgendaControllerOutput disables vertical nav when layout is not vertical (+2)", [
  ["createAgendaControllerOutput disables vertical nav when layout is not vertical", () => {
  const output = createAgendaControllerOutput({
    layoutClasses: "layout",
    isVerticalLayout: false,
    autoHideBar: false,
    sharedNavProps: {},
    isMobile: true,
    desktopWorkspaceProps: {},
    mobileWorkspaceProps: {},
    celebrationTrigger: 0,
    celebrationLabel: null,
    showRoutinesModal: false,
    routinesModalProps: {},
  });

  assert.equal(output.showVerticalNav, false);
  assert.equal(output.autoHideBar, false);
}],
  ["createAgendaLayoutState derives surface visibility and layout classes", () => {
  const mobileNotes = createAgendaLayoutState({
    activeTab: "calendar",
    primaryView: "notes",
    isMobile: true,
  });
  assert.equal(mobileNotes.isPagesMode, false);
  assert.equal(mobileNotes.isVerticalLayout, false);
  assert.equal(mobileNotes.showMobileAgendaShell, true);
  assert.equal(mobileNotes.showResizeDividers, false);
  assert.equal(mobileNotes.layoutClasses, "layout layout-mobile");

  const desktopNotes = createAgendaLayoutState({
    activeTab: "calendar",
    primaryView: "notes",
    isMobile: false,
  });
  assert.equal(desktopNotes.isVerticalLayout, true);
  assert.equal(desktopNotes.showMobileAgendaShell, false);
  assert.equal(desktopNotes.showResizeDividers, true);
  assert.equal(
    desktopNotes.layoutClasses,
    "layout layout-vertical layout-desktop",
  );
}],
  ["createAgendaModalProps maps handlers and chooses variant by platform", () => {
  let closedRoutines = 0;

  const desktop = createAgendaModalProps({
    isMobile: false,
    routines: [{ id: "r1" }],
    onAddRoutine: () => "add-routine",
    onRemoveRoutine: () => "remove-routine",
    onUpdateRoutine: () => "update-routine",
    onCloseRoutines: () => {
      closedRoutines += 1;
    },
  });

  assert.equal(desktop.variant, "modal");
  assert.deepEqual(desktop.routines, [{ id: "r1" }]);
  desktop.onClose();
  assert.equal(closedRoutines, 1);

  const mobile = createAgendaModalProps({
    isMobile: true,
    routines: [],
    onAddRoutine: () => undefined,
    onRemoveRoutine: () => undefined,
    onUpdateRoutine: () => undefined,
    onCloseRoutines: () => undefined,
  });

  assert.equal(mobile.variant, "screen");
}],
]);

testGroup("agenda-routes: createSharedNavProps maps values (+2)", [
  ["createSharedNavProps maps values", () => {
  const onTabChange = noop;
  const onSearchChange = noop;
  const onOpenRoutines = noop;

  const props = createSharedNavProps({
    activeTab: "calendar",
    onTabChange,
    currentTime: new Date("2026-02-25T10:00:00.000Z"),
    searchQuery: "abc",
    onSearchChange,
    onOpenRoutines,
  });

  assert.equal(props.activeTab, "calendar");
  assert.equal(props.onTabChange, onTabChange);
  assert.equal(props.searchQuery, "abc");
  assert.equal(props.onSearchChange, onSearchChange);
  assert.equal(props.onOpenRoutines, onOpenRoutines);
}],
  ["createCalendarViewBaseProps maps calendar view dependencies", () => {
  const selectedDate = new Date("2026-02-25T10:00:00.000Z");
  const notes = [{ id: "n1", text: "A", isCheckbox: true, completed: false }];
  const backlog = [{ id: "b1", text: "B", completed: false }];
  const onUpdateNote = noop;
  const onAddNote = noop;
  const onRemoveNote = noop;
  const onMoveNoteToBacklog = noop;
  const setFocusedNoteId = noop;
  const onUpdateBacklog = noop;
  const onMoveBacklogToNotes = noop;
  const onAddBacklogItem = noop;
  const onRemoveBacklogItem = noop;
  const setFocusedBacklogId = noop;
  const onSelectDate = noop;
  const getDatePreviewItems = noop;

  const props = createCalendarViewBaseProps({
    selectedDate,
    onSelectDate,
    notes,
    backlog,
    onUpdateNote,
    onAddNote,
    onRemoveNote,
    onMoveNoteToBacklog,
    focusedNoteId: "n1",
    setFocusedNoteId,
    onUpdateBacklog,
    onMoveBacklogToNotes,
    onAddBacklogItem,
    onRemoveBacklogItem,
    checkboxStyle: "minimal",
    focusedBacklogId: "b1",
    setFocusedBacklogId,
    dateHasNotes: noop,
    getDatePreviewItems,
    lunarData: {},
    searchQuery: "busca",
  });

  assert.equal(props.selectedDate, selectedDate);
  assert.equal(props.onSelectDate, onSelectDate);
  assert.equal(props.notes, notes);
  assert.equal(props.backlog, backlog);
  assert.equal(props.onUpdateNote, onUpdateNote);
  assert.equal(props.onAddNote, onAddNote);
  assert.equal(props.onRemoveNote, onRemoveNote);
  assert.equal(props.onMoveNoteToBacklog, onMoveNoteToBacklog);
  assert.equal(props.focusedNoteId, "n1");
  assert.equal(props.setFocusedNoteId, setFocusedNoteId);
  assert.equal(props.onUpdateBacklog, onUpdateBacklog);
  assert.equal(props.onMoveBacklogToNotes, onMoveBacklogToNotes);
  assert.equal(props.onAddBacklogItem, onAddBacklogItem);
  assert.equal(props.onRemoveBacklogItem, onRemoveBacklogItem);
  assert.equal(props.checkboxStyle, "minimal");
  assert.equal(props.focusedBacklogId, "b1");
  assert.equal(props.setFocusedBacklogId, setFocusedBacklogId);
  assert.equal(props.getDatePreviewItems, getDatePreviewItems);
  assert.equal(props.searchQuery, "busca");
}],
  ["createDesktopCalendarViewProps merges week props over the base props", () => {
  const base = {
    selectedDate: new Date("2026-02-25T10:00:00.000Z"),
    searchQuery: "busca",
  };
  const week = {
    calendarRange: "week",
    onCalendarRangeChange: noop,
    weekDates: ["2026-02-22", "2026-02-23"],
    weekNotesByDate: { "2026-02-22": [] },
    weekNotesLoading: false,
    weekFocusedNoteId: null,
    onWeekNoteFocused: noop,
    onAddWeekNote: noop,
    onUpdateWeekNote: noop,
    onRemoveWeekNote: noop,
    onMoveWeekNoteToBacklog: noop,
  };

  const props = createDesktopCalendarViewProps(base, week);

  assert.equal(props.searchQuery, "busca");
  assert.equal(props.calendarRange, "week");
  assert.equal(props.weekDates, week.weekDates);
  assert.equal(props.onAddWeekNote, noop);
  assert.equal(props.includeRoutinePreviews, true);
}],
]);

testGroup("agenda-routes: createPagesViewBaseProps and createMobilePagesViewProps compose correctly (+2)", [
  ["createPagesViewBaseProps and createMobilePagesViewProps compose correctly", () => {
  const pages = [{ id: "p1", title: "P", content: "", createdAt: "", updatedAt: "" }];
  const selectedPage = pages[0];
  const onAddPage = noop;
  const onDeletePage = noop;
  const onSelectPage = noop;
  const onUpdatePage = noop;
  const onSendPageToBacklog = noop;

  const base = createPagesViewBaseProps({
    pages,
    selectedPage,
    onAddPage,
    onDeletePage,
    onSelectPage,
    onUpdatePage,
    onSendPageToBacklog,
    searchQuery: "x",
  });

  assert.equal(base.pages, pages);
  assert.equal(base.selectedPage, selectedPage);
  assert.equal(base.onAddPage, onAddPage);
  assert.equal(base.onDeletePage, onDeletePage);
  assert.equal(base.onSelectPage, onSelectPage);
  assert.equal(base.onUpdatePage, onUpdatePage);
  assert.equal(base.onSendPageToBacklog, onSendPageToBacklog);
  assert.equal(base.searchQuery, "x");

  const mobile = createMobilePagesViewProps(base, {
    onMobilePageSheetOpen: noop,
  });

  assert.equal(mobile.isMobile, true);
  assert.equal(mobile.onMobilePageSheetOpen, noop);
  assert.equal(mobile.onAddPage, onAddPage);
  assert.equal(mobile.searchQuery, "x");
}],
  ["agenda view modes map to primaryView and calendarRange", () => {
  assert.deepEqual(AGENDA_VIEW_MODES, ["day", "week", "month"]);
  assert.deepEqual(selectionForMode("day"), { primaryView: "notes" });
  assert.deepEqual(selectionForMode("week"), {
    primaryView: "calendar",
    calendarRange: "week",
  });
  assert.deepEqual(selectionForMode("month"), {
    primaryView: "calendar",
    calendarRange: "month",
  });
}],
  ["resolveActiveMode is the inverse of selectionForMode", () => {
  for (const mode of AGENDA_VIEW_MODES) {
    const selection = selectionForMode(mode);
    assert.equal(
      resolveActiveMode(selection.primaryView, selection.calendarRange ?? "month"),
      mode,
    );
  }
  assert.equal(resolveActiveMode("notes", "week"), "day");
}],
]);

testGroup("agenda-routes: createDesktopWorkspaceProps maps shell state and sidebar callbacks (+2)", [
  ["createDesktopWorkspaceProps maps shell state and sidebar callbacks", () => {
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

  assert.equal("showHeader" in props, false);
  assert.equal("headerProps" in props, false);
  assert.equal(props.activeTab, "calendar");
  assert.equal(props.primaryView, "notes");
  assert.equal(props.backlogSidebarProps, backlogSidebarProps);
  assert.equal(props.onBacklogAreaClick, noop);
}],
  ["createMobileWorkspaceProps composes mobile shell props and applies page title fallback", () => {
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
}],
  ["createAgendaDerivedCollections computes filtered lists and progress for search query", () => {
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
}],
]);

testGroup("agenda-routes: createMobileWorkspaceProps abre o mobile na visao de dia, sem herdar a semana do desktop (+2)", [
  ["createMobileWorkspaceProps abre o mobile na visao de dia, sem herdar a semana do desktop", () => {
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
}],
  ["buildBacklogToNoteMove returns null when item does not exist", () => {
  const result = buildBacklogToNoteMove(
    [{ id: "b1", text: "Item", completed: false }],
    "missing",
  );

  assert.equal(result, null);
}],
  ["buildBacklogToNoteMove returns note draft for existing backlog item", () => {
  const result = buildBacklogToNoteMove(
    [{ id: "b1", text: "Item", completed: true }],
    "b1",
  );

  assert.deepEqual(result, {
    text: "Item",
    completed: true,
    subtasks: [],
  });
}],
]);

testGroup("agenda-routes: buildNoteToBacklogMove returns null when note does not exist (+2)", [
  ["buildNoteToBacklogMove returns null when note does not exist", () => {
  const result = buildNoteToBacklogMove(
    [{ id: "n1", text: "Item", completed: false, isCheckbox: true }],
    "missing",
  );

  assert.equal(result, null);
}],
  ["buildNoteToBacklogMove skips backlog insertion for blank text", () => {
  const result = buildNoteToBacklogMove(
    [{ id: "n1", text: "   ", completed: false, isCheckbox: true }],
    "n1",
  );

  assert.deepEqual(result, {
    shouldCreateBacklogItem: false,
    draft: null,
  });
}],
  ["buildNoteToBacklogMove creates backlog draft for non-empty note text", () => {
  const result = buildNoteToBacklogMove(
    [{ id: "n1", text: "Note text", completed: true, isCheckbox: true }],
    "n1",
  );

  assert.deepEqual(result, {
    shouldCreateBacklogItem: true,
    draft: {
      text: "Note text",
      completed: true,
      subtasks: [],
    },
  });
}],
]);

testGroup("agenda-routes: buildNoteToBacklogMove refuses the note written in a lunation (+2)", [
  ["buildNoteToBacklogMove refuses the note written in a lunation", () => {
  const date = "2026-11-17";
  const notes = [
    {
      id: lunationNoteId(date),
      text: "Manifestação da lua nova",
      completed: false,
      isCheckbox: false,
    },
  ];

  assert.equal(
    buildNoteToBacklogMove(notes, lunationNoteId(date), { date }),
    null,
  );
}],
  ["buildNoteToBacklogMove still moves regular notes on the same day", () => {
  const date = "2026-11-17";
  const notes = [
    { id: "n1", text: "Comprar pão", completed: false, isCheckbox: false },
  ];

  assert.deepEqual(buildNoteToBacklogMove(notes, "n1", { date }), {
    shouldCreateBacklogItem: true,
    draft: { text: "Comprar pão", completed: false, subtasks: [] },
  });
}],
  ["removeRoutineLinkedNotes removes notes associated with routine id", () => {
  const result = removeRoutineLinkedNotes(
    [
      { id: "n1", text: "Routine", completed: false, isCheckbox: true, routineId: "r1" },
      { id: "n2", text: "Standalone", completed: false, isCheckbox: false },
      { id: "n3", text: "Other routine", completed: false, isCheckbox: true, routineId: "r2" },
    ],
    "r1",
  );

  assert.deepEqual(result.map((note) => note.id), ["n2", "n3"]);
}],
]);

testGroup("agenda-routes: updateRoutineLinkedNoteText updates only notes with matching routine id (+2)", [
  ["updateRoutineLinkedNoteText updates only notes with matching routine id", () => {
  const result = updateRoutineLinkedNoteText(
    [
      { id: "n1", text: "Old", completed: false, isCheckbox: true, routineId: "r1" },
      { id: "n2", text: "Keep", completed: false, isCheckbox: true },
      { id: "n3", text: "Other", completed: false, isCheckbox: true, routineId: "r2" },
    ],
    "r1",
    "New text",
  );

  assert.deepEqual(result, [
    { id: "n1", text: "New text", completed: false, isCheckbox: true, routineId: "r1" },
    { id: "n2", text: "Keep", completed: false, isCheckbox: true },
    { id: "n3", text: "Other", completed: false, isCheckbox: true, routineId: "r2" },
  ]);
}],
  ["buildPageToBacklogDrafts splits sanitized page content into backlog drafts", () => {
  const content = "Comprar pão<br>Pagar luz<br>Estudar";
  assert.deepEqual(buildPageToBacklogDrafts(content), [
    { text: "Comprar pão", completed: false },
    { text: "Pagar luz", completed: false },
    { text: "Estudar", completed: false },
  ]);
}],
  ["buildPageToBacklogDrafts strips list markers, checkbox state and html, skipping blank lines", () => {
  const content =
    "- Item um<br><br>  <br><strong>Item</strong> dois<br>[x] Feito<br>[ ] A fazer<br>• Com marcador";

  assert.deepEqual(buildPageToBacklogDrafts(content), [
    { text: "Item um", completed: false },
    { text: "Item dois", completed: false },
    { text: "Feito", completed: true },
    { text: "A fazer", completed: false },
    { text: "Com marcador", completed: false },
  ]);
}],
]);

testGroup("agenda-routes: buildPageToBacklogDrafts decodes entities and returns empty array for empty content (+2)", [
  ["buildPageToBacklogDrafts decodes entities and returns empty array for empty content", () => {
  assert.deepEqual(buildPageToBacklogDrafts("A &amp; B"), [
    { text: "A & B", completed: false },
  ]);
  assert.deepEqual(buildPageToBacklogDrafts(""), []);
  assert.deepEqual(buildPageToBacklogDrafts("<br>   <br>"), []);
}],
  ["shouldTrackCompletionTransition only tracks false-to-true transition", () => {
  assert.equal(shouldTrackCompletionTransition(false, true), true);
  assert.equal(shouldTrackCompletionTransition(undefined, true), true);
  assert.equal(shouldTrackCompletionTransition(true, true), false);
  assert.equal(shouldTrackCompletionTransition(false, false), false);
  assert.equal(shouldTrackCompletionTransition(false, undefined), false);
}],
  ["partitionNotesByRoutine separates routine-linked notes from regular ones", () => {
  const regularA = { id: "n1", text: "Nota", completed: false, isCheckbox: false };
  const routineA = { id: "n2", text: "Academia", completed: false, isCheckbox: true, routineId: "r1" };
  const regularB = { id: "n3", text: "Tarefa", completed: true, isCheckbox: true };
  const routineB = { id: "n4", text: "Meditar", completed: true, isCheckbox: true, routineId: "r2" };

  const result = partitionNotesByRoutine([regularA, routineA, regularB, routineB]);

  assert.deepEqual(result.regularNotes, [regularA, regularB]);
  assert.deepEqual(result.routineNotes, [routineA, routineB]);
}],
]);

testGroup("agenda-routes: areAllRoutineTasksCompleted requires at least one routine task and all completed (+2)", [
  ["areAllRoutineTasksCompleted requires at least one routine task and all completed", () => {
  assert.equal(areAllRoutineTasksCompleted([]), false);
  assert.equal(
    areAllRoutineTasksCompleted([
      { id: "n1", text: "Nota", completed: false, isCheckbox: false, routineId: "r1" },
    ]),
    false,
  );
  assert.equal(
    areAllRoutineTasksCompleted([
      { id: "n1", text: "Academia", completed: true, isCheckbox: true, routineId: "r1" },
      { id: "n2", text: "Meditar", completed: false, isCheckbox: true, routineId: "r2" },
    ]),
    false,
  );
  assert.equal(
    areAllRoutineTasksCompleted([
      { id: "n1", text: "Academia", completed: true, isCheckbox: true, routineId: "r1" },
      { id: "n2", text: "Meditar", completed: true, isCheckbox: true, routineId: "r2" },
      { id: "child", text: "Alongar", completed: false, isCheckbox: true, routineId: "r1", parentId: "n1" },
    ]),
    true,
  );
}],
  ["partitionNotesByRoutine returns empty groups for empty input", () => {
  const result = partitionNotesByRoutine([]);

  assert.deepEqual(result.regularNotes, []);
  assert.deepEqual(result.routineNotes, []);
}],
  ["buildNoteToBacklogMove leva as subtarefas junto", () => {
  const notes = [
    { id: "n1", text: "Festa", completed: false, isCheckbox: true },
    { id: "c1", text: "Balões", completed: true, parentId: "n1" },
    { id: "c2", text: "Bolo", completed: false, parentId: "n1" },
    { id: "other", text: "Outra", completed: false, isCheckbox: true },
  ];

  const plan = buildNoteToBacklogMove(notes, "n1");

  assert.deepEqual(plan.draft.subtasks, [
    { id: "c1", text: "Balões", completed: true },
    { id: "c2", text: "Bolo", completed: false },
  ]);
}],
]);

testGroup("agenda-routes: buildBacklogToNoteMove devolve as subtarefas da pendência (+2)", [
  ["buildBacklogToNoteMove devolve as subtarefas da pendência", () => {
  const backlog = [
    {
      id: "b1",
      text: "Festa",
      completed: false,
      subtasks: [{ id: "s1", text: "Balões", completed: true }],
    },
  ];

  const plan = buildBacklogToNoteMove(backlog, "b1");

  assert.deepEqual(plan.subtasks, [
    { id: "s1", text: "Balões", completed: true },
  ]);
}],
  ["buildBacklogToProjectMove leva a pendência para o fim do projeto aberto", () => {
  const backlog = [
    { id: "b1", text: "Solta", completed: false },
    { id: "p1", text: "Tarefa 1", completed: false, projectId: "proj-1", order: 0 },
    { id: "p2", text: "Tarefa 2", completed: false, projectId: "proj-1", order: 2 },
    { id: "other", text: "Outro projeto", completed: false, projectId: "proj-2", order: 9 },
  ];

  assert.deepEqual(buildBacklogToProjectMove(backlog, "b1", "proj-1"), {
    projectId: "proj-1",
    order: 3,
  });
}],
  ["buildBacklogToProjectMove começa em 0 em projeto vazio e ignora sem projeto", () => {
  const backlog = [{ id: "b1", text: "Solta", completed: false }];

  assert.deepEqual(buildBacklogToProjectMove(backlog, "b1", "proj-1"), {
    projectId: "proj-1",
    order: 0,
  });
  assert.equal(buildBacklogToProjectMove(backlog, "b1", null), null);
  assert.equal(buildBacklogToProjectMove(backlog, "missing", "proj-1"), null);
}],
]);

testGroup("agenda-routes: buildProjectTaskToNoteDraft cria rascunho vinculado ao projeto e à tarefa (+2)", [
  ["buildProjectTaskToNoteDraft cria rascunho vinculado ao projeto e à tarefa", () => {
  const draft = buildProjectTaskToNoteDraft(
    [
      {
        id: "b1",
        text: "Comprar tinta",
        completed: false,
        projectId: "11111111-1111-4111-8111-111111111111",
        subtasks: [{ id: "s1", text: "Escolher cor", completed: false }],
      },
    ],
    "b1",
  );

  assert.deepEqual(draft, {
    text: "Comprar tinta",
    completed: false,
    subtasks: [{ id: "s1", text: "Escolher cor", completed: false }],
    projectId: "11111111-1111-4111-8111-111111111111",
    sourceId: "b1",
  });
}],
  ["buildProjectTaskToNoteDraft ignora pendência solta e id inexistente", () => {
  assert.equal(
    buildProjectTaskToNoteDraft(
      [{ id: "b1", text: "Solta", completed: false }],
      "b1",
    ),
    null,
  );
  assert.equal(buildProjectTaskToNoteDraft([], "missing"), null);
}],
  ["findScheduledNoteForTask acha a nota já agendada pelo sourceId", () => {
  const notes = [
    { id: "n1", text: "Outra", isCheckbox: true, completed: false },
    { id: "n2", text: "Tarefa", isCheckbox: true, completed: false, sourceId: "b1" },
  ];
  assert.equal(findScheduledNoteForTask(notes, "b1")?.id, "n2");
  assert.equal(findScheduledNoteForTask(notes, "b2"), null);
}],
]);
