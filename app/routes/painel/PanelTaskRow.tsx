import { useState } from "react";
import { Link } from "react-router";
import type { CheckboxStyle, NoteBlock } from "@shared/types";
import { TaggedEditableCell } from "~/components/TaggedEditableCell";
import type { PanelTaskItem } from "./panelViewModel";

interface PanelTaskRowProps {
  task: PanelTaskItem;
  checkboxStyle: CheckboxStyle;
  openDayPath: string;
  focusedNoteId: string | null;
  onUpdateNote: (id: string, updates: Partial<NoteBlock>) => void;
  onRemoveNote: (id: string) => void;
  onAddTask: (afterId?: string) => void;
  onAddSubtask: (parentId: string) => void;
  onFocused: (id: string | null) => void;
}

function TaskCheckbox({
  checked,
  checkboxStyle,
  label,
  onChange,
}: {
  checked: boolean;
  checkboxStyle: CheckboxStyle;
  label: string;
  onChange: (checked: boolean) => void;
}) {
  return (
    <input
      type="checkbox"
      className={`checkbox-input checkbox-${checkboxStyle} panel-task-checkbox`}
      checked={checked}
      onChange={(event) => onChange(event.target.checked)}
      aria-label={label}
    />
  );
}

export function PanelTaskRow({
  task,
  checkboxStyle,
  openDayPath,
  focusedNoteId,
  onUpdateNote,
  onRemoveNote,
  onAddTask,
  onAddSubtask,
  onFocused,
}: PanelTaskRowProps) {
  const [expanded, setExpanded] = useState(false);
  const hasSubtasks = task.subtasks.length > 0;
  const timeLabel = task.startTime
    ? task.endTime
      ? `${task.startTime}–${task.endTime}`
      : task.startTime
    : null;

  return (
    <li
      className="panel-task"
      data-completed={task.completed ? "true" : "false"}
      data-important={task.isImportant ? "true" : "false"}
    >
      <div className="panel-task-row">
        <TaskCheckbox
          checked={task.completed}
          checkboxStyle={checkboxStyle}
          label={
            task.completed
              ? `Marcar ${task.text} como não concluída`
              : `Concluir ${task.text}`
          }
          onChange={(completed) => onUpdateNote(task.id, { completed })}
        />

        <TaggedEditableCell
          commitKey={task.id}
          text={task.text}
          onTextChange={(text) => onUpdateNote(task.id, { text })}
          onEnter={() => onAddTask(task.id)}
          onBackspaceEmpty={() => onRemoveNote(task.id)}
          shouldFocus={focusedNoteId === task.id}
          onFocused={() => onFocused(null)}
          placeholder="Nova tarefa"
          className="panel-task-text"
          completed={task.completed}
        />

        {task.isImportant && (
          <span
            className="important-task-badge"
            title="Tarefa importante"
            aria-label="Tarefa importante"
          >
            🔥
          </span>
        )}

        {timeLabel && <span className="panel-task-time">{timeLabel}</span>}

        {hasSubtasks ? (
          <button
            type="button"
            className="panel-task-subtoggle"
            aria-expanded={expanded}
            title={expanded ? "Recolher subtarefas" : "Mostrar subtarefas"}
            onClick={() => setExpanded((value) => !value)}
          >
            <span>
              {task.subtaskCompleted}/{task.subtaskTotal}
            </span>
            <svg
              width="12"
              height="12"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              aria-hidden="true"
              className={`panel-task-chevron${expanded ? " is-expanded" : ""}`}
            >
              <polyline points="9 6 15 12 9 18" />
            </svg>
          </button>
        ) : (
          <button
            type="button"
            className="panel-task-add-subtask"
            title="Adicionar subtarefa"
            aria-label={`Adicionar subtarefa em ${task.text}`}
            onClick={() => {
              setExpanded(true);
              onAddSubtask(task.id);
            }}
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <line x1="8" y1="6" x2="21" y2="6" />
              <line x1="8" y1="12" x2="21" y2="12" />
              <line x1="8" y1="18" x2="21" y2="18" />
              <line x1="3" y1="6" x2="3.01" y2="6" />
              <line x1="3" y1="12" x2="3.01" y2="12" />
              <line x1="3" y1="18" x2="3.01" y2="18" />
            </svg>
          </button>
        )}

        <Link
          to={openDayPath}
          className="panel-task-open-day"
          title="Abrir no dia"
          aria-label={`Abrir ${task.text} no dia`}
        >
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M7 17 17 7" />
            <path d="M8 7h9v9" />
          </svg>
        </Link>
      </div>

      {hasSubtasks && expanded && (
        <ul className="panel-subtasks">
          {task.subtasks.map((subtask) => (
            <li key={subtask.id} className="panel-subtask">
              <TaskCheckbox
                checked={subtask.completed}
                checkboxStyle={checkboxStyle}
                label={
                  subtask.completed
                    ? `Marcar ${subtask.text} como não concluída`
                    : `Concluir ${subtask.text}`
                }
                onChange={(completed) =>
                  onUpdateNote(subtask.id, { completed })
                }
              />
              <TaggedEditableCell
                commitKey={subtask.id}
                text={subtask.text}
                onTextChange={(text) => onUpdateNote(subtask.id, { text })}
                onEnter={() => {
                  setExpanded(true);
                  onAddSubtask(task.id);
                }}
                onBackspaceEmpty={() => onRemoveNote(subtask.id)}
                shouldFocus={focusedNoteId === subtask.id}
                onFocused={() => onFocused(null)}
                placeholder="Subtarefa"
                className="panel-task-text panel-subtask-text"
                completed={subtask.completed}
              />
            </li>
          ))}
          <li className="panel-subtask-add-row">
            <button
              type="button"
              className="panel-inline-add"
              onClick={() => {
                setExpanded(true);
                onAddSubtask(task.id);
              }}
            >
              + Subtarefa
            </button>
          </li>
        </ul>
      )}
    </li>
  );
}
