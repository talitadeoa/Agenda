import type { CSSProperties, ReactNode } from "react";
import type { BacklogItem, CheckboxStyle, NoteBlock } from "@shared/types";
import { MONTH_LABELS_FULL } from "@shared/constants";
import { formatDateForURL, isSameCalendarDay } from "@shared/utils/dateUtils";
import { isLunationNote } from "@shared/utils/lunarUtils";
import { NoteBlockComponent } from "~/components/NoteBlock";
import { BacklogItemComponent } from "~/components/BacklogItem";
import { CollapsibleSection } from "~/components/CollapsibleSection";
import { TagFilterBar } from "../TagFilterBar";
import {
    CollapsibleNoteList,
    type NoteDisclosure,
} from "~/components/CollapsibleNoteList";

interface CalendarCardHeaderProps {
    title: ReactNode;
    subtitle?: ReactNode;
    children: ReactNode;
}

function CalendarCardHeader({ title, subtitle, children }: CalendarCardHeaderProps) {
    return (
        <div className="calendar-sidebar-card-header">
            <div className="calendar-sidebar-card-header-content">
                <h3 className="calendar-sidebar-card-title">{title}</h3>
                {subtitle ? <div className="calendar-sidebar-card-subtitle">{subtitle}</div> : null}
            </div>
            <div className="calendar-sidebar-card-actions">{children}</div>
        </div>
    );
}

function PlusIcon() {
    return (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <line x1="12" y1="5" x2="12" y2="19" />
            <line x1="5" y1="12" x2="19" y2="12" />
        </svg>
    );
}

function CheckIcon() {
    return (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <polyline points="20 6 9 17 4 12" />
        </svg>
    );
}

interface CalendarCardActionProps {
    label: string;
    title: string;
    variant?: "primary" | "secondary";
    onClick: () => void;
    children: ReactNode;
}

function CalendarCardAction({
    label,
    title,
    variant = "primary",
    onClick,
    children,
}: CalendarCardActionProps) {
    return (
        <button
            className={`btn btn-sm calendar-sidebar-card-action ${variant === "primary" ? "btn-primary" : "btn-secondary"} inline-flex items-center gap-1.5`}
            onClick={onClick}
            title={title}
        >
            <span className="relative z-10 inline-flex items-center gap-1.5">
                {children}
                {label}
            </span>
        </button>
    );
}

interface CalendarNotesCardProps {
    className: string;
    style?: CSSProperties;
    selectedDate: Date;
    notes: NoteBlock[];
    onAddNote: (afterId?: string, isCheckbox?: boolean) => void;
    onUpdateNote: (id: string, updates: Partial<NoteBlock>) => void;
    onRemoveNote: (id: string) => void;
    onMoveNoteToBacklog: (id: string) => void;
    focusedNoteId: string | null;
    setFocusedNoteId: (id: string | null) => void;
    checkboxStyle: CheckboxStyle;
    tagFilterTexts?: Array<string | null | undefined>;
    routinesOpen?: boolean;
    onRoutinesOpenChange?: (open: boolean) => void;
    loading?: boolean;
    /** Define/edita o horário da tarefa (time blocking). */
    onEditSchedule?: (note: NoteBlock, dateStr?: string) => void;
}

