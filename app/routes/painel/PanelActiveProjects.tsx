import { Link } from "react-router";
import { buildProjectsPath } from "../agenda/navigation";
import { PanelSection } from "./PanelSection";
import type { PanelActiveProject } from "./panelViewModel";

interface PanelActiveProjectsProps {
  projects: PanelActiveProject[];
  loaded: boolean;
}

export function PanelActiveProjects({
  projects,
  loaded,
}: PanelActiveProjectsProps) {
  return (
    <PanelSection
      title="Projetos ativos"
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
          Nenhum projeto com tarefas ativas neste dia.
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
                  <li key={task.id} className="panel-active-project-task">
                    <span
                      className="panel-active-project-task-dot"
                      aria-hidden="true"
                    />
                    <span>{task.text}</span>
                  </li>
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
