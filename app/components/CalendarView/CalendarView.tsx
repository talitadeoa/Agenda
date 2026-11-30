import { useState, useCallback, useMemo, useEffect, useRef } from "react";
import type { NoteBlock, BacklogItem, CheckboxStyle, LunarDayInfo, Routine } from "@shared/types";
import {
    formatDateForURL,
    getWeekDateRange,
    parseDateFromURL,
    shiftDateString,
    shouldShowGoToToday,
} from "@shared/utils/dateUtils";
import { ResizeDivider } from "~/components";
import { MoonModeToggle } from "~/components/MoonModeToggle";
import { hasImportantTag, removeTags, textHasTag } from "@shared/utils/tags";
import { useAuth } from "@core/auth";
import { fetchCalendarPreviewByDates } from "@api/notes";
import { getSeasonEventForDate } from "@api/seasons";
import { useResizablePanel, useResizableHeight } from "@shared/hooks";
import { getLunarDays, usePrincipalPhases } from "@features/calendar";
import { useBacklog } from "@features/backlog";
import { useNotes } from "@features/notes";
import { useRoutineTimeBlocks, useRoutines } from "@features/routines";
import { useTheme } from "@features/settings";
import { emojiByStage, phaseLabels, MONTH_LABELS_FULL, WEEKDAY_LABELS_SHORT } from "@shared/constants";
import { isLunationNote } from "@shared/utils/lunarUtils";
import { CalendarWeekView } from "./CalendarWeekView";
import {
    TimeBlockingView,
    TimeBlockingTaskDialog,
    type TimeBlockingTaskDraft,
} from "~/components/TimeBlockingView";
import { collectWeekCategories } from "@shared/utils/timeBlocking";
import { CalendarNotesCard, CalendarBacklogCard } from "./CalendarSidebarCards";
import { MetasCarousel } from "~/components/MetasCarousel";

interface CalendarViewProps {
    selectedDate: Date;
    onSelectDate: (date: Date) => void;
    notes: NoteBlock[];
    backlog: BacklogItem[];
    onUpdateNote: (id: string, updates: Partial<NoteBlock>) => void;
    onAddNote: (
        afterId?: string,
        isCheckbox?: boolean,
        initial?: {
            parentId?: string;
            text?: string;
            startTime?: string;
            endTime?: string;
        },
    ) => void;
    onRemoveNote: (id: string) => void;
    onMoveNoteToBacklog: (id: string) => void;
    focusedNoteId: string | null;
    setFocusedNoteId: (id: string | null) => void;
    onUpdateBacklog: (id: string, updates: Partial<BacklogItem>) => void;
    onMoveBacklogToNotes: (id: string) => void;
    onAddBacklogItem: (afterId?: string, initial?: Partial<BacklogItem>) => string;
    onRemoveBacklogItem: (id: string) => void;
    checkboxStyle: CheckboxStyle;
    focusedBacklogId: string | null;
    setFocusedBacklogId: (id: string | null) => void;

    dateHasNotes: (date: Date) => boolean;
    getDatePreviewItems: (date: Date) => Array<{
        id: string;
        text: string;
        isCheckbox: boolean;
        completed: boolean;
        routineId?: string;
    }>;
    searchQuery: string;
    onOpenMetas: () => void;
    showBacklogCard?: boolean;
    activeTag?: string | null;
    weekTagFilterTexts?: string[];
    includeRoutinePreviews?: boolean;

