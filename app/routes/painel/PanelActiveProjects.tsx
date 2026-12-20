import { useState } from "react";
import { Link } from "react-router";
import type { BacklogItem, CheckboxStyle } from "@shared/types";
import { EditableCell } from "@shared/ui";
import {
  ProjectDatePicker,
  ProjectThumbnail,
} from "~/components/ProjectsView";
import { buildProjectsPath, PANEL_PATH } from "../agenda/navigation";
import { PanelSection } from "./PanelSection";
import type {
  PanelActiveProject,
  PanelProjectTaskPreview,
} from "./panelViewModel";

interface PanelActiveProjectsProps {
  projects: PanelActiveProject[];
  loaded: boolean;
  checkboxStyle: CheckboxStyle;
  focusedTaskId: string | null;
  /** Para onde voltar ao abrir um projeto (painel v1 ou v2). */
  returnTo?: string;
  onOpenProjects: () => void;
  onFocusedTask: (id: string | null) => void;
  onToggleTask: (taskId: string, completed: boolean) => void;
  onUpdateTask: (taskId: string, updates: Partial<BacklogItem>) => void;
  onRemoveTask: (taskId: string) => void;
  onToggleSubtask: (
    taskId: string,
    subtaskId: string,
    completed: boolean,
  ) => void;
  onAddTask: (projectId: string) => void;
  onSelectTaskDate: (taskId: string, dateStr: string | undefined) => void;
}

