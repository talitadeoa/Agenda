import { CollapsibleSection } from "~/components";
import type { PanelTask, PanelTaskGroup } from "./panelViewModel";

interface PanelTaskListProps {
  group: PanelTaskGroup;
  notesLoaded: boolean;
}

export function PanelTaskList({ group, notesLoaded }: PanelTaskListProps) {
  if (!notesLoaded) {
    return <p className="panel-loading">Carregando tarefas…</p>;
  }

  if (group.open.length === 0 && group.completed.length === 0) {
    return <p className="panel-empty">Nenhuma tarefa para hoje.</p>;
  }

  return (
    <>
      {group.open.length > 0 && (
        <ul className="panel-list">
          {group.open.map((task) => (
            <PanelTaskItem key={task.id} task={task} />
          ))}
        </ul>
      )}

      {group.completed.length > 0 && (
        <CollapsibleSection
          title="Concluídas hoje"
          badge={group.completed.length}
          className="panel-done"
        >
          <ul className="panel-list">
            {group.completed.map((task) => (
              <PanelTaskItem key={task.id} task={task} done />
            ))}
          </ul>
        </CollapsibleSection>
      )}
    </>
  );
}

function PanelTaskItem({ task, done = false }: { task: PanelTask; done?: boolean }) {
  return (
    <li className={`panel-list-item${done ? " panel-list-item--done" : ""}`}>
      <span className="panel-list-marker" aria-hidden />
      <span className="panel-list-text">{task.text}</span>
      {task.subtaskTotal > 0 && (
        <span className="panel-list-badge">
          {task.subtaskCompleted}/{task.subtaskTotal}
        </span>
      )}
    </li>
  );
}
