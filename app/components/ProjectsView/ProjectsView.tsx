import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import type { BacklogItem, CheckboxStyle, Project, Routine } from "@shared/types";
import { useConfirmDialog } from "@shared/hooks/useConfirmDialog";
import { useAutoResizeTextarea, useResizablePanel } from "@shared/hooks";
import { ConfirmDialog, EditableCell } from "@shared/ui";
import {
  groupProjectsByArea,
  sortProjectsByOrder,
  useProjectTasks,
} from "@features/projects";
import { useDragReorder } from "@features/interaction";
import {
  addSubtask,
  removeSubtask,
  updateSubtask,
} from "@features/backlog/domain/subtasks";
import { useProjectTaskSchedule } from "@features/projects/hooks/useProjectTaskSchedule";
import { ProjectProgressRing } from "~/components/ProjectProgressRing";
import { ResizeDivider } from "../ResizeDivider";
import { ProjectAppearanceEditor } from "./ProjectAppearanceEditor";
import { ProjectDatePicker } from "./ProjectDatePicker";
import { ProjectThumbnail } from "./ProjectThumbnail";

interface ProjectsViewProps {
  projects: Project[];
  selectedProject: Project | null;
  isMobile?: boolean;
  searchQuery?: string;
  checkboxStyle: CheckboxStyle;
  onSelectProject: (id: string | null) => void;
  onAddProject: () => Promise<Project | null>;
  onDeleteProject: (id: string) => Promise<void>;
  onUpdateProject: (
    id: string,
    updates: Partial<
      Pick<Project, "name" | "description" | "area" | "color" | "imageUrl" | "archived">
    >,
  ) => Promise<void>;
  /** Cria uma tarefa no projeto (vai para o backlog, não para o dia). */
  onAddTask: (projectId: string, text?: string, section?: string) => Promise<string> | string;
  onUpdateTask: (id: string, updates: Partial<BacklogItem>) => void;
  onRemoveTask: (id: string) => void;
  onReorderProject: (fromId: string, toId: string) => void;
  onReorderTask: (fromId: string, toId: string) => void;
  /** Agenda a tarefa para hoje sem removê-la do projeto. */
  onScheduleTask: (taskId: string) => void;
  /** Cria uma rotina já ligada ao projeto. */
  onAddRoutine: (projectId: string) => void;
  onUpdateRoutine: (id: string, updates: Partial<Routine>) => void;
  onRemoveRoutine: (id: string) => void;
}

const PROJECT_COLOR_ATTR: Record<Project["color"], string> = {
  0: "0",
  1: "1",
  2: "2",
  3: "3",
  4: "4",
  5: "5",
};

