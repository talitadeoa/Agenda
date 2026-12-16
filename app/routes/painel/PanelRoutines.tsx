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

  return (
    <section className="panel-card panel-routines" aria-label="Rotinas">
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
          {routines.map((routine) => (
            <li
              key={routine.id}
              className="panel-routine"
              data-completed={routine.completed ? "true" : "false"}
              data-preview={routine.interactive ? "false" : "true"}
            >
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
                  <span className="panel-routine-time">{routine.timeLabel}</span>
                )}
                {routine.subtaskTotal > 0 && (
                  <span className="panel-routine-subtasks">
                    {routine.subtaskCompleted}/{routine.subtaskTotal}
                  </span>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
