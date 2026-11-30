import test from "node:test";
import assert from "node:assert/strict";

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

function noop() {}

test("createSharedNavProps maps values", () => {
  const onTabChange = noop;
  const onSearchChange = noop;
  const onOpenRoutines = noop;
  const onOpenMetas = noop;

  const props = createSharedNavProps({
    activeTab: "calendar",
    onTabChange,
    currentTime: new Date("2026-02-25T10:00:00.000Z"),
    searchQuery: "abc",
    onSearchChange,
    onOpenRoutines,
    onOpenMetas,
  });

  assert.equal(props.activeTab, "calendar");
  assert.equal(props.onTabChange, onTabChange);
  assert.equal(props.searchQuery, "abc");
  assert.equal(props.onSearchChange, onSearchChange);
  assert.equal(props.onOpenRoutines, onOpenRoutines);
  assert.equal(props.onOpenMetas, onOpenMetas);
});

test("createCalendarViewBaseProps maps calendar view dependencies", () => {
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
    activeTag: "casa",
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
  assert.equal(props.activeTag, "casa");
});

test("createDesktopCalendarViewProps merges week props over the base props", () => {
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
});

test("createPagesViewBaseProps and createMobilePagesViewProps compose correctly", () => {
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
});

test("agenda view modes map to primaryView and calendarRange", () => {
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
});

test("resolveActiveMode is the inverse of selectionForMode", () => {
  for (const mode of AGENDA_VIEW_MODES) {
    const selection = selectionForMode(mode);
    assert.equal(
      resolveActiveMode(selection.primaryView, selection.calendarRange ?? "month"),
      mode,
    );
  }
  assert.equal(resolveActiveMode("notes", "week"), "day");
});