export function PanelActiveProjects({
  projects,
  loaded,
  checkboxStyle,
  focusedTaskId,
  returnTo = PANEL_PATH,
  onOpenProjects,
  onFocusedTask,
  onToggleTask,
  onUpdateTask,
  onRemoveTask,
  onToggleSubtask,
  onAddTask,
  onSelectTaskDate,
}: PanelActiveProjectsProps) {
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
    <PanelSection
      title="Projetos"
      icon={
        <svg
          width="17"
          height="17"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z" />
        </svg>
      }
      showTitleArrow={false}
      onTitleClick={onOpenProjects}
      titleClickLabel="Abrir projetos"
      action={
        <Link
          className="panel-section-link panel-projects-link"
          to={buildProjectsPath()}
          state={{ returnTo }}
        >
          <span>Ver todos</span>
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
            <path d="M5 12h14" />
            <path d="m13 6 6 6-6 6" />
          </svg>
        </Link>
      }
      className="panel-card panel-projects-section"
    >
      {!loaded ? (
        <p className="panel-loading">Carregando projetos…</p>
      ) : projects.length === 0 ? (
        <p className="panel-empty">Nenhuma tarefa de projeto em aberto.</p>
      ) : (
        <ul className="panel-active-projects">
          {projects.map((project) => {
            const isExpanded = expandedIds.has(project.id);
            const tasksId = `panel-project-tasks-${project.id}`;
            const percentage =
              project.totalTasks > 0
                ? Math.round(
                    (project.completedTasks / project.totalTasks) * 100,
                  )
                : 0;
            const activeTasks = Math.max(
              project.totalTasks - project.completedTasks,
              0,
            );
            const activeLabel =
              activeTasks === 0 && project.totalTasks > 0
                ? "Tudo concluído"
                : `${activeTasks} tarefa${activeTasks === 1 ? "" : "s"} ativa${activeTasks === 1 ? "" : "s"} hoje`;

            return (
              <li
                key={project.id}
                className="panel-active-project"
                data-project-color={project.color}
              >
                <div className="panel-active-project-row">
                  <Link
                    className="panel-active-project-thumb-link"
                    to={buildProjectsPath(project.id)}
                    state={{ returnTo }}
                    title={`Abrir projeto ${project.name}`}
                    aria-label={`Abrir projeto ${project.name}`}
                  >
                    <ProjectThumbnail
                      src={project.imageUrl}
                      name={project.name}
                      color={project.color}
                    />
                  </Link>
                  <div className="panel-active-project-main">
                    <div className="panel-active-project-head">
                      <span className="panel-project-dot" aria-hidden="true" />
                      <Link
                        className="panel-active-project-name"
                        to={buildProjectsPath(project.id)}
                        state={{ returnTo }}
                        title={`Abrir projeto ${project.name}`}
                      >
                        {project.name}
                      </Link>
                      {project.area && (
                        <span className="panel-active-project-area">
                          {project.area}
                        </span>
                      )}
                      <button
                        type="button"
                        className="panel-project-toggle"
                        aria-expanded={isExpanded}
                        aria-controls={tasksId}
                        title={
                          isExpanded
                            ? `Recolher tarefas de ${project.name}`
                            : `Mostrar tarefas de ${project.name}`
                        }
                        aria-label={
                          isExpanded
                            ? `Recolher tarefas de ${project.name}`
                            : `Mostrar tarefas de ${project.name}`
                        }
                        onClick={() => toggleExpanded(project.id)}
                      >
                        <svg
                          width="14"
                          height="14"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                          className={`panel-project-chevron${isExpanded ? " is-expanded" : ""}`}
                        >
                          <polyline points="9 6 15 12 9 18" />
                        </svg>
                      </button>
                    </div>
                    <div className="panel-project-meta-row">
                      <span className="panel-project-meta">
                        <span
                          className="panel-project-dot panel-project-dot--small"
                          aria-hidden="true"
                        />
                        <span>{activeLabel}</span>
                      </span>
                      <span className="panel-project-progress-row">
                        <span
                          className="panel-progress-track panel-project-progress-track"
                          role="progressbar"
                          aria-label={`Progresso de ${project.name}`}
                          aria-valuemin={0}
                          aria-valuemax={project.totalTasks}
                          aria-valuenow={project.completedTasks}
                        >
                          <span
                            className="panel-progress-fill panel-project-progress-fill"
                            style={{ width: `${percentage}%` }}
                          />
                        </span>
                      </span>
                    </div>
                  </div>
                </div>
                {isExpanded && (
                  <div className="panel-active-project-body" id={tasksId}>
                    {project.tasks.length > 0 && (
                      <ul className="panel-active-project-tasks">
                        {project.tasks.map((task) => (
                          <PanelProjectTaskRow
                            key={task.id}
                            projectId={project.id}
                            task={task}
                            checkboxStyle={checkboxStyle}
                            focusedTaskId={focusedTaskId}
                            onFocusedTask={onFocusedTask}
                            onToggleTask={onToggleTask}
                            onUpdateTask={onUpdateTask}
                            onRemoveTask={onRemoveTask}
                            onToggleSubtask={onToggleSubtask}
                            onAddTask={onAddTask}
                            onSelectTaskDate={onSelectTaskDate}
                          />
                        ))}
                      </ul>
                    )}
                    {project.totalTasks > project.tasks.length && (
                      <span className="panel-active-project-more">
                        +{project.totalTasks - project.tasks.length} tarefa
                        {project.totalTasks - project.tasks.length === 1
                          ? ""
                          : "s"}
                      </span>
                    )}
                    <div className="panel-active-project-add-row">
                      <button
                        type="button"
                        className="panel-text-btn panel-project-add-task"
                        onClick={() => onAddTask(project.id)}
                        title={`Adicionar tarefa em ${project.name}`}
                      >
                        + Tarefa
                      </button>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </PanelSection>
  );
}

function PanelProjectTaskRow({
  projectId,
  task,
  checkboxStyle,
  focusedTaskId,
  onFocusedTask,
  onToggleTask,
  onUpdateTask,
  onRemoveTask,
  onToggleSubtask,
  onAddTask,
  onSelectTaskDate,
}: {
  projectId: string;
  task: PanelProjectTaskPreview;
  checkboxStyle: CheckboxStyle;
  focusedTaskId: string | null;
  onFocusedTask: (id: string | null) => void;
  onToggleTask: (taskId: string, completed: boolean) => void;
  onUpdateTask: (taskId: string, updates: Partial<BacklogItem>) => void;
  onRemoveTask: (taskId: string) => void;
  onToggleSubtask: (
    taskId: string,
    subtaskId: string,
    completed: boolean,
  ) => void;
  onAddTask: (projectId: string) => void;
  onSelectTaskDate: (taskId: string, dateStr: string | undefined) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const hasSubtasks = task.subtasks.length > 0;

  return (
    <li
      className="panel-active-project-task"
      data-completed={task.completed ? "true" : "false"}
      data-selected-day={task.isOnSelectedDate ? "true" : "false"}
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
        <EditableCell
          text={task.text}
          onTextChange={(text) => onUpdateTask(task.id, { text })}
          onEnter={() => onAddTask(projectId)}
          onBackspaceEmpty={() => onRemoveTask(task.id)}
          shouldFocus={focusedTaskId === task.id}
          onFocused={() => onFocusedTask(null)}
          placeholder="Nova tarefa"
          className="panel-active-project-task-text"
          completed={task.completed}
        />
        <ProjectDatePicker
          value={task.scheduledDate}
          taskTitle={task.text}
          onSelect={(dateStr) => onSelectTaskDate(task.id, dateStr)}
        />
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
