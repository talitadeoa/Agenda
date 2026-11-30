import { useEffect, useMemo, useState, type PointerEvent as ReactPointerEvent } from "react";
import type { CheckboxStyle, LunarDayInfo, NoteBlock } from "@shared/types";
import { formatDayTitleCompact, isSameCalendarDay } from "@shared/utils/dateUtils";
import { ConfirmDialog, SwipeToDeleteRow } from "@shared/ui";
import { useConfirmDialog } from "@shared/hooks/useConfirmDialog";
import { useDragReorder } from "@features/interaction";
import { useBacklog } from "@features/backlog";
import { useNotes } from "@features/notes";
import { CollapsibleSection, DayMoodBadge, LunarNotesAccordion, MetasCarousel, NoteBlockComponent, TagFilterBar } from "~/components";
import { partitionNotesByRoutine } from "./application/use-cases/routineNotesUseCases";
import { isLunationNote } from "@shared/utils/lunarUtils";
import {
  collectDescendantIds,
  groupNotesByParent,
  resolveCollapsedParentId,
} from "@features/notes/domain/subtasks";

interface AgendaNotesContentProps {
  calendarMode: "classic" | "lunar";
  showMobileAgendaShell: boolean;
  selectedDate: Date;
  selectedDateStr: string;
  lunarNotesByDate: Record<string, NoteBlock[]>;
  lunarData: Record<string, LunarDayInfo>;
  lunarNotesLoading: boolean;
  onNavigateToDate: (date: Date) => void;
  onToggleLunarNoteCompletion: (
    noteId: string,
    dateStr: string,
    completed: boolean,
  ) => void;
  onOpenMetas: () => void;
  checkboxStyle: CheckboxStyle;
  filteredNotes: NoteBlock[];
  completedCount: number;
  totalCheckboxes: number;
  focusedNoteId: string | null;
  setFocusedNoteId: (id: string | null) => void;
  onUpdateNote: (id: string, updates: Partial<NoteBlock>) => void;
  onAddNote: (afterId?: string, isCheckbox?: boolean) => Promise<string | null>;
  onRemoveNote: (id: string) => void;
  onReorderNote: (fromId: string, toId: string) => void;
  onMoveNoteToBacklog: (id: string) => void;
  onIndentNote: (id: string) => void;
  onOutdentNote: (id: string) => void;
  expandedNoteIds: string[];
  onToggleExpanded: (id: string) => void;
  onAddChildNote: (id: string) => void;
  routineSectionOpen: boolean;
  onRoutineSectionOpenChange: (open: boolean) => void;
}