    calendarRange?: "month" | "week";
    onCalendarRangeChange?: (range: "month" | "week") => void;
    weekDates?: string[];
    weekNotesByDate?: Record<string, NoteBlock[]>;
    weekNotesLoading?: boolean;
    weekFocusedNoteId?: string | null;
    onWeekNoteFocused?: () => void;
    onAddWeekNote?: (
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
    onUpdateWeekNote?: (
        dateStr: string,
        noteId: string,
        updates: Partial<NoteBlock>,
    ) => void;
    onRemoveWeekNote?: (dateStr: string, noteId: string) => void;
    onMoveWeekNoteToBacklog?: (dateStr: string, noteId: string) => void;
    /** Time blocking: move/redimensiona um bloco (pode trocar de dia). */
    onMoveWeekNoteSchedule?: (
        fromDate: string,
        noteId: string,
        target: { date: string; startTime: string; endTime: string },
    ) => void;
    /**
     * Time blocking: agenda uma rotina (bloco de prévia ou ocorrência do dia).
     * O horário é salvo na rotina e permanece nas próximas ocorrências.
     */
    onScheduleRoutine?: (
        routineId: string,
        schedule: { startTime?: string; endTime?: string; date?: string },
    ) => void;
    /** Time blocking: editar o título de um bloco de rotina. */
    onUpdateRoutineText?: (routineId: string, text: string) => void;
    /** Time blocking: salvar a rotina pelo menu completo do bloco. */
    onUpdateRoutine?: (routineId: string, updates: Partial<Routine>) => void;
    /** Time blocking: excluir a rotina de um bloco. */
    onRemoveRoutine?: (routineId: string) => void;
    /** Time blocking: criar subtarefa do dia a partir do bloco. */
    onCreateSubtask?: (dateStr: string, parentId: string, text: string) => void;
    /**
     * Time blocking: criar uma rotina a partir de um espaço vazio da grade
     * (dia da semana e horário do slot já vêm preenchidos).
     */
    onAddRoutine?: (text: string, initial: Partial<Routine>) => void;
    lunarData: Record<string, LunarDayInfo>;
}

function formatWeekTitle(dates: string[]): string {
    if (dates.length === 0) return "";
    const start = parseDateFromURL(dates[0]);
    const end = parseDateFromURL(dates[dates.length - 1]);
    if (start.getMonth() === end.getMonth()) {
        return `${start.getDate()} a ${end.getDate()} de ${MONTH_LABELS_FULL[end.getMonth()]}`;
    }
    return `${start.getDate()} de ${MONTH_LABELS_FULL[start.getMonth()]} a ${end.getDate()} de ${MONTH_LABELS_FULL[end.getMonth()]}`;
}

export function CalendarView({
    selectedDate,
    onSelectDate,
    notes,
    backlog,
    onUpdateNote,
    onAddNote,
    onRemoveNote,
    onMoveNoteToBacklog,
    focusedNoteId,
    setFocusedNoteId,
    onUpdateBacklog,
    onMoveBacklogToNotes,
    onAddBacklogItem,
    onRemoveBacklogItem,
    checkboxStyle,
    focusedBacklogId,
    setFocusedBacklogId,
    dateHasNotes,
    getDatePreviewItems,
    lunarData,
    searchQuery,
    onOpenMetas,
    showBacklogCard = true,
    activeTag = null,
    weekTagFilterTexts,
    includeRoutinePreviews = false,
    calendarRange = "month",
    onCalendarRangeChange,
    weekDates: weekDatesProp,
    weekNotesByDate,
    weekNotesLoading = false,
    weekFocusedNoteId = null,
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
}: CalendarViewProps) {
    const { user } = useAuth();
    const { notes: rawDayNotes, isLoaded: isDayNotesLoaded } = useNotes();
    const { backlog: allBacklog } = useBacklog();
    const { routines } = useRoutines();
    const { showMoonPhase } = useTheme();
    const [viewMonth, setViewMonth] = useState(() => new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1));
    const [isLunarMode, setIsLunarMode] = useState(false);
    const [previewsByDate, setPreviewsByDate] = useState<Record<string, Array<{
        id: string;
        text: string;
        isCheckbox: boolean;
        completed: boolean;
        routineId?: string;
    }>>>({});
    // Rotinas só aparecem no calendário (mês e semana) enquanto a seção "Rotinas"
    // estiver expandida nas notas do dia selecionado.
    const [routinesOpen, setRoutinesOpen] = useState(false);
    const monthNavTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const lunarToggleTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    // Resizable sidebar
    const calViewSidebar = useResizablePanel({
        key: "calendar-view-sidebar",
        defaultWidth: 360,
        minWidth: 260,
        maxWidth: 520,
        side: "right",
    });

    const backlogSplit = useResizableHeight({
        storageKey: "Agenda_calendar_view_backlog_height",
        defaultHeight: 240,
        minHeight: 150,
        maxHeight: 560,
        invert: true,
    });

    const weekBottomSplit = useResizableHeight({
        storageKey: "Agenda_calendar_view_week_bottom_height",
        defaultHeight: 280,
        minHeight: 160,
        maxHeight: 520,
        invert: true,
    });

    const scheduleMonthChange = useCallback((nextMonth: Date) => {
        if (monthNavTimeoutRef.current) {
            clearTimeout(monthNavTimeoutRef.current);
        }
        monthNavTimeoutRef.current = setTimeout(() => {
            setViewMonth(nextMonth);
        }, 200);
    }, []);

    const goToPrevMonth = useCallback(() => {
        scheduleMonthChange(new Date(viewMonth.getFullYear(), viewMonth.getMonth() - 1, 1));
    }, [scheduleMonthChange, viewMonth]);

    const goToNextMonth = useCallback(() => {
        scheduleMonthChange(new Date(viewMonth.getFullYear(), viewMonth.getMonth() + 1, 1));
    }, [scheduleMonthChange, viewMonth]);

    const goToToday = useCallback(() => {
        const today = new Date();
        scheduleMonthChange(new Date(today.getFullYear(), today.getMonth(), 1));
        onSelectDate(today);
    }, [onSelectDate, scheduleMonthChange]);

