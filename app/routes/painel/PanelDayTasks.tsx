import { Link } from "react-router";
import type { CheckboxStyle, NoteBlock } from "@shared/types";
import { formatDayTitle } from "@shared/utils/dateUtils";
import { CollapsibleSection } from "~/components";
import { PanelTaskRow } from "./PanelTaskRow";
import type { PanelTaskGroup } from "./panelViewModel";

interface PanelDayTasksProps {
  selectedDate: Date;
  group: PanelTaskGroup;
  loaded: boolean;
  openDayPath: string;
  checkboxStyle: CheckboxStyle;
  focusedNoteId: string | null;
  onFocused: (id: string | null) => void;
  onUpdateNote: (id: string, updates: Partial<NoteBlock>) => void;
  onRemoveNote: (id: string) => void;
  onAddTask: (afterId?: string) => void;
  onAddSubtask: (parentId: string) => void;
  onMoveToBacklog: (id: string) => void;
}

export function PanelDayTasks({
  selectedDate,
  group,
  loaded,
  openDayPath,
  checkboxStyle,
  focusedNoteId,
  onFocused,
  onUpdateNote,
  onRemoveNote,
  onAddTask,
  onAddSubtask,
  onMoveToBacklog,
}: PanelDayTasksProps) {
  const progressTasks = [...group.open, ...group.completed].filter(
    (task) => task.text.trim().length > 0,
  );
  const total = progressTasks.length;
  const completed = progressTasks.filter((task) => task.completed).length;
  const percentage = total > 0 ? Math.round((completed / total) * 100) : 0;
  const isEmpty = group.open.length === 0 && group.completed.length === 0;

  return (
    <section className="panel-card panel-tasks" aria-label="Tarefas do dia">
      <header className="panel-tasks-head">
        <div className="panel-tasks-heading">
          <h2 className="panel-card-title">Tarefas do dia</h2>
          <span className="panel-date-label">
            {formatDayTitle(selectedDate, { includeYear: false })}
          </span>
        </div>
        <div className="panel-tasks-actions">
          <Link
            className="panel-open-day-link"
            to={openDayPath}
            title="Abrir dia"
            aria-label="Abrir dia"
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M7 17 17 7" />
              <path d="M7 7h10v10" />
            </svg>
          </Link>
        </div>
      </header>

      {loaded && total > 0 && (
        <div className="panel-tasks-progress">
          <span
            className="panel-progress-track"
            role="progressbar"
            aria-label="Progresso das tarefas do dia"
            aria-valuemin={0}
            aria-valuemax={total}
            aria-valuenow={completed}
          >
            <span
              className="panel-progress-fill"
              style={{ width: `${percentage}%` }}
            />
          </span>
          <span className="panel-progress-label">
            {completed}/{total} concluídas
          </span>
        </div>
      )}

      {!loaded ? (
        <p className="panel-loading">Carregando tarefas…</p>
      ) : isEmpty ? (
        <p className="panel-empty">Nenhuma tarefa para este dia.</p>
      ) : (
        <div className="panel-tasks-body">
          {group.open.length > 0 && (
            <ul className="panel-task-list">
              {group.open.map((task) => (
                <PanelTaskRow
                  key={task.id}
                  task={task}
                  checkboxStyle={checkboxStyle}
                  focusedNoteId={focusedNoteId}
                  onUpdateNote={onUpdateNote}
                  onRemoveNote={onRemoveNote}
                  onAddTask={onAddTask}
                  onAddSubtask={onAddSubtask}
                  onMoveToBacklog={onMoveToBacklog}
                  onFocused={onFocused}
                />
              ))}
            </ul>
          )}

          {group.completed.length > 0 && (
            <CollapsibleSection
              title="Concluídas"
              badge={group.completed.length}
              defaultOpen={group.open.length === 0}
              className="panel-tasks-done"
            >
              <ul className="panel-task-list">
                {group.completed.map((task) => (
                  <PanelTaskRow
                    key={task.id}
                    task={task}
                    checkboxStyle={checkboxStyle}
                    focusedNoteId={focusedNoteId}
                    onUpdateNote={onUpdateNote}
                    onRemoveNote={onRemoveNote}
                    onAddTask={onAddTask}
                    onAddSubtask={onAddSubtask}
                    onMoveToBacklog={onMoveToBacklog}
                    onFocused={onFocused}
                  />
                ))}
              </ul>
            </CollapsibleSection>
          )}
        </div>
      )}

      <div className="panel-tasks-add-row">
        <button
          type="button"
          className="panel-add-btn"
          onClick={() => onAddTask()}
          disabled={!loaded}
          title="Adicionar tarefa"
        >
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden="true"
          >
            <line x1="12" y1="5" x2="12" y2="19" />
            <line x1="5" y1="12" x2="19" y2="12" />
          </svg>
          <span>Tarefa</span>
        </button>
      </div>
    </section>
  );
}
