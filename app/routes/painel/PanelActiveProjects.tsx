import { useState } from "react";
import { Link } from "react-router";
import type { CheckboxStyle } from "@shared/types";
import { buildProjectsPath } from "../agenda/navigation";
import { PanelSection } from "./PanelSection";
import type {
  PanelActiveProject,
  PanelProjectTaskPreview,
} from "./panelViewModel";

interface PanelActiveProjectsProps {
  projects: PanelActiveProject[];
  loaded: boolean;
  checkboxStyle: CheckboxStyle;
  onToggleTask: (taskId: string, completed: boolean) => void;
  onToggleSubtask: (
    taskId: string,
    subtaskId: string,
    completed: boolean,
  ) => void;
}

export function PanelActiveProjects({
  projects,
  loaded,
  checkboxStyle,
  onToggleTask,
  onToggleSubtask,
}: PanelActiveProjectsProps) {
  return (
    <PanelSection
      title="Projetos"
      meta={
        loaded && projects.length > 0
          ? `${projects.length} projeto${projects.length === 1 ? "" : "s"}`
          : undefined
      }
      className="panel-card panel-projects-section"
    >
      {!loaded ? (
        <p className="panel-loading">Carregando projetos…</p>
      ) : projects.length === 0 ? (
        <p className="panel-empty">
          Nenhuma tarefa de projeto marcada para este dia.
        </p>
      ) : (
        <ul className="panel-active-projects">
          {projects.map((project) => (
            <li
              key={project.id}
              className="panel-active-project"
              data-project-color={project.color}
            >
              <div className="panel-active-project-head">
                <span className="panel-project-dot" aria-hidden="true" />
                <Link
                  className="panel-active-project-name"
                  to={buildProjectsPath(project.id)}
                  title={`Abrir projeto ${project.name}`}
                >
                  {project.name}
                </Link>
                {project.area && (
                  <span className="panel-active-project-area">
                    {project.area}
                  </span>
                )}
              </div>
              <ul className="panel-active-project-tasks">
                {project.tasks.map((task) => (
                  <PanelProjectTaskRow
                    key={task.id}
                    task={task}
                    checkboxStyle={checkboxStyle}
                    onToggleTask={onToggleTask}
                    onToggleSubtask={onToggleSubtask}
                  />
                ))}
              </ul>
              {project.totalTasks > project.tasks.length && (
                <span className="panel-active-project-more">
                  +{project.totalTasks - project.tasks.length} tarefa
                  {project.totalTasks - project.tasks.length === 1 ? "" : "s"}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </PanelSection>
  );
}

function PanelProjectTaskRow({
  task,
  checkboxStyle,
  onToggleTask,
  onToggleSubtask,
}: {
  task: PanelProjectTaskPreview;
  checkboxStyle: CheckboxStyle;
  onToggleTask: (taskId: string, completed: boolean) => void;
  onToggleSubtask: (
    taskId: string,
    subtaskId: string,
    completed: boolean,
  ) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const hasSubtasks = task.subtasks.length > 0;

  return (
    <li
      className="panel-active-project-task"
      data-completed={task.completed ? "true" : "false"}
    >
      <div className="panel-active-project-task-row">
        <input
          type="checkbox"
          className={`checkbox-input checkbox-${checkboxStyle} panel-project-task-checkbox`}
          checked={task.completed}
          aria-label={
            task.completed
              ? `Marcar ${task.text} como não concluída`
              : `Concluir ${task.text}`
          }
          onChange={(event) => onToggleTask(task.id, event.target.checked)}
        />
        <span className="panel-active-project-task-text">{task.text}</span>
        {hasSubtasks && (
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
        )}
      </div>
      {hasSubtasks && expanded && (
        <ul className="panel-subtasks panel-project-subtasks">
          {task.subtasks.map((subtask) => (
            <li
              key={subtask.id}
              className="panel-subtask"
              data-completed={subtask.completed ? "true" : "false"}
            >
              <input
                type="checkbox"
                className={`checkbox-input checkbox-${checkboxStyle} panel-project-task-checkbox`}
                checked={subtask.completed}
                aria-label={
                  subtask.completed
                    ? `Marcar ${subtask.text} como não concluída`
                    : `Concluir ${subtask.text}`
                }
                onChange={(event) =>
                  onToggleSubtask(task.id, subtask.id, event.target.checked)
                }
              />
              <span className="panel-subtask-text">{subtask.text}</span>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}