    const handleLunarToggle = useCallback((next: boolean) => {
        if (lunarToggleTimeoutRef.current) {
            clearTimeout(lunarToggleTimeoutRef.current);
        }
        lunarToggleTimeoutRef.current = setTimeout(() => {
            setIsLunarMode(next);
        }, 200);
    }, []);

    useEffect(() => {
        return () => {
            if (monthNavTimeoutRef.current) {
                clearTimeout(monthNavTimeoutRef.current);
            }
            if (lunarToggleTimeoutRef.current) {
                clearTimeout(lunarToggleTimeoutRef.current);
            }
        };
    }, []);

    useEffect(() => {
        if (!showMoonPhase) setIsLunarMode(false);
    }, [showMoonPhase]);

    // Generate calendar grid
    const selectedDateStr = useMemo(() => formatDateForURL(selectedDate), [selectedDate]);
    const showGoToToday = useMemo(() => shouldShowGoToToday(selectedDate), [selectedDate]);

    const isWeekMode = calendarRange === "week" && Boolean(onCalendarRangeChange);

    /**
     * Time blocking é uma segunda visualização da mesma semana; a escolha é
     * lembrada no navegador e não substitui a visualização em lista.
     */
    const [scheduleDialog, setScheduleDialog] = useState<{
        dateStr: string;
        noteId: string;
    } | null>(null);

    const [weekLayout, setWeekLayout] = useState<"list" | "time-blocking">(() => {
        if (typeof window === "undefined") return "list";
        return localStorage.getItem("Agenda_week_layout") === "time-blocking"
            ? "time-blocking"
            : "list";
    });

    useEffect(() => {
        try {
            localStorage.setItem("Agenda_week_layout", weekLayout);
        } catch {
            // ignore localStorage failures
        }
    }, [weekLayout]);


    const resolvedWeekDates = useMemo(
        () => weekDatesProp ?? getWeekDateRange(selectedDate, 0).dates,
        [weekDatesProp, selectedDate],
    );

    const weekTitle = useMemo(() => formatWeekTitle(resolvedWeekDates), [resolvedWeekDates]);

    const goToPrevWeek = useCallback(() => {
        const nextDate = parseDateFromURL(shiftDateString(formatDateForURL(selectedDate), -7));
        scheduleMonthChange(new Date(nextDate.getFullYear(), nextDate.getMonth(), 1));
        onSelectDate(nextDate);
    }, [onSelectDate, scheduleMonthChange, selectedDate]);

    const goToNextWeek = useCallback(() => {
        const nextDate = parseDateFromURL(shiftDateString(formatDateForURL(selectedDate), 7));
        scheduleMonthChange(new Date(nextDate.getFullYear(), nextDate.getMonth(), 1));
        onSelectDate(nextDate);
    }, [onSelectDate, scheduleMonthChange, selectedDate]);