export function AgendaNotesContent({
  calendarMode,
  showMobileAgendaShell,
  selectedDate,
  selectedDateStr,
  lunarNotesByDate,
  lunarData,
  lunarNotesLoading,
  onNavigateToDate,
  onToggleLunarNoteCompletion,
  onOpenMetas,
  checkboxStyle,
  filteredNotes,
  completedCount,
  totalCheckboxes,
  focusedNoteId,
  setFocusedNoteId,
  onUpdateNote,
  onAddNote,
  onRemoveNote,
  onReorderNote,
  onMoveNoteToBacklog,
  onIndentNote,
  onOutdentNote,
  expandedNoteIds,
  onToggleExpanded,
  onAddChildNote,
  routineSectionOpen,
  onRoutineSectionOpenChange,
}: AgendaNotesContentProps) {
  const { draggingId, overId, startPress } = useDragReorder({
    onReorder: onReorderNote,
  });

  const deleteDialog = useConfirmDialog<string>();
  const { notes: dayNotes } = useNotes();
  const { backlog } = useBacklog();
  const isToday = isSameCalendarDay(selectedDate, new Date());
  const tagFilterTexts = useMemo(
    () => [
      ...dayNotes.map((note) => note.text),
      ...backlog.flatMap((item) => [
        item.text,
        ...(item.subtasks ?? []).map((subtask) => subtask.text),
      ]),
    ],
    [dayNotes, backlog],
  );
  // As escolhas manuais por item ficam por dia e são zeradas ao trocar a data.
  const [routineOverrides, setRoutineOverrides] = useState<Map<string, boolean>>(
    new Map(),
  );

  useEffect(() => {
    setRoutineOverrides(new Map());
  }, [selectedDateStr]);

  if (calendarMode === "lunar") {
    return (
      <LunarNotesAccordion
        selectedDate={selectedDate}
        selectedDateStr={selectedDateStr}
        notesByDate={lunarNotesByDate}
        lunarData={lunarData}
        loading={lunarNotesLoading}
        onNavigateToDate={onNavigateToDate}
        onToggleCompletion={onToggleLunarNoteCompletion}
        checkboxStyle={checkboxStyle}
      />
    );
  }

  const { regularNotes, routineNotes } = partitionNotesByRoutine(filteredNotes);
  const routineCheckboxes = routineNotes.filter(
    (note) => note.isCheckbox && !note.parentId,
  );
  const routineDone = routineCheckboxes.filter((note) => note.completed).length;
  const { roots, childrenByParent: regularChildrenByParent } =
    groupNotesByParent(regularNotes);
  const { roots: routineRoots, childrenByParent: routineChildrenByParent } =
    groupNotesByParent(routineNotes);
  const childrenByParent = {
    ...regularChildrenByParent,
    ...routineChildrenByParent,
  };

  const requestRemove = (id: string) => {
    if (collectDescendantIds(filteredNotes, id).length > 0) {
      deleteDialog.request(id);
      return;
    }
    onRemoveNote(id);
  };

  const allSubtasksCompleted = (note: NoteBlock) => {
    const children = childrenByParent[note.id] ?? [];
    return children.length > 0 && children.every((child) => child.completed);
  };

  const isNoteExpanded = (note: NoteBlock) =>
    note.routineId
      ? routineOverrides.get(note.id) ??
        (isToday && !allSubtasksCompleted(note))
      : expandedNoteIds.includes(note.id);

  const toggleNoteExpanded = (note: NoteBlock) => {
    if (!note.routineId) {
      onToggleExpanded(note.id);
      return;
    }
    setRoutineOverrides((prev) => {
      const next = new Map(prev);
      next.set(note.id, !(next.get(note.id) ?? isToday));
      return next;
    });
  };

  const handleNoteUpdate = (note: NoteBlock, updates: Partial<NoteBlock>) => {
    onUpdateNote(note.id, updates);

    if (updates.completed !== true) return;
    const parentId = resolveCollapsedParentId(filteredNotes, note.id, true);
    const parent = parentId
      ? filteredNotes.find((item) => item.id === parentId)
      : undefined;
    if (parent && isNoteExpanded(parent)) toggleNoteExpanded(parent);
  };

  const renderNoteRow = (note: NoteBlock) => {
    const isReorderable = !note.routineId && !note.parentId;

    const block = (
      <NoteBlockComponent
        note={note}
        onUpdate={(updates) => handleNoteUpdate(note, updates)}
        onAddAfter={(isCheckbox) => {
          void onAddNote(note.id, isCheckbox);
          return "";
        }}
        onRemove={() => requestRemove(note.id)}
        onMoveToBacklog={() => onMoveNoteToBacklog(note.id)}
        onIndent={!note.routineId ? () => onIndentNote(note.id) : undefined}
        onOutdent={note.parentId && !note.routineId ? () => onOutdentNote(note.id) : undefined}
        onAddChild={
          note.isCheckbox && !note.parentId && !note.routineId
            ? () => onAddChildNote(note.id)
            : undefined
        }
        hasChildren={(childrenByParent[note.id] ?? []).length > 0}
        isExpanded={isNoteExpanded(note)}
        onToggleExpanded={() => toggleNoteExpanded(note)}
        shouldFocus={focusedNoteId === note.id}
        onFocused={() => setFocusedNoteId(null)}
        checkboxStyle={checkboxStyle}
        isLunation={isLunationNote(note.id, selectedDateStr)}
      />
    );

    const rowClassName = [
      "reorder-row",
      draggingId === note.id ? "dragging" : "",
      overId === note.id && draggingId !== note.id ? "drop-target" : "",
    ]
      .filter(Boolean)
      .join(" ");

    const rowProps = {
      "data-reorder-id": isReorderable ? note.id : undefined,
      className: rowClassName,
      onPointerDown: isReorderable
        ? (e: ReactPointerEvent<HTMLDivElement>) => startPress(e, note.id)
        : undefined,
    };

    if (!showMobileAgendaShell) {
      return (
        <div key={note.id} {...rowProps}>
          {block}
        </div>
      );
    }

    return (
      <div key={note.id} {...rowProps}>
        <SwipeToDeleteRow onDelete={() => requestRemove(note.id)}>
          {block}
        </SwipeToDeleteRow>
      </div>
    );
  };

  return (
    <>
      {!showMobileAgendaShell && (
        <div className="px-4 md:px-8 py-4 md:py-6 border-b border-theme-border notes-day-header">
          <div className="notes-day-title-group">
            <h1 className="notes-day-title text-lg md:text-xl font-semibold text-theme-text-primary">
              {formatDayTitleCompact(selectedDate)}
            </h1>
            <DayMoodBadge date={selectedDate} />
          </div>
          <MetasCarousel variant="notes" onOpen={onOpenMetas} />
          <div className="flex items-center gap-2">
            <button
              className="btn btn-primary notes-action-btn"
              title="Adicionar Nota (Cmd+Shift+Enter)"
              onClick={() => {
                void onAddNote(undefined, false);
              }}
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
              Nota
            </button>
            <button
              className="btn btn-primary notes-action-btn"
              title="Adicionar Tarefa (Cmd+Enter)"
              onClick={() => {
                void onAddNote(undefined, true);
              }}
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <polyline points="20 6 9 17 4 12" />
              </svg>
              Tarefa
            </button>
          </div>
        </div>
      )}

      {!showMobileAgendaShell && totalCheckboxes > 0 && (
        <div className="px-4 md:px-8 py-3 bg-theme-surface-muted">
          <span className="text-sm text-theme-text-secondary">
            {completedCount}/{totalCheckboxes} concluídos
          </span>
        </div>
      )}

      <div
        className={`notes-container ${
          showMobileAgendaShell ? "notes-container-mobile" : ""
        }`}
      >
        <TagFilterBar
          className="tag-filter-bar--notes"
          visibleTexts={tagFilterTexts}
        />
        {routineNotes.length > 0 && (
          <CollapsibleSection
            key={selectedDateStr}
            title="Rotinas"
            defaultOpen={isToday}
            open={routineSectionOpen}
            onOpenChange={onRoutineSectionOpenChange}
            badge={
              routineCheckboxes.length > 0
                ? `${routineDone}/${routineCheckboxes.length}`
                : routineNotes.length
            }
          >
            {routineRoots.map((note) => {
              const children = routineChildrenByParent[note.id] ?? [];
              return (
                <div key={note.id} className="subtask-group">
                  {renderNoteRow(note)}
                  {children.length > 0 && isNoteExpanded(note) && (
                    <div className="subtask-children">
                      {children.map(renderNoteRow)}
                    </div>
                  )}
                </div>
              );
            })}
          </CollapsibleSection>
        )}
        {roots.map((note) => {
          const children = childrenByParent[note.id] ?? [];
          return (
            <div key={note.id} className="subtask-group">
              {renderNoteRow(note)}
              {children.length > 0 && expandedNoteIds.includes(note.id) && (
                <div className="subtask-children">
                  {children.map(renderNoteRow)}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <ConfirmDialog
        isOpen={deleteDialog.isOpen}
        title="Excluir tarefa com subtarefas"
        message="Esta tarefa tem subtarefas que também serão excluídas. Continuar?"
        confirmLabel="Excluir"
        onConfirm={() => deleteDialog.confirm((id) => onRemoveNote(id))}
        onCancel={deleteDialog.close}
      />
    </>
  );
}
