import { useRef, type KeyboardEvent, type MouseEvent as ReactMouseEvent } from "react";
import type { NoteBlock, CheckboxStyle } from "@shared/types";
import { hasImportantTag } from "@shared/utils/tags";
import { TaggedEditableCell } from "../TaggedEditableCell";

interface NoteBlockProps {
  note: NoteBlock;
  onUpdate: (updates: Partial<NoteBlock>) => void;
  onAddAfter: (isCheckbox: boolean) => string;
  onRemove: () => void;
  onMoveToBacklog: () => void;
  onIndent?: () => void;
  onOutdent?: () => void;
  onAddChild?: () => void;
  hasChildren?: boolean;
  isExpanded?: boolean;
  onToggleExpanded?: () => void;
  shouldFocus: boolean;
  onFocused: () => void;
  checkboxStyle: CheckboxStyle;
  isLunation?: boolean;
  /** Abre o editor de horário (time blocking) da tarefa. */
  onEditSchedule?: () => void;
}

export function NoteBlockComponent({
  note,
  onUpdate,
  onAddAfter,
  onRemove,
  onMoveToBacklog,
  onIndent,
  onOutdent,
  onAddChild,
  hasChildren,
  isExpanded,
  onToggleExpanded,
  shouldFocus,
  onFocused,
  checkboxStyle,
  isLunation = false,
  onEditSchedule,
}: NoteBlockProps) {
  const pressRef = useRef<{ x: number; y: number } | null>(null);
  const isImportant = hasImportantTag(note.text);

  const handleBlockPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    pressRef.current = { x: event.clientX, y: event.clientY };
  };

  const handleBlockClick = (event: ReactMouseEvent<HTMLDivElement>) => {
    const press = pressRef.current;
    pressRef.current = null;
    if (!hasChildren || !onToggleExpanded) return;

    // Arrastar para reordenar não deve abrir/fechar as subtarefas.
    if (
      press &&
      (Math.abs(event.clientX - press.x) > 8 ||
        Math.abs(event.clientY - press.y) > 8)
    ) {
      return;
    }

    const target = event.target as HTMLElement;
    if (target.closest("button, input, textarea, select, a")) return;

    if (target.closest("[data-note-badge='true']") && isExpanded) return;

    // Texto de tarefa aberta continua editando; recolhida, o clique expande.
    if (target.closest("[contenteditable='true'], .tagged-text-view") && isExpanded) return;

    onToggleExpanded();
  };

  const handleExtraKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
      e.preventDefault();
      e.stopPropagation();
      onAddAfter(!e.shiftKey);
      return true;
    }

    if (e.key === "Tab" && e.shiftKey) {
      if (onOutdent && note.parentId) {
        e.preventDefault();
        onOutdent();
        return true;
      }
      return false;
    }

    if (e.key === "Tab") {
      if (onIndent && note.isCheckbox) {
        e.preventDefault();
        onIndent();
        return true;
      }
      e.preventDefault();
      const selection = window.getSelection();
      if (selection && selection.rangeCount > 0) {
        const range = selection.getRangeAt(0);
        range.deleteContents();
        const spaces = document.createTextNode("    ");
        range.insertNode(spaces);
        range.setStartAfter(spaces);
        range.collapse(true);
        selection.removeAllRanges();
        selection.addRange(range);
        onUpdate({ text: e.currentTarget.textContent || "" });
      }
      return true;
    }

    return false;
  };

  return (
    <div
      className={`note-block ${note.parentId ? "note-block--subtask" : ""}`}
      onPointerDown={handleBlockPointerDown}
      onClick={handleBlockClick}
    >
      <div className="flex items-start gap-2 md:gap-3">
        <span className="note-disclosure-slot">
          {hasChildren && (
            <button
              type="button"
              className={`note-disclosure ${isExpanded ? "open" : ""}`}
              aria-expanded={isExpanded}
              title={isExpanded ? "Recolher subtarefas" : "Mostrar subtarefas"}
              onMouseDown={(e) => e.preventDefault()}
              onTouchEnd={(e) => { e.preventDefault(); onToggleExpanded?.(); }}
              onClick={(e) => { e.preventDefault(); e.stopPropagation(); onToggleExpanded?.(); }}
            >
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <polyline points="9 6 15 12 9 18" />
              </svg>
            </button>
          )}
        </span>
        {note.isCheckbox && (
          <div className="checkbox-stack">
            <input
              type="checkbox"
              className={`note-checkbox checkbox-input checkbox-${checkboxStyle}`}
              checked={note.completed}
              onChange={(e) => onUpdate({ completed: e.target.checked })}
              onMouseDown={(e) => e.stopPropagation()}
            />
            {onAddChild && (
              <button
                type="button"
                className="note-action-btn note-action-btn--subtask"
                title="Adicionar subtarefa"
                onMouseDown={(e) => e.preventDefault()}
                onTouchEnd={(e) => { e.preventDefault(); onAddChild(); }}
                onClick={(e) => { e.preventDefault(); e.stopPropagation(); onAddChild(); }}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                  <line x1="8" y1="6" x2="21" y2="6" />
                  <line x1="8" y1="12" x2="21" y2="12" />
                  <line x1="8" y1="18" x2="21" y2="18" />
                  <line x1="3" y1="6" x2="3.01" y2="6" />
                  <line x1="3" y1="12" x2="3.01" y2="12" />
                  <line x1="3" y1="18" x2="3.01" y2="18" />
                </svg>
              </button>
            )}
          </div>
        )}
        <TaggedEditableCell
          commitKey={note.id}
          text={note.text}
          onTextChange={(text) => onUpdate({ text })}
          onEnter={() => onAddAfter(note.isCheckbox)}
          onBackspaceEmpty={onRemove}
          shouldFocus={shouldFocus}
          onFocused={onFocused}
          placeholder="Digite aqui..."
          className="flex-1 outline-none min-h-[1.5em]"
          completed={note.completed}
          readOnly={Boolean(hasChildren) && !isExpanded}
          extraKeyDown={handleExtraKeyDown}
        />
        {isImportant && (
          <span
            className="important-task-badge"
            data-note-badge="true"
            title="Tarefa importante"
            aria-label="Tarefa importante"
          >
            🔥
          </span>
        )}
        {isLunation && (
          <span
            className="note-lunation-badge"
            title="Escrita em Lunações"
            aria-label="Escrita em Lunações"
          >
            🌙
          </span>
        )}
        <div className="note-actions">
          {!note.parentId && onEditSchedule && (
            <button
              type="button"
              className={`note-action-btn note-action-btn--schedule ${note.startTime ? "has-time" : ""}`}
              title={note.startTime ? `Horário: ${note.startTime}–${note.endTime ?? ""}` : "Definir horário"}
              aria-label={note.startTime ? "Editar horário da tarefa" : "Definir horário da tarefa"}
              onMouseDown={(e) => e.preventDefault()}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onEditSchedule();
              }}
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <circle cx="12" cy="12" r="9" />
                <polyline points="12 7 12 12 15.5 14" />
              </svg>
              {note.startTime && (
                <span className="note-schedule-label">{note.startTime}</span>
              )}
            </button>
          )}
          {!note.parentId && !isLunation && (
            <button
              type="button"
              className="note-action-btn note-action-btn--to-backlog"
              title="Mover para Pendências"
              onTouchEnd={(e) => { e.preventDefault(); onMoveToBacklog(); }}
              onClick={(e) => { e.preventDefault(); e.stopPropagation(); onMoveToBacklog(); }}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M5 12h14M12 5l7 7-7 7" />
              </svg>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