    // Entrar no modo mensal (vindo do seletor do topo) reancora o mês na data selecionada.
    const lastRangeRef = useRef(calendarRange);
    useEffect(() => {
        const previous = lastRangeRef.current;
        lastRangeRef.current = calendarRange;
        if (calendarRange === "month" && previous !== "month") {
            setViewMonth(
                new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1),
            );
        }
    }, [calendarRange, selectedDate]);

    const weekLunarData = useMemo(() => {
        if (!showMoonPhase || !isWeekMode) return lunarData;
        return { ...lunarData, ...getLunarDays(resolvedWeekDates) };
    }, [showMoonPhase, isWeekMode, resolvedWeekDates, lunarData]);

    const calendarDays = useMemo(() => {
        const year = viewMonth.getFullYear();
        const month = viewMonth.getMonth();
        const firstDayOfMonth = new Date(year, month, 1);
        const lastDayOfMonth = new Date(year, month + 1, 0);
        const startingDayOfWeek = firstDayOfMonth.getDay();
        const daysInMonth = lastDayOfMonth.getDate();

        const days: Array<{
            date: Date;
            dateStr: string;
            isCurrentMonth: boolean;
            isToday: boolean;
            isSelected: boolean;
            hasNotes: boolean;
        }> = [];

        // Days from previous month
        const prevMonthLastDay = new Date(year, month, 0).getDate();
        for (let i = startingDayOfWeek - 1; i >= 0; i--) {
            const date = new Date(year, month - 1, prevMonthLastDay - i);
            const dateStr = formatDateForURL(date);
            days.push({
                date,
                dateStr,
                isCurrentMonth: false,
                isToday: false,
                isSelected: dateStr === selectedDateStr,
                hasNotes: dateHasNotes(date),
            });
        }

        // Days of current month
        const today = new Date();
        const todayStr = formatDateForURL(today);

        for (let day = 1; day <= daysInMonth; day++) {
            const date = new Date(year, month, day);
            const dateStr = formatDateForURL(date);
            days.push({
                date,
                dateStr,
                isCurrentMonth: true,
                isToday: dateStr === todayStr,
                isSelected: dateStr === selectedDateStr,
                hasNotes: dateHasNotes(date),
            });
        }

        // Days from next month to complete grid
        const remainingCells = 42 - days.length; // 6 rows x 7 days
        for (let i = 1; i <= remainingCells; i++) {
            const date = new Date(year, month + 1, i);
            const dateStr = formatDateForURL(date);
            days.push({
                date,
                dateStr,
                isCurrentMonth: false,
                isToday: false,
                isSelected: dateStr === selectedDateStr,
                hasNotes: dateHasNotes(date),
            });
        }

        return days;
    }, [viewMonth, selectedDateStr, dateHasNotes]);

    // Compute lunar data for visible days (100% local, síncrono)
    // Usa getLunarDays direto do cache — não precisa de props.
    const localLunarData = useMemo(() => {
        if (!isLunarMode) return lunarData;
        const dateStrs = calendarDays.map((d) => d.dateStr);
        return { ...lunarData, ...getLunarDays(dateStrs) };
    }, [calendarDays, isLunarMode, lunarData]);

    useEffect(() => {
        if (!user?.id) return;

        const dateStrings = Array.from(new Set(calendarDays.map((day) => day.dateStr)));
        if (dateStrings.length === 0) return;

        let active = true;

        const fetchPreviews = async () => {
            const grouped = await fetchCalendarPreviewByDates(
                user.id,
                dateStrings,
                includeRoutinePreviews,
            );
            if (!active) return;

            setPreviewsByDate(grouped);
        };

        fetchPreviews();

        return () => {
            active = false;
        };
    }, [calendarDays, user?.id, includeRoutinePreviews]);

    const principalPhases = usePrincipalPhases(
        calendarDays[0].date,
        calendarDays[calendarDays.length - 1].date,
        showMoonPhase,
    );

    const handleDayClick = useCallback((date: Date) => {
        onSelectDate(date);
    }, [onSelectDate]);

    const normalizedQuery = searchQuery.trim().toLowerCase();
    const searchActive = !isLunarMode && normalizedQuery.length > 0;

    const previewItemsByDate = useMemo(() => {
        const result: Record<string, ReturnType<typeof getDatePreviewItems>> = {};
        if (isLunarMode) return result;

        for (const day of calendarDays) {
            const base = previewsByDate[day.dateStr] ?? getDatePreviewItems(day.date);
            const routinesFiltered = routinesOpen
                ? base
                : base.filter((item) => !item.routineId);
            const tagFiltered = activeTag
                ? routinesFiltered.filter((item) => textHasTag(item.text, activeTag))
                : routinesFiltered;
            const matched = searchActive
                ? tagFiltered.filter((item) =>
                    item.text.toLowerCase().includes(normalizedQuery))
                : tagFiltered;
            result[day.dateStr] = matched
                .filter((item) => removeTags(item.text).trim().length > 0)
                .slice(0, 3);
        }
        return result;
    }, [isLunarMode, calendarDays, previewsByDate, getDatePreviewItems, searchActive, normalizedQuery, activeTag, routinesOpen]);

    const visibleWeekNotesByDate = useMemo(() => {
        const source = weekNotesByDate ?? {};
        const result: Record<string, NoteBlock[]> = {};
        for (const [dateStr, dayNotes] of Object.entries(source)) {
            result[dateStr] = dayNotes.filter((note) => {
                // Subtarefas não aparecem no calendário (só tarefas pai e notas avulsas).
                if (note.parentId) return false;
                if (!routinesOpen && note.routineId) return false;
                return true;
            });
        }
        return result;
    }, [weekNotesByDate, routinesOpen]);

    /**
     * Time blocking mostra as rotinas também recolhidas: são os blocos
     * recorrentes da rotina semanal. A régua "Sem horário" ignora subtarefas.
     */
    const allScheduleCategories = useMemo(() => {
        const merged: Record<string, NoteBlock[]> = {
            ...weekNotesByDate,
            [selectedDateStr]: notes,
        };
        return collectWeekCategories(merged);
    }, [weekNotesByDate, notes, selectedDateStr]);

    const scheduleDialogNote = useMemo(() => {
        if (!scheduleDialog) return null;
        const source =
            scheduleDialog.dateStr === selectedDateStr
                ? notes
                : weekNotesByDate?.[scheduleDialog.dateStr] ?? [];
        return source.find((note) => note.id === scheduleDialog.noteId) ?? null;
    }, [scheduleDialog, notes, selectedDateStr, weekNotesByDate]);

    /**
     * Bloco de rotina no diálogo do relógio da lista: o mesmo menu completo do
     * Time blocking (recorrência, horários, subtarefas do template).
     */
    const scheduleDialogRoutine = useMemo(() => {
        const routineId = scheduleDialogNote?.routineId;
        if (!routineId) return null;
        return routines.find((routine) => routine.id === routineId) ?? null;
    }, [scheduleDialogNote, routines]);

    const scheduleDialogDayNotes = useMemo(() => {
        if (!scheduleDialog) return [];
        return scheduleDialog.dateStr === selectedDateStr
            ? notes
            : weekNotesByDate?.[scheduleDialog.dateStr] ?? [];
    }, [scheduleDialog, notes, selectedDateStr, weekNotesByDate]);

    const openScheduleDialog = useCallback(
        (note: NoteBlock, dateStr?: string) => {
            setScheduleDialog({
                dateStr: dateStr ?? selectedDateStr,
                noteId: note.id,
            });
        },
        [selectedDateStr],
    );

    const handleScheduleSave = useCallback(
        (draft: TimeBlockingTaskDraft) => {
            if (!scheduleDialog) return;

            const applyLocal =
                scheduleDialog.dateStr === selectedDateStr
                    ? onUpdateNote
                    : (noteId: string, updates: Partial<NoteBlock>) =>
                          onUpdateWeekNote?.(scheduleDialog.dateStr, noteId, updates);

            applyLocal(scheduleDialog.noteId, {
                startTime: draft.startTime,
                endTime: draft.endTime,
            });

            if (draft.text && draft.text !== scheduleDialogNote?.text) {
                applyLocal(scheduleDialog.noteId, { text: draft.text });
            }

            if (scheduleDialogNote?.isCheckbox && draft.completed !== scheduleDialogNote.completed) {
                applyLocal(scheduleDialog.noteId, { completed: draft.completed });
            }
        },
        [
            scheduleDialog,
            selectedDateStr,
            onUpdateNote,
            onUpdateWeekNote,
            scheduleDialogNote,
        ],
    );

    const handleScheduleDelete = useCallback(() => {
        if (!scheduleDialog) return;
        if (scheduleDialog.dateStr === selectedDateStr) {
            onRemoveNote(scheduleDialog.noteId);
            return;
        }
        onRemoveWeekNote?.(scheduleDialog.dateStr, scheduleDialog.noteId);
    }, [scheduleDialog, selectedDateStr, onRemoveNote, onRemoveWeekNote]);

    /**
     * Notas completas dos dias da semana (subtarefas incluídas) para o
     * diálogo do bloco; a grade usa `timeBlockingNotesByDate`.
     */
    const scheduleDayNotesByDate = useMemo(() => {
        const source = weekNotesByDate ?? {};
        return {
            ...source,
            [selectedDateStr]: notes,
        };
    }, [weekNotesByDate, selectedDateStr, notes]);

    const timeBlockingNotesByDate = useMemo(() => {
        const source = weekNotesByDate ?? {};
        const result: Record<string, NoteBlock[]> = {};
        for (const [dateStr, dayNotes] of Object.entries(source)) {
            result[dateStr] = dayNotes.filter(
                (note) =>
                    !note.parentId &&
                    removeTags(note.text).trim().length > 0,
            );
        }
        return result;
    }, [weekNotesByDate]);

    /**
     * Time blocking: blocos de rotina (prévias dos dias futuros) entram junto
     * com as tarefas reais. A grade recebe um mapa único por dia.
     */
    const routineTimeBlockNotesByDate = useRoutineTimeBlocks(
        resolvedWeekDates,
        timeBlockingNotesByDate,
        { activeTag },
    );

    const backlogTagTexts = useMemo(
        () =>
            allBacklog.flatMap((item) => [
                item.text,
                ...(item.subtasks ?? []).map((subtask) => subtask.text),
            ]),
        [allBacklog],
    );

    const tagFilterTexts = useMemo(() => {
        const dayTexts = rawDayNotes.map((note) => note.text);
        if (isWeekMode) {
            return [...(weekTagFilterTexts ?? []), ...dayTexts, ...backlogTagTexts];
        }

        const visiblePreviewTexts = Object.values(previewsByDate)
            .flat()
            .map((item) => item.text);
        return [...dayTexts, ...visiblePreviewTexts, ...backlogTagTexts];
    }, [isWeekMode, weekTagFilterTexts, rawDayNotes, backlogTagTexts, previewsByDate]);

    // Filter notes for selected date display
    const isTimeBlockingMode = isWeekMode && weekLayout === "time-blocking";

    return (
        <div className={`calendar-view ${isTimeBlockingMode ? "calendar-view--time-blocking" : ""}`}>
            {/* Large Calendar Grid - Center (~65%) */}
            <div className="calendar-view-main">
                {!isWeekMode && (
                    <div className="calendar-view-header">
                        <div className="calendar-view-nav">
                            <button
                                className="calendar-nav-btn"
                                onClick={goToPrevMonth}
                                title="Mês anterior"
                            >
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                    <polyline points="15 18 9 12 15 6" />
                                </svg>
                            </button>
                            <h2 className="calendar-view-title">
                                {MONTH_LABELS_FULL[viewMonth.getMonth()]}
                            </h2>
                            <button
                                className="calendar-nav-btn"
                                onClick={goToNextMonth}
                                title="Próximo mês"
                            >
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                    <polyline points="9 18 15 12 9 6" />
                                </svg>
                            </button>
                        </div>
                        <MetasCarousel variant="calendar" onOpen={onOpenMetas} />
                        <div className="calendar-view-toggles">
                            {showGoToToday && (
                                <button
                                    className="btn btn-secondary calendar-view-today-btn"
                                    onClick={goToToday}
                                >
                                    Hoje
                                </button>
                            )}
                            {showMoonPhase && (
                                <MoonModeToggle
                                    isLunar={isLunarMode}
                                    onToggle={() => handleLunarToggle(!isLunarMode)}
                                />
                            )}
                        </div>
                    </div>
                )}

                {isWeekMode && weekLayout === "time-blocking" ? (
                    <TimeBlockingView
                        weekDates={resolvedWeekDates}
                        selectedDateStr={selectedDateStr}
                        notesByDate={routineTimeBlockNotesByDate}
                        dayNotesByDate={scheduleDayNotesByDate}
                        loading={weekNotesLoading}
                        onSelectDate={onSelectDate}
                        onNavigateWeek={(direction) => {
                            if (direction < 0) goToPrevWeek();
                            else goToNextWeek();
                        }}
                        onGoToToday={goToToday}
                        onSwitchToList={() => setWeekLayout("list")}
                        onUpdateNote={onUpdateWeekNote ?? (() => {})}
                        onMoveNote={onMoveWeekNoteSchedule ?? (() => {})}
                        onAddNote={(dateStr, initial) => {
                            void onAddWeekNote?.(dateStr, undefined, true, initial);
                        }}
                        onRemoveNote={onRemoveWeekNote ?? (() => {})}
                        onScheduleRoutine={onScheduleRoutine}
                        onUpdateRoutineText={onUpdateRoutineText}
                        onUpdateRoutine={onUpdateRoutine}
                        onRemoveRoutine={onRemoveRoutine}
                        onCreateSubtask={onCreateSubtask}
                        onAddRoutine={onAddRoutine}
                    />
                ) : isWeekMode ? (
                    <div className="calendar-week-layout">
                <div className="calendar-week-layout-top">
                    <div className="calendar-week-header-row">
                        <div className="calendar-view-nav">
                            <button
                                className="calendar-nav-btn"
                                onClick={goToPrevWeek}
                                title="Semana anterior"
                            >
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                    <polyline points="15 18 9 12 15 6" />
                                </svg>
                            </button>
                            <h2 className="calendar-view-title">
                                {weekTitle}
                            </h2>
                            <button
                                className="calendar-nav-btn"
                                onClick={goToNextWeek}
                                title="Próxima semana"
                            >
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                    <polyline points="9 18 15 12 9 6" />
                                </svg>
                            </button>
                        </div>
                        <MetasCarousel variant="week" onOpen={onOpenMetas} />
                        <div className="calendar-view-toggles">
                            {showGoToToday && (
                                <button
                                    className="btn btn-secondary calendar-view-today-btn"
                                    onClick={goToToday}
                                >
                                    Hoje
                                </button>
                            )}
                            <div
                                className="agenda-view-switcher calendar-week-layout-switcher"
                                role="group"
                                aria-label="Visualização da semana"
                            >
                                <button
                                    type="button"
                                    className="agenda-view-switcher-btn active"
                                    aria-pressed
                                    title="Semana em lista (ativa)"
                                >
                                    Lista
                                </button>
                                <button
                                    type="button"
                                    className="agenda-view-switcher-btn"
                                    onClick={() => setWeekLayout("time-blocking")}
                                    title="Abrir o Time blocking"
                                >
                                    Time blocking
                                </button>
                            </div>
                        </div>
                    </div>
                    <CalendarWeekView
                        weekDates={resolvedWeekDates}
                        selectedDateStr={selectedDateStr}
                        notesByDate={visibleWeekNotesByDate}
                        loading={weekNotesLoading}
                        onSelectDate={onSelectDate}
                        onAddNote={onAddWeekNote ?? (async () => null)}
                        onUpdateNote={onUpdateWeekNote ?? (() => {})}
                        onRemoveNote={onRemoveWeekNote ?? (() => {})}
                        onMoveToBacklog={onMoveWeekNoteToBacklog ?? (() => {})}
                        onEditSchedule={openScheduleDialog}
                        focusedNoteId={weekFocusedNoteId}
                        onFocused={onWeekNoteFocused ?? (() => {})}
                        checkboxStyle={checkboxStyle}
                        showMoonPhase={showMoonPhase}
                        lunarData={weekLunarData}
                    />
                </div>
                        <ResizeDivider
                            orientation="horizontal"
                            onPointerDown={weekBottomSplit.startResize}
                            isResizing={weekBottomSplit.isResizing}
                            onDoubleClick={weekBottomSplit.resetHeight}
                        />
                        <div
                            className="calendar-week-layout-bottom"
                            style={{ height: weekBottomSplit.height, minHeight: weekBottomSplit.height, maxHeight: weekBottomSplit.height, flex: "none" }}
                        >
                            <CalendarNotesCard
                                className="calendar-week-bottom-card calendar-week-today-card"
                                selectedDate={selectedDate}
                                notes={notes}
                                onAddNote={onAddNote}
                                onUpdateNote={onUpdateNote}
                                onRemoveNote={onRemoveNote}
                                onMoveNoteToBacklog={onMoveNoteToBacklog}
                                focusedNoteId={focusedNoteId}
                                setFocusedNoteId={setFocusedNoteId}
                                checkboxStyle={checkboxStyle}
                                tagFilterTexts={tagFilterTexts}
                                routinesOpen={routinesOpen}
                                onRoutinesOpenChange={setRoutinesOpen}
                                loading={!isDayNotesLoaded}
                                onEditSchedule={openScheduleDialog}
                            />
                            <CalendarBacklogCard
                                className="calendar-week-bottom-card calendar-week-backlog-card"
                                backlog={backlog}
                                onUpdateBacklog={onUpdateBacklog}
                                onMoveBacklogToNotes={onMoveBacklogToNotes}
                                onAddBacklogItem={onAddBacklogItem}
                                onRemoveBacklogItem={onRemoveBacklogItem}
                                focusedBacklogId={focusedBacklogId}
                                setFocusedBacklogId={setFocusedBacklogId}
                                checkboxStyle={checkboxStyle}
                            />
                        </div>
                    </div>
                ) : (
                <div className="calendar-view-grid">
                    {/* Weekday headers */}
                    <div className="calendar-weekdays">
                        {WEEKDAY_LABELS_SHORT.map((day) => (
                            <div key={day} className="calendar-weekday">{day}</div>
                        ))}
                    </div>

                    {/* Calendar days */}
                    <div className="calendar-days">
                        {calendarDays.map((day, index) => {
                            const lunar = isLunarMode ? localLunarData[day.dateStr] : undefined;
                            const principalPhase = showMoonPhase && !isLunarMode
                                ? principalPhases[day.dateStr]
                                : undefined;
                            const previewItems = previewItemsByDate[day.dateStr] ?? [];
                            const searchMiss = searchActive && previewItems.length === 0;
                            const season = isLunarMode ? null : getSeasonEventForDate(day.dateStr);
                            return (
                                <button
                                    key={index}
                                    className={`calendar-day-cell ${day.isCurrentMonth ? "" : "muted"} ${day.isToday ? "today" : ""} ${day.isSelected ? "selected" : ""} ${isLunarMode ? "lunar-mode-cell" : ""} ${searchMiss ? "search-miss" : ""}`}
                                    onClick={() => handleDayClick(day.date)}
                                >
                                    <div className="calendar-day-header">
                                        <span className="calendar-day-number">{day.date.getDate()}</span>
                                        {season && (
                                            <span className="calendar-day-season">
                                                {season.emoji}
                                                <span className="moon-tooltip">
                                                    {season.label} • {season.time}
                                                </span>
                                            </span>
                                        )}
                                    </div>

                                    {principalPhase && (
                                        <>
                                            <span className="day-moon" aria-hidden>
                                                {emojiByStage[principalPhase.stage]}
                                            </span>
                                            {principalPhase.signSymbol && (
                                                <span className="day-moon-sign" aria-hidden>
                                                    {principalPhase.signSymbol}
                                                </span>
                                            )}
                                            <span className="day-moon-tooltip" role="tooltip">
                                                {phaseLabels[principalPhase.stage]}
                                                {principalPhase.signSymbol && ` · ${principalPhase.signSymbol}`}
                                                {principalPhase.signName && ` ${principalPhase.signName}`}
                                            </span>
                                        </>
                                    )}

                                    {!isLunarMode && previewItems.length > 0 && (
                                        <div className="calendar-day-preview" aria-label="Resumo do dia">
                                            {previewItems.map((item) => (
                                                <div key={item.id} className="calendar-day-preview-item">
                                                    <span className={`calendar-day-preview-bullet ${item.isCheckbox ? "task" : "note"} ${item.completed ? "done" : ""}`} />
                                                    {isLunationNote(item.id, day.dateStr) && (
                                                        <span className="calendar-day-preview-moon" aria-label="Escrita em Lunações" title="Escrita em Lunações">
                                                            🌙
                                                        </span>
                                                    )}
                                                    {hasImportantTag(item.text) && (
                                                        <span className="calendar-day-preview-important" aria-label="Tarefa importante" title="Tarefa importante">
                                                            🔥
                                                        </span>
                                                    )}
                                                    <span className={`calendar-day-preview-text ${item.completed ? "done" : ""}`}>{removeTags(item.text)}</span>
                                                </div>
                                            ))}
                                        </div>
                                    )}

                                    {isLunarMode && lunar && (
                                        <div className="calendar-day-lunar-info" title={`${lunar.phaseLabel} • Iluminação: ${Math.round(lunar.illumination ?? 0)}%\nNasc: ${lunar.moonrise || '--'} • Pouso: ${lunar.moonset || '--'}`}>
                                            <div className="lunar-emoji">{lunar.emoji}</div>
                                            <div className="lunar-sign-display">
                                                {lunar.signSymbol || (lunar.sign ? lunar.sign.trim().split(" ")[0] : "•")}
                                            </div>
                                            <div className="lunar-details">
                                                <span className="lunar-phase-name">{lunar.phaseLabel}</span>
                                                <div className="lunar-times">
                                                    <span>↑ {lunar.moonrise || "--"}</span>
                                                    <span>↓ {lunar.moonset || "--"}</span>
                                                </div>
                                            </div>
                                        </div>
                                    )}
                                </button>
                            );
                        })}
                    </div>
                </div>
                )}
            </div>

            {/* Resize divider for sidebar */}
            {!isWeekMode && (
                <ResizeDivider
                    onPointerDown={calViewSidebar.startResize}
                    isResizing={calViewSidebar.isResizing}
                    onDoubleClick={calViewSidebar.resetWidth}
                />
            )}

            {/* Right Sidebar - Stacked Cards (~35%) */}
            {!isWeekMode && (
                <div
                    className="calendar-view-sidebar"
                    style={{ width: calViewSidebar.width, minWidth: calViewSidebar.width, maxWidth: calViewSidebar.width, flex: "none" }}
                >
                {/* Notes and Tasks Card */}
                <CalendarNotesCard
                    className="calendar-sidebar-card notes-card"
                    selectedDate={selectedDate}
                    notes={notes}
                    onAddNote={onAddNote}
                    onUpdateNote={onUpdateNote}
                    onRemoveNote={onRemoveNote}
                    onMoveNoteToBacklog={onMoveNoteToBacklog}
                    focusedNoteId={focusedNoteId}
                    setFocusedNoteId={setFocusedNoteId}
                    checkboxStyle={checkboxStyle}
                    tagFilterTexts={tagFilterTexts}
                    routinesOpen={routinesOpen}
                    onRoutinesOpenChange={setRoutinesOpen}
                    loading={!isDayNotesLoaded}
                    onEditSchedule={openScheduleDialog}
                />

                {showBacklogCard && (
                    <ResizeDivider
                        orientation="horizontal"
                        onPointerDown={backlogSplit.startResize}
                        isResizing={backlogSplit.isResizing}
                        onDoubleClick={backlogSplit.resetHeight}
                    />
                )}

                {showBacklogCard && (
                    <CalendarBacklogCard
                        className="calendar-sidebar-card backlog-card"
                        style={{ height: backlogSplit.height, maxHeight: "none" }}
                        backlog={backlog}
                        onUpdateBacklog={onUpdateBacklog}
                        onMoveBacklogToNotes={onMoveBacklogToNotes}
                        onAddBacklogItem={onAddBacklogItem}
                        onRemoveBacklogItem={onRemoveBacklogItem}
                        focusedBacklogId={focusedBacklogId}
                        setFocusedBacklogId={setFocusedBacklogId}
                        checkboxStyle={checkboxStyle}
                    />
                    )}
                </div>
            )}

            <TimeBlockingTaskDialog
                isOpen={scheduleDialog !== null}
                mode="edit"
                date={scheduleDialog?.dateStr ?? selectedDateStr}
                note={scheduleDialogNote}
                routine={scheduleDialogRoutine}
                dayNotes={scheduleDialogDayNotes}
                categories={allScheduleCategories}
                onClose={() => setScheduleDialog(null)}
                onSave={handleScheduleSave}
                onDelete={handleScheduleDelete}
                onSaveRoutine={onUpdateRoutine}
                onDeleteRoutine={onRemoveRoutine}
                onUpdateNote={(dateStr, noteId, updates) =>
                    onUpdateWeekNote?.(dateStr, noteId, updates)
                }
                onRemoveNote={onRemoveWeekNote}
                onCreateSubtask={onCreateSubtask}
            />
        </div>
    );
}