export function ProjectsView({
  projects,
  selectedProject,
  isMobile = false,
  searchQuery = "",
  checkboxStyle,
  onSelectProject,
  onAddProject,
  onDeleteProject,
  onUpdateProject,
  onAddTask,
  onUpdateTask,
  onRemoveTask,
  onReorderProject,
  onReorderTask,
  onScheduleTask,
  onAddRoutine,
  onUpdateRoutine,
  onRemoveRoutine,
}: ProjectsViewProps) {
  const { tasks, sections, completed, progress, routines } = useProjectTasks(
    selectedProject?.id ?? null,
  );
  const {
    scheduleByTaskId,
    scheduleTaskOnDate,
    clearTaskSchedule,
    syncTaskCompletion,
  } = useProjectTaskSchedule(selectedProject?.id ?? null);
  const [showCompleted, setShowCompleted] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [focusedTaskId, setFocusedTaskId] = useState<string | null>(null);
  const [editingSection, setEditingSection] = useState<string | null>(null);
  const [sectionDraft, setSectionDraft] = useState("");
  const [creatingSection, setCreatingSection] = useState(false);
  const [newSectionName, setNewSectionName] = useState("");
  const deleteDialog = useConfirmDialog();
  const descriptionRef = useAutoResizeTextarea(
    selectedProject?.description ?? "",
  );
  const lastDragAtRef = useRef(0);
  const projectsSidebar = useResizablePanel({
    key: "projects-sidebar",
    defaultWidth: 264,
    minWidth: 200,
    maxWidth: 520,
    side: "left",
  });

  // Trocar de projeto recolhe os concluídos (logbook começa fechado) e fecha edições.
  useEffect(() => {
    setShowCompleted(false);
    setFocusedTaskId(null);
    setEditingSection(null);
    setCreatingSection(false);
    setNewSectionName("");
  }, [selectedProject?.id]);

  const { draggingId: draggingProjectId, overId: overProjectId, startPress: startProjectPress } =
    useDragReorder({
      onReorder: (fromId, toId) => {
        lastDragAtRef.current = Date.now();
        onReorderProject(fromId, toId);
      },
    });

  const { draggingId: draggingTaskId, overId: overTaskId, startPress: startTaskPress } =
    useDragReorder({
      onReorder: (fromId, toId) => {
        lastDragAtRef.current = Date.now();
        onReorderTask(fromId, toId);
      },
    });

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const activeProjects = useMemo(() => {
    const ordered = sortProjectsByOrder(projects.filter((project) => !project.archived));
    const archived = sortProjectsByOrder(projects.filter((project) => project.archived));
    const pool = showArchived ? archived : ordered;
    if (!normalizedQuery) return pool;
    return pool.filter(
      (project) =>
        project.name.toLowerCase().includes(normalizedQuery) ||
        project.area.toLowerCase().includes(normalizedQuery),
    );
  }, [projects, normalizedQuery, showArchived]);

  const archivedProjects = useMemo(
    () => sortProjectsByOrder(projects.filter((project) => project.archived)),
    [projects],
  );

  const groups = useMemo(
    () => groupProjectsByArea(activeProjects),
    [activeProjects],
  );

  const sectionNames = useMemo(
    () => sections.map((section) => section.section).filter(Boolean),
    [sections],
  );

  const showList = !isMobile || !selectedProject;
  const showDetail = !isMobile || Boolean(selectedProject);
  const isSelectedArchived = selectedProject?.archived === true;

  const handleAddTask = async (section?: string) => {
    if (!selectedProject) return;
    const newId = await onAddTask(selectedProject.id, "", section);
    if (typeof newId === "string") setFocusedTaskId(newId);
  };

  const handleCreateSection = () => {
    const name = newSectionName.trim();
    if (!name || !selectedProject) {
      setCreatingSection(false);
      setNewSectionName("");
      return;
    }
    setCreatingSection(false);
    setNewSectionName("");
    void handleAddTask(name);
  };

  const handleCommitSectionRename = (previous: string) => {
    const next = sectionDraft.trim();
    setEditingSection(null);
    setSectionDraft("");
    if (next === previous || !selectedProject) return;
    for (const task of tasks) {
      if ((task.section?.trim() ?? "") === previous) {
        onUpdateTask(task.id, { section: next || undefined });
      }
    }
  };

  const handleArchiveToggle = () => {
    if (!selectedProject) return;
    const nextArchived = !selectedProject.archived;
    void onUpdateProject(selectedProject.id, { archived: nextArchived });
    onSelectProject(null);
  };

  const handleTaskUpdate = (
    task: BacklogItem,
    updates: Partial<BacklogItem>,
  ) => {
    onUpdateTask(task.id, updates);
    syncTaskCompletion(task, updates);
  };

  const handleSelectTaskDate = (task: BacklogItem, dateStr: string | undefined) => {
    if (dateStr) void scheduleTaskOnDate(task, dateStr);
    else void clearTaskSchedule(task.id);
  };

  return (
    <div className={`projects-view ${isMobile ? "mobile" : ""}`}>
      {showList && (
        <div
          className="projects-sidebar"
          style={
            !isMobile
              ? {
                  width: `${projectsSidebar.width}px`,
                  flexShrink: 0,
                }
              : undefined
          }
        >
          {(!isMobile || showArchived) && (
            <div className="projects-sidebar-header">
              <span className="projects-sidebar-title">
                {showArchived ? "Arquivados" : "Projetos"}
              </span>
              {!showArchived && !isMobile && (
                <button
                  type="button"
                  className="projects-sidebar-add"
                  title="Novo projeto"
                  aria-label="Novo projeto"
                  onClick={() => {
                    void onAddProject();
                  }}
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                    <line x1="12" y1="5" x2="12" y2="19" />
                    <line x1="5" y1="12" x2="19" y2="12" />
                  </svg>
                </button>
              )}
            </div>
          )}

          {groups.length === 0 ? (
            <div className="projects-sidebar-empty">
              <p>
                {normalizedQuery
                  ? "Nenhum projeto encontrado."
                  : showArchived
                    ? "Nenhum projeto arquivado."
                    : "Nenhum projeto ainda."}
              </p>
              {!normalizedQuery && !showArchived && !isMobile && (
                <button
                  type="button"
                  className="projects-text-btn"
                  onClick={() => {
                    void onAddProject();
                  }}
                >
                  + Novo projeto
                </button>
              )}
              {!normalizedQuery && !showArchived && isMobile && (
                <p className="projects-mobile-empty-hint">
                  Toque em + no topo para criar seu primeiro projeto.
                </p>
              )}
            </div>
          ) : (
            <div className="projects-sidebar-list">
              {groups.map((group) => {
                // O grupo padrão repete o título "Projetos" da barra quando é o
                // único grupo; com outras áreas vira "Sem área" para não duplicar.
                const areaLabel =
                  group.area === "Projetos" && !showArchived
                    ? groups.length > 1
                      ? "Sem área"
                      : ""
                    : group.area;
                return (
                <section key={group.area} className="projects-area">
                  {areaLabel && (
                    <h2 className="projects-area-label">{areaLabel}</h2>
                  )}
                  {group.projects.map((project) => {
                    const isActive = selectedProject?.id === project.id;
                    const rowClassName = [
                      "reorder-row",
                      !showArchived && draggingProjectId === project.id ? "dragging" : "",
                      !showArchived &&
                      overProjectId === project.id &&
                      draggingProjectId !== project.id
                        ? "drop-target"
                        : "",
                    ]
                      .filter(Boolean)
                      .join(" ");
                    return (
                      <div
                        key={project.id}
                        className={rowClassName}
                        data-reorder-id={showArchived ? undefined : project.id}
                        onPointerDown={
                          showArchived
                            ? undefined
                            : (event) => startProjectPress(event, project.id)
                        }
                      >
                        <ProjectListItem
                          project={project}
                          isActive={isActive}
                          onSelect={() => {
                            // Um arraste que acaba de terminar não deve selecionar.
                            if (Date.now() - lastDragAtRef.current < 250) return;
                            onSelectProject(project.id);
                          }}
                        />
                      </div>
                    );
                  })}
                </section>
                );
              })}
            </div>
          )}

          {(archivedProjects.length > 0 || showArchived) && (
            <div className="projects-sidebar-footer projects-sidebar-archived-toggle">
              <button
                type="button"
                className="projects-text-btn"
                aria-pressed={showArchived}
                onClick={() => setShowArchived((value) => !value)}
              >
                {showArchived
                  ? "← Projetos ativos"
                  : `Arquivados (${archivedProjects.length})`}
              </button>
            </div>
          )}

        </div>
      )}

      {!isMobile && showList && showDetail && (
        <ResizeDivider
          orientation="vertical"
          onPointerDown={projectsSidebar.startResize}
          isResizing={projectsSidebar.isResizing}
          onDoubleClick={projectsSidebar.resetWidth}
        />
      )}

      {showDetail && (
        <div className="project-detail">
          {selectedProject ? (
            <>
              <header className="project-detail-header">
                <div className="project-detail-title-row">
                  <ProjectThumbnail
                    src={selectedProject.imageUrl}
                    name={selectedProject.name}
                    color={selectedProject.color}
                    size="card"
                  />
                  <ProjectProgressRing
                    ratio={progress.ratio}
                    completed={progress.completed}
                    total={progress.total}
                    size={24}
                  />
                  <input
                    className="project-detail-title-input"
                    value={selectedProject.name}
                    aria-label="Nome do projeto"
                    onChange={(event) => {
                      void onUpdateProject(selectedProject.id, {
                        name: event.target.value,
                      });
                    }}
                  />
                  <div className="project-detail-actions">
                    <ProjectAppearanceEditor
                      key={selectedProject.id}
                      project={selectedProject}
                      onUpdate={(updates) =>
                        onUpdateProject(selectedProject.id, updates)
                      }
                    />
                    {isSelectedArchived ? (
                      <button
                        type="button"
                        className="projects-text-btn project-detail-restore"
                        onClick={handleArchiveToggle}
                      >
                        Restaurar
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          className="project-detail-archive"
                          title="Arquivar projeto"
                          aria-label="Arquivar projeto"
                          onClick={handleArchiveToggle}
                        >
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <rect x="3" y="4" width="18" height="4" rx="1" />
                            <path d="M5 8v11a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8" />
                            <line x1="10" y1="12" x2="14" y2="12" />
                          </svg>
                        </button>
                        <button
                          type="button"
                          className="project-detail-delete"
                          title="Excluir projeto"
                          aria-label="Excluir projeto"
                          onClick={() => deleteDialog.request()}
                        >
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <polyline points="3 6 5 6 21 6" />
                            <path d="M8 6V4h8v2" />
                            <path d="M19 6l-1 14H6L5 6" />
                          </svg>
                        </button>
                      </>
                    )}
                  </div>
                </div>

                <textarea
                  ref={descriptionRef}
                  className="project-detail-description"
                  value={selectedProject.description}
                  placeholder="Adicione uma nota…"
                  rows={4}
                  aria-label="Nota do projeto"
                  onChange={(event) => {
                    void onUpdateProject(selectedProject.id, {
                      description: event.target.value,
                    });
                  }}
                />

                <div className="project-detail-meta">
                  <span>
                    {progress.total === 0
                      ? "Sem tarefas"
                      : `${progress.total} tarefa${progress.total === 1 ? "" : "s"} · ${progress.completed} concluída${progress.completed === 1 ? "" : "s"}`}
                  </span>
                </div>
              </header>

              <div className="project-detail-body">
                {tasks.length === 0 ? (
                  <div className="project-empty">
                    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
                      <rect x="3" y="4" width="18" height="16" rx="2" />
                      <line x1="8" y1="10" x2="16" y2="10" />
                      <line x1="8" y1="14" x2="13" y2="14" />
                    </svg>
                    <p className="project-empty-title">Nenhuma tarefa ainda</p>
                    <p className="project-empty-help">
                      Adicione a primeira tarefa do projeto.
                    </p>
                    <button
                      type="button"
                      className="projects-text-btn"
                      onClick={() => {
                        void handleAddTask();
                      }}
                    >
                      + Adicionar tarefa
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="project-task-list">
                      {sections.map((section) => {
                        const sectionKey = section.section || "__loose";
                        const isEditingThis =
                          section.section !== "" &&
                          editingSection === section.section;
                        return (
                          <div key={sectionKey} className="project-task-section">
                            {section.section && (
                              <div className="project-section-heading-row">
                                {isEditingThis ? (
                                  <input
                                    className="project-section-input"
                                    value={sectionDraft}
                                    autoFocus
                                    aria-label="Nome da seção"
                                    onChange={(event) =>
                                      setSectionDraft(event.target.value)
                                    }
                                    onBlur={() =>
                                      handleCommitSectionRename(section.section)
                                    }
                                    onKeyDown={(event) => {
                                      if (event.key === "Enter") {
                                        event.preventDefault();
                                        handleCommitSectionRename(section.section);
                                      } else if (event.key === "Escape") {
                                        setEditingSection(null);
                                        setSectionDraft("");
                                      }
                                    }}
                                  />
                                ) : (
                                  <h3 className="project-section-heading">
                                    <button
                                      type="button"
                                      className="project-section-name-btn"
                                      title="Renomear seção"
                                      onClick={() => {
                                        setEditingSection(section.section);
                                        setSectionDraft(section.section);
                                      }}
                                    >
                                      {section.section}
                                    </button>
                                  </h3>
                                )}
                                <button
                                  type="button"
                                  className="project-section-remove"
                                  title="Remover seção (as tarefas voltam para o topo)"
                                  aria-label={`Remover seção ${section.section}`}
                                  onClick={() => {
                                    for (const task of tasks) {
                                      if (
                                        (task.section?.trim() ?? "") ===
                                        section.section
                                      ) {
                                        onUpdateTask(task.id, {
                                          section: undefined,
                                        });
                                      }
                                    }
                                  }}
                                >
                                  ×
                                </button>
                              </div>
                            )}
                            {section.tasks.map((task) => {
                              const rowClassName = [
                                "reorder-row",
                                draggingTaskId === task.id ? "dragging" : "",
                                overTaskId === task.id &&
                                draggingTaskId !== task.id
                                  ? "drop-target"
                                  : "",
                              ]
                                .filter(Boolean)
                                .join(" ");
                              return (
                                <div
                                  key={task.id}
                                  className={rowClassName}
                                  data-reorder-id={task.id}
                                  onPointerDown={(event) =>
                                    startTaskPress(event, task.id)
                                  }
                                >
                                  <ProjectTaskRow
                                    task={task}
                                    checkboxStyle={checkboxStyle}
                                    sectionOptions={sectionNames}
                                    focusedTaskId={focusedTaskId}
                                    onFocused={() => setFocusedTaskId(null)}
                                    onAddAfter={() => {
                                      void handleAddTask(section.section || undefined);
                                    }}
                                    scheduledDate={scheduleByTaskId[task.id]?.date}
                                    onSelectDate={(dateStr) =>
                                      handleSelectTaskDate(task, dateStr)
                                    }
                                    onUpdate={(updates) =>
                                      handleTaskUpdate(task, updates)
                                    }
                                    onRemove={() => onRemoveTask(task.id)}
                                  />
                                </div>
                              );
                            })}
                            {section.section && (
                              <div className="project-task-add-row project-task-add-row--section">
                                <button
                                  type="button"
                                  className="projects-text-btn"
                                  onClick={() => {
                                    void handleAddTask(section.section);
                                  }}
                                >
                                  + Tarefa nesta seção
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    <div className="project-task-add-row">
                      <button
                        type="button"
                        className="projects-text-btn"
                        onClick={() => {
                          void handleAddTask();
                        }}
                      >
                        + Nova tarefa
                      </button>
                    </div>

                    {creatingSection ? (
                      <div className="project-section-create-row">
                        <input
                          className="project-section-input"
                          value={newSectionName}
                          autoFocus
                          placeholder="Nome da seção (ex.: Esta semana)"
                          aria-label="Nome da nova seção"
                          onChange={(event) =>
                            setNewSectionName(event.target.value)
                          }
                          onBlur={handleCreateSection}
                          onKeyDown={(event) => {
                            if (event.key === "Enter") {
                              event.preventDefault();
                              handleCreateSection();
                            } else if (event.key === "Escape") {
                              setCreatingSection(false);
                              setNewSectionName("");
                            }
                          }}
                        />
                      </div>
                    ) : (
                      <div className="project-task-add-row">
                        <button
                          type="button"
                          className="projects-text-btn"
                          onClick={() => {
                            setCreatingSection(true);
                            setNewSectionName("");
                          }}
                        >
                          + Nova seção
                        </button>
                      </div>
                    )}

                    {routines.length > 0 && (
                      <section className="project-routines">
                        <h3 className="project-section-heading">Rotinas</h3>
                        {routines.map((routine) => (
                          <div key={routine.id} className="project-routine-row">
                            <span className="project-routine-text">{routine.text}</span>
                            <button
                              type="button"
                              className="project-routine-remove"
                              title="Desvincular rotina do projeto"
                              aria-label={`Desvincular ${routine.text} do projeto`}
                              onClick={() =>
                                onUpdateRoutine(routine.id, { projectId: undefined })
                              }
                            >
                              ×
                            </button>
                          </div>
                        ))}
                        <span className="project-routine-hint">
                          A rotina continua nascendo no dia; o projeto só organiza.
                        </span>
                      </section>
                    )}

                    <div className="project-task-add-row">
                      <button
                        type="button"
                        className="projects-text-btn"
                        onClick={() => {
                          if (selectedProject) onAddRoutine(selectedProject.id);
                        }}
                      >
                        + Nova rotina
                      </button>
                    </div>

                    {completed.length > 0 && (
                      <section className="project-completed">
                        <button
                          type="button"
                          className="project-completed-toggle"
                          aria-expanded={showCompleted}
                          onClick={() => setShowCompleted((value) => !value)}
                        >
                          <svg
                            className={showCompleted ? "open" : ""}
                            width="14"
                            height="14"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            aria-hidden
                          >
                            <polyline points="9 6 15 12 9 18" />
                          </svg>
                          <span>Concluídos</span>
                          <span className="project-completed-count">{completed.length}</span>
                        </button>
                        {showCompleted && (
                          <div className="project-completed-list">
                            {completed.map((task) => (
                              <ProjectTaskRow
                                key={task.id}
                                task={task}
                                checkboxStyle={checkboxStyle}
                                sectionOptions={sectionNames}
                                focusedTaskId={focusedTaskId}
                                onFocused={() => setFocusedTaskId(null)}
                                onAddAfter={() => {
                                  void handleAddTask();
                                }}
                                scheduledDate={scheduleByTaskId[task.id]?.date}
                                onSelectDate={(dateStr) =>
                                  handleSelectTaskDate(task, dateStr)
                                }
                                onUpdate={(updates) =>
                                  handleTaskUpdate(task, updates)
                                }
                                onRemove={() => onRemoveTask(task.id)}
                              />
                            ))}
                          </div>
                        )}
                      </section>
                    )}
                  </>
                )}
              </div>
            </>
          ) : (
            !isMobile && (
              <div className="project-empty project-empty--page">
                <p className="project-empty-title">
                  {showArchived ? "Arquivo" : "Nenhum projeto selecionado"}
                </p>
                {showArchived ? (
                  <p className="project-empty-help">
                    Escolha um projeto arquivado para ver as tarefas ou restaurar.
                  </p>
                ) : (
                  <button
                    type="button"
                    className="projects-text-btn"
                    onClick={() => {
                      void onAddProject();
                    }}
                  >
                    + Criar o primeiro projeto
                  </button>
                )}
              </div>
            )
          )}
        </div>
      )}

      <ConfirmDialog
        isOpen={deleteDialog.isOpen}
        title="Excluir projeto"
        message={`Excluir "${selectedProject?.name ?? ""}"? As tarefas do projeto não serão apagadas — elas voltam para as Pendências.`}
        confirmLabel="Excluir"
        onConfirm={() => {
          const projectId = selectedProject?.id;
          deleteDialog.confirm(() => {
            if (projectId) void onDeleteProject(projectId);
          });
        }}
        onCancel={deleteDialog.close}
      />
    </div>
  );
}

function ProjectListItem({
  project,
  isActive,
  onSelect,
}: {
  project: Project;
  isActive: boolean;
  onSelect: () => void;
}) {
  const { progress } = useProjectTasks(project.id);

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onSelect();
    }
  };

  return (
    <div
      role="button"
      tabIndex={0}
      className={`project-list-item ${isActive ? "active" : ""}`}
      aria-current={isActive ? "true" : undefined}
      onClick={onSelect}
      onKeyDown={handleKeyDown}
    >
      <ProjectProgressRing
        ratio={progress.ratio}
        completed={progress.completed}
        total={progress.total}
        size={16}
      />
      <span className="project-list-item-name">{project.name}</span>
      <span className="project-list-item-color" data-project-color={PROJECT_COLOR_ATTR[project.color]} aria-hidden />
    </div>
  );
}

function ProjectTaskRow({
  task,
  checkboxStyle,
  sectionOptions = [],
  focusedTaskId,
  onFocused,
  onAddAfter,
  scheduledDate,
  onSelectDate,
  onUpdate,
  onRemove,
}: {
  task: BacklogItem;
  checkboxStyle: CheckboxStyle;
  sectionOptions?: string[];
  focusedTaskId: string | null;
  onFocused: () => void;
  onAddAfter: () => void;
  scheduledDate?: string;
  onSelectDate: (dateStr: string | undefined) => void;
  onUpdate: (updates: Partial<BacklogItem>) => void;
  onRemove: () => void;
}) {
  const subtasks = task.subtasks ?? [];
  const hasSubtasks = subtasks.length > 0;
  const subtaskCompleted = subtasks.filter((subtask) => subtask.completed).length;
  const [expanded, setExpanded] = useState(false);
  const [focusedSubtaskId, setFocusedSubtaskId] = useState<string | null>(null);
  const currentSection = task.section?.trim() ?? "";
  const hasSectionOptions = sectionOptions.length > 0;

  const handleSubtaskUpdate = (
    subtaskId: string,
    updates: Parameters<typeof updateSubtask>[2],
  ) => {
    onUpdate({ subtasks: updateSubtask(subtasks, subtaskId, updates) });
  };

  const handleAddSubtask = () => {
    const next = addSubtask(subtasks);
    const created = next[next.length - 1];
    onUpdate({ subtasks: next });
    setFocusedSubtaskId(created?.id ?? null);
    setExpanded(true);
  };

  const handleSubtaskEnter = (subtaskId: string) => {
    const index = subtasks.findIndex((subtask) => subtask.id === subtaskId);
    const created = addSubtask([])[0];
    const next = [...subtasks];
    next.splice(index + 1, 0, created);
    onUpdate({ subtasks: next });
    setFocusedSubtaskId(next[index + 1]?.id ?? null);
  };

  const handleSubtaskRemove = (subtaskId: string) => {
    onUpdate({ subtasks: removeSubtask(subtasks, subtaskId) });
  };

  return (
    <>
      <div className={`project-task-row ${task.completed ? "completed" : ""}`}>
        <label className="project-task-check">
          <input
            type="checkbox"
            className={`project-task-checkbox checkbox-input checkbox-${checkboxStyle}`}
            checked={task.completed}
            aria-label={task.text || "Tarefa"}
            onChange={(event) => onUpdate({ completed: event.target.checked })}
          />
        </label>
        <EditableCell
          text={task.text}
          onTextChange={(text) => onUpdate({ text })}
          onEnter={onAddAfter}
          onBackspaceEmpty={onRemove}
          shouldFocus={focusedTaskId === task.id}
          onFocused={onFocused}
          placeholder="Tarefa…"
          className="project-task-text"
          completed={task.completed}
        />
        {hasSubtasks && (
          <button
            type="button"
            className="project-task-subtoggle"
            aria-expanded={expanded}
            title={expanded ? "Recolher subtarefas" : "Mostrar subtarefas"}
            onMouseDown={(e) => e.preventDefault()}
            onTouchEnd={(e) => {
              e.preventDefault();
              setExpanded((value) => !value);
            }}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setExpanded((value) => !value);
            }}
          >
            <span>
              {subtaskCompleted}/{subtasks.length}
            </span>
            <svg
              width="12"
              height="12"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              aria-hidden="true"
              className={`project-task-chevron${expanded ? " is-expanded" : ""}`}
            >
              <polyline points="9 6 15 12 9 18" />
            </svg>
          </button>
        )}
        {hasSectionOptions && (
          <select
            className="project-task-section-select"
            value={currentSection}
            aria-label="Seção da tarefa"
            title="Seção da tarefa"
            onChange={(event) =>
              onUpdate({ section: event.target.value || undefined })
            }
          >
            <option value="">Sem seção</option>
            {sectionOptions.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        )}
        <ProjectDatePicker
          value={scheduledDate}
          taskTitle={task.text}
          onSelect={onSelectDate}
        />
        <button
          type="button"
          className="project-task-subtask-add"
          title="Adicionar subtarefa"
          aria-label={`Adicionar subtarefa em ${task.text || "tarefa"}`}
          onMouseDown={(e) => e.preventDefault()}
          onTouchEnd={(e) => {
            e.preventDefault();
            handleAddSubtask();
          }}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            handleAddSubtask();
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
      </div>

      {hasSubtasks && expanded && (
        <ul className="project-subtasks">
          {subtasks.map((subtask) => (
            <li key={subtask.id} className="project-subtask">
              <label className="project-subtask-check">
                <input
                  type="checkbox"
                  className={`project-task-checkbox checkbox-input checkbox-${checkboxStyle}`}
                  checked={subtask.completed}
                  aria-label={
                    subtask.completed
                      ? `Marcar ${subtask.text || "subtarefa"} como não concluída`
                      : `Concluir ${subtask.text || "subtarefa"}`
                  }
                  onChange={(event) =>
                    handleSubtaskUpdate(subtask.id, {
                      completed: event.target.checked,
                    })
                  }
                  onMouseDown={(event) => event.stopPropagation()}
                />
              </label>
              <EditableCell
                text={subtask.text}
                onTextChange={(text) =>
                  handleSubtaskUpdate(subtask.id, { text })
                }
                onEnter={() => handleSubtaskEnter(subtask.id)}
                onBackspaceEmpty={() => handleSubtaskRemove(subtask.id)}
                shouldFocus={focusedSubtaskId === subtask.id}
                onFocused={() => setFocusedSubtaskId(null)}
                placeholder="Subtarefa..."
                className="project-task-subtask-text"
                completed={subtask.completed}
              />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export default ProjectsView;
