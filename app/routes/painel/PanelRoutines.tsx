import { useState } from "react";
import type { CheckboxStyle } from "@shared/types";
import type { PanelRoutineItem } from "./panelViewModel";

interface PanelRoutinesProps {
  routines: PanelRoutineItem[];
  loaded: boolean;
  checkboxStyle: CheckboxStyle;
  onToggle: (noteId: string, completed: boolean) => void;
}

export function PanelRoutines({
  routines,
  loaded,
  checkboxStyle,
  onToggle,
}: PanelRoutinesProps) {
  const completed = routines.filter((routine) => routine.completed).length;
  const [expandedIds, setExpandedIds] = useState<Set<string>>(
    () => new Set(),
  );

  const toggleExpanded = (id: string) => {
    setExpandedIds((previous) => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <section
      className="panel-card panel-routines"
      aria-label="Rotinas"
      data-panel-card
    >
      <div className="panel-card-head">
        <h2 className="panel-card-title">Rotinas</h2>
        {loaded && routines.length > 0 && (
          <span className="panel-card-meta">
            {completed}/{routines.length}
          </span>
        )}
      </div>

      {!loaded ? (
        <p className="panel-loading">Carregando rotinas…</p>
      ) : routines.length === 0 ? (
        <p className="panel-empty">Nenhuma rotina prevista para este dia.</p>
      ) : (
        <ul className="panel-routines-list">
          {routines.map((routine) => {
            const hasSubtasks = routine.subtasks.length > 0;
            const isExpanded = expandedIds.has(routine.id);
            return (
              <li
                key={routine.id}
                className="panel-routine"
                data-completed={routine.completed ? "true" : "false"}
                data-preview={routine.interactive ? "false" : "true"}
              >
                <div className="panel-routine-row">
                  <label className="panel-routine-label">
                    <input
                      type="checkbox"
                      className={`checkbox-input checkbox-${checkboxStyle}`}
                      checked={routine.completed}
                      disabled={!routine.interactive}
                      onChange={(event) => {
                        if (!routine.noteId) return;
                        onToggle(routine.noteId, event.target.checked);
                      }}
                      title={
                        routine.interactive
                          ? routine.completed
                            ? "Marcar como não concluída"
                            : "Marcar como concluída"
                          : "Rotina prevista — a ocorrência é criada no dia"
                      }
                      aria-label={`${routine.text}${routine.interactive ? "" : " (prevista)"}`}
                    />
                    <span className="panel-routine-text">{routine.text}</span>
                  </label>
                  <span className="panel-routine-meta">
                    {routine.timeLabel && (
                      <span className="panel-routine-time">
                        {routine.timeLabel}
                      </span>
                    )}
                    {hasSubtasks && (
                      <button
                        type="button"
                        className="panel-routine-subtoggle"
                        aria-expanded={isExpanded}
                        title={
                          isExpanded
                            ? "Recolher subtarefas"
                            : "Mostrar subtarefas"
                        }
                        onClick={() => toggleExpanded(routine.id)}
                      >
                        <span className="panel-routine-subtasks">
                          {routine.subtaskCompleted}/{routine.subtaskTotal}
                        </span>
                        <svg
                          width="12"
                          height="12"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.5"
                          aria-hidden="true"
                          className={`panel-task-chevron${isExpanded ? " is-expanded" : ""}`}
                        >
                          <polyline points="9 6 15 12 9 18" />
                        </svg>
                      </button>
                    )}
                  </span>
                </div>
                {hasSubtasks && isExpanded && (
                  <ul className="panel-routine-subtasks-list">
                    {routine.subtasks.map((subtask) => (
                      <li
                        key={subtask.id}
                        className="panel-routine-subtask"
                        data-completed={subtask.completed ? "true" : "false"}
                      >
                        <input
                          type="checkbox"
                          className={`checkbox-input checkbox-${checkboxStyle}`}
                          checked={subtask.completed}
                          disabled={!subtask.interactive}
                          onChange={(event) =>
                            onToggle(subtask.id, event.target.checked)
                          }
                          aria-label={`${subtask.text}${subtask.interactive ? "" : " (prevista)"}`}
                        />
                        <span className="panel-routine-subtask-text">
                          {subtask.text}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
