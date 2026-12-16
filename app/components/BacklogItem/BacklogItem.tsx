import { useState, type KeyboardEvent } from "react";
import type { BacklogItem, BacklogSubtask, CheckboxStyle } from "@shared/types";
import { hasImportantTag } from "@shared/utils/tags";
import { useTags } from "@features/tags";
import { TaggedEditableCell } from "../TaggedEditableCell";
import {
  addSubtask,
  removeSubtask,
  updateSubtask,
} from "@features/backlog/domain/subtasks";

interface BacklogItemProps {
  item: BacklogItem;
  onUpdate: (updates: Partial<BacklogItem>) => void;
  onMoveToNotes: () => void;
  moveToNotesTitle?: string;
  onAddAfter: () => void;
  onRemove: () => void;
  checkboxStyle: CheckboxStyle;
  shouldFocus?: boolean;
  onFocused?: () => void;
}

export function BacklogItemComponent({
  item,
  onUpdate,
  onMoveToNotes,
  moveToNotesTitle = "Mover para Anotações",
  onAddAfter,
  onRemove,
  checkboxStyle,
  shouldFocus,
  onFocused,
}: BacklogItemProps) {
  const subtasks = item.subtasks ?? [];
  const hasSubtasks = subtasks.length > 0;
  const isImportant = hasImportantTag(item.text);
  const { activeTag, markPendingTag } = useTags();
  // Pendências iniciam sempre com as subtarefas recolhidas.
  const [isExpanded, setIsExpanded] = useState(false);
  const [focusedSubtaskId, setFocusedSubtaskId] = useState<string | null>(null);

  const handleExtraKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      onAddAfter();
      return true;
    }

    return false;
  };

  const handleAddSubtask = () => {
    const next = addSubtask(subtasks);
    const created = next[next.length - 1];
    if (created && activeTag) markPendingTag(created.id, activeTag);
    onUpdate({ subtasks: next });
    setFocusedSubtaskId(created?.id ?? null);
    setIsExpanded(true);
  };

  const handleSubtaskUpdate = (
    subtaskId: string,
    updates: Partial<BacklogSubtask>,
  ) => {
    onUpdate({ subtasks: updateSubtask(subtasks, subtaskId, updates) });
  };

  const handleSubtaskEnter = (subtaskId: string) => {
    const index = subtasks.findIndex((subtask) => subtask.id === subtaskId);
    const created = addSubtask([])[0];
    const next = [...subtasks];
    next.splice(index + 1, 0, created);
    if (created && activeTag) markPendingTag(created.id, activeTag);
    onUpdate({ subtasks: next });
    setFocusedSubtaskId(next[index + 1]?.id ?? null);
  };

  const handleSubtaskRemove = (subtaskId: string) => {
    onUpdate({ subtasks: removeSubtask(subtasks, subtaskId) });
  };

  return (
    <div className="backlog-item">
      <div className="flex items-center gap-2 flex-1">
        <span className="backlog-disclosure-slot">
          {hasSubtasks && (
            <button
              type="button"
              className={`note-disclosure ${isExpanded ? "open" : ""}`}
              aria-expanded={isExpanded}
              title={isExpanded ? "Recolher subtarefas" : "Mostrar subtarefas"}
              onMouseDown={(e) => e.preventDefault()}
              onTouchEnd={(e) => { e.preventDefault(); setIsExpanded((v) => !v); }}
              onClick={(e) => { e.preventDefault(); e.stopPropagation(); setIsExpanded((v) => !v); }}
            >
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <polyline points="9 6 15 12 9 18" />
              </svg>
            </button>
          )}
        </span>
        <div className="checkbox-stack">
          <input
            type="checkbox"
            className={`backlog-checkbox checkbox-input checkbox-${checkboxStyle}`}
            checked={item.completed}
            aria-label={
              item.completed
                ? `Marcar ${item.text || "pendência"} como não concluída`
                : `Concluir ${item.text || "pendência"}`
            }
            onChange={(e) => onUpdate({ completed: e.target.checked })}
            onMouseDown={(e) => e.stopPropagation()}
          />
          <button
            type="button"
            className="note-action-btn note-action-btn--subtask"
            title="Adicionar subtarefa"
            onMouseDown={(e) => e.preventDefault()}
            onTouchEnd={(e) => { e.preventDefault(); handleAddSubtask(); }}
            onClick={(e) => { e.preventDefault(); e.stopPropagation(); handleAddSubtask(); }}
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
        </div>
        <TaggedEditableCell
          commitKey={item.id}
          text={item.text}
          onTextChange={(text) => onUpdate({ text })}
          onEnter={onAddAfter}
          onBackspaceEmpty={onRemove}
          shouldFocus={shouldFocus}
          onFocused={onFocused}
          placeholder="Adicionar item..."
          className="flex-1 outline-none min-h-[1.5em]"
          completed={item.completed}
          extraKeyDown={handleExtraKeyDown}
        />
        {isImportant && (
          <span
            className="important-task-badge"
            title="Tarefa importante"
            aria-label="Tarefa importante"
          >
            🔥
          </span>
        )}
        <div className="note-actions">
          <button
            type="button"
            className="note-action-btn note-action-btn--to-notes"
            title={moveToNotesTitle}
            aria-label={moveToNotesTitle}
            onTouchEnd={(e) => { e.preventDefault(); onMoveToNotes(); }}
            onClick={(e) => { e.preventDefault(); e.stopPropagation(); onMoveToNotes(); }}
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M19 12H5M12 19l-7-7 7-7" />
            </svg>
          </button>
        </div>
      </div>

      {hasSubtasks && isExpanded && (
        <div className="subtask-children backlog-subtasks">
          {subtasks.map((subtask) => (
            <div key={subtask.id} className="backlog-subtask">
              <input
                type="checkbox"
                className={`backlog-checkbox checkbox-input checkbox-${checkboxStyle}`}
                checked={subtask.completed}
                aria-label={
                  subtask.completed
                    ? `Marcar ${subtask.text || "subtarefa"} como não concluída`
                    : `Concluir ${subtask.text || "subtarefa"}`
                }
                onChange={(e) =>
                  handleSubtaskUpdate(subtask.id, { completed: e.target.checked })
                }
                onMouseDown={(e) => e.stopPropagation()}
              />
              <TaggedEditableCell
                commitKey={subtask.id}
                text={subtask.text}
                onTextChange={(text) => handleSubtaskUpdate(subtask.id, { text })}
                onEnter={() => handleSubtaskEnter(subtask.id)}
                onBackspaceEmpty={() => handleSubtaskRemove(subtask.id)}
                shouldFocus={focusedSubtaskId === subtask.id}
                onFocused={() => setFocusedSubtaskId(null)}
                placeholder="Subtarefa..."
                className="flex-1 outline-none min-h-[1.5em]"
                completed={subtask.completed}
              />
              {hasImportantTag(subtask.text) && (
                <span
                  className="important-task-badge"
                  title="Tarefa importante"
                  aria-label="Tarefa importante"
                >
                  🔥
                </span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