export function CalendarNotesCard({
    className,
    style,
    selectedDate,
    notes,
    onAddNote,
    onUpdateNote,
    onRemoveNote,
    onMoveNoteToBacklog,
    focusedNoteId,
    setFocusedNoteId,
    checkboxStyle,
    tagFilterTexts,
    routinesOpen,
    onRoutinesOpenChange,
    loading = false,
    onEditSchedule,
}: CalendarNotesCardProps) {
    const routineNotes = notes.filter((note) => note.routineId);
    const regularNotes = notes.filter((note) => !note.routineId);
    const routineCheckboxes = routineNotes.filter((note) => note.isCheckbox);
    const routineDone = routineCheckboxes.filter((note) => note.completed).length;

    const isToday = isSameCalendarDay(selectedDate, new Date());
    const selectedDateStr = formatDateForURL(selectedDate);

    const renderNoteRow = (note: NoteBlock, disclosure: NoteDisclosure) => (
        <NoteBlockComponent
            note={note}
            onUpdate={(updates) => onUpdateNote(note.id, updates)}
            onAddAfter={(isCheckbox) => { onAddNote(note.id, isCheckbox); return ""; }}
            onRemove={() => onRemoveNote(note.id)}
            onMoveToBacklog={() => onMoveNoteToBacklog(note.id)}
            hasChildren={disclosure.hasChildren}
            isExpanded={disclosure.isExpanded}
            onToggleExpanded={disclosure.onToggleExpanded}
            shouldFocus={focusedNoteId === note.id}
            onFocused={() => setFocusedNoteId(null)}
            checkboxStyle={checkboxStyle}
            isLunation={isLunationNote(note.id, selectedDateStr)}
            onEditSchedule={
                onEditSchedule
                    ? () => onEditSchedule(note, selectedDateStr)
                    : undefined
            }
        />
    );

    return (
        <div className={className} style={style}>
            <CalendarCardHeader
                title={`${selectedDate.getDate()} de ${MONTH_LABELS_FULL[selectedDate.getMonth()]}`}
            >
                <CalendarCardAction
                    label="Nota"
                    title="Adicionar Nota"
                    onClick={() => onAddNote(undefined, false)}
                >
                    <PlusIcon />
                </CalendarCardAction>
                <CalendarCardAction
                    label="Tarefa"
                    title="Adicionar Tarefa"
                    onClick={() => onAddNote(undefined, true)}
                >
                    <CheckIcon />
                </CalendarCardAction>
            </CalendarCardHeader>
            <TagFilterBar
                className="tag-filter-bar--calendar-card"
                visibleTexts={tagFilterTexts}
            />
            <div className="calendar-sidebar-card-content">
                {notes.length > 0 ? (
                    <>
                        {routineNotes.length > 0 && (
                            <CollapsibleSection
                                key={selectedDateStr}
                                title="Rotinas"
                                defaultOpen={isToday}
                                open={routinesOpen}
                                onOpenChange={onRoutinesOpenChange}
                                badge={
                                    routineCheckboxes.length > 0
                                        ? `${routineDone}/${routineCheckboxes.length}`
                                        : routineNotes.length
                                }
                            >
                                <CollapsibleNoteList notes={routineNotes} renderNote={renderNoteRow} />
                            </CollapsibleSection>
                        )}
                        <CollapsibleNoteList notes={regularNotes} renderNote={renderNoteRow} />
                    </>
                ) : (
                    <div className="calendar-sidebar-empty">
                        {loading ? "Carregando…" : "Nenhuma nota para este dia"}
                    </div>
                )}
            </div>
        </div>
    );
}

interface CalendarBacklogCardProps {
    className: string;
    style?: CSSProperties;
    backlog: BacklogItem[];
    onUpdateBacklog: (id: string, updates: Partial<BacklogItem>) => void;
    onMoveBacklogToNotes: (id: string) => void;
    onAddBacklogItem: (afterId?: string, initial?: Partial<BacklogItem>) => string;
    onRemoveBacklogItem: (id: string) => void;
    focusedBacklogId: string | null;
    setFocusedBacklogId: (id: string | null) => void;
    checkboxStyle: CheckboxStyle;
}

export function CalendarBacklogCard({
    className,
    style,
    backlog,
    onUpdateBacklog,
    onMoveBacklogToNotes,
    onAddBacklogItem,
    onRemoveBacklogItem,
    focusedBacklogId,
    setFocusedBacklogId,
    checkboxStyle,
}: CalendarBacklogCardProps) {
    return (
        <div className={className} style={style}>
            <CalendarCardHeader title="Pendências">
                <CalendarCardAction
                    label="Item"
                    title="Adicionar pendência"
                    variant="secondary"
                    onClick={() => {
                        const newId = onAddBacklogItem(undefined);
                        setFocusedBacklogId(newId);
                    }}
                >
                    <PlusIcon />
                </CalendarCardAction>
            </CalendarCardHeader>
            <div className="calendar-sidebar-card-content">
                {backlog.length > 0 ? (
                    backlog.map((item) => (
                        <BacklogItemComponent
                            key={item.id}
                            item={item}
                            onUpdate={(updates) => onUpdateBacklog(item.id, updates)}
                            onMoveToNotes={() => onMoveBacklogToNotes(item.id)}
                            onAddAfter={() => {
                                const newId = onAddBacklogItem(item.id);
                                setFocusedBacklogId(newId);
                            }}
                            onRemove={() => onRemoveBacklogItem(item.id)}
                            checkboxStyle={checkboxStyle}
                            shouldFocus={focusedBacklogId === item.id}
                            onFocused={() => setFocusedBacklogId(null)}
                        />
                    ))
                ) : (
                    <div className="calendar-sidebar-empty">
                        Nenhuma pendência
                    </div>
                )}
            </div>
        </div>
    );
}
