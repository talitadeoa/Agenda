import type { BacklogItem, Project } from "@shared/types";

export interface ProjectProgress {
  completed: number;
  total: number;
  /**
   * Fração concluída (0..1) ou `null` quando o projeto não tem tarefas.
   * Nunca devolve 1 "de graça": um projeto vazio não está 100% concluído.
   */
  ratio: number | null;
}

/**
 * Ordena as tarefas pela ordem manual (`order`) preservando a ordem de chegada
 * em caso de empate (sort estável). Tarefa sem `order` conta como 0.
 */
export function sortProjectTasks(tasks: BacklogItem[]): BacklogItem[] {
  return [...tasks].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
}

/** Tarefas de um projeto, na ordem manual do projeto (empate = chegada). */
export function selectProjectTasks(
  tasks: BacklogItem[],
  projectId: string | null | undefined,
): BacklogItem[] {
  if (!projectId) return [];
  return sortProjectTasks(tasks.filter((task) => task.projectId === projectId));
}

/**
 * Move a tarefa `fromId` para a posição de `toId` e devolve a nova ordem
 * manual (0..n-1) das tarefas do projeto. Lista vazia quando os ids não
 * existem ou são iguais.
 */
export function buildProjectTaskReorder(
  tasks: BacklogItem[],
  fromId: string,
  toId: string,
): Array<{ id: string; order: number }> {
  if (fromId === toId) return [];
  const ordered = sortProjectTasks(tasks);
  const fromIndex = ordered.findIndex((task) => task.id === fromId);
  const toIndex = ordered.findIndex((task) => task.id === toId);
  if (fromIndex < 0 || toIndex < 0) return [];

  const next = [...ordered];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);

  return next.map((task, index) => ({ id: task.id, order: index }));
}

export function computeProjectProgress(tasks: BacklogItem[]): ProjectProgress {
  const total = tasks.length;
  const completed = tasks.filter((task) => task.completed).length;
  return {
    completed,
    total,
    ratio: total > 0 ? completed / total : null,
  };
}

/** Progresso pronto por projeto — o que painéis e badges consomem. */
export interface ProjectProgressSummary extends ProjectProgress {
  project: Project;
}

export function buildProjectProgressSummaries(
  projects: Project[],
  tasks: BacklogItem[],
): ProjectProgressSummary[] {
  const byProject = new Map<string, BacklogItem[]>();
  for (const task of tasks) {
    if (!task.projectId) continue;
    const list = byProject.get(task.projectId);
    if (list) list.push(task);
    else byProject.set(task.projectId, [task]);
  }

  return projects.map((project) => ({
    project,
    ...computeProjectProgress(byProject.get(project.id) ?? []),
  }));
}

export interface ProjectGroup {
  area: string;
  projects: Project[];
}

/**
 * Agrupa por área preservando a ordem de inserção (ordem do usuário). Projetos
 * sem área caem no grupo "Projetos", que fica por último.
 */
export function groupProjectsByArea(
  projects: Project[],
  emptyAreaLabel = "Projetos",
): ProjectGroup[] {
  const groups = new Map<string, Project[]>();

  for (const project of projects) {
    const area = project.area.trim() || emptyAreaLabel;
    const list = groups.get(area);
    if (list) list.push(project);
    else groups.set(area, [project]);
  }

  const entries = [...groups.entries()];
  entries.sort(([a], [b]) => {
    if (a === emptyAreaLabel) return 1;
    if (b === emptyAreaLabel) return -1;
    return 0;
  });

  return entries.map(([area, grouped]) => ({ area, projects: grouped }));
}

export function sortProjectsByOrder(projects: Project[]): Project[] {
  return [...projects].sort(
    (a, b) => (a.order ?? 0) - (b.order ?? 0) || a.name.localeCompare(b.name, "pt-BR"),
  );
}

/**
 * Rotinas de um projeto. A rotina continua recorrente e nasce no dia como
 * qualquer outra; o projeto apenas a organiza — ela não entra no progresso
 * (progresso conta tarefas, não hábitos).
 */
export function selectProjectRoutines<T extends { projectId?: string }>(
  routines: T[],
  projectId: string | null | undefined,
): T[] {
  if (!projectId) return [];
  return routines.filter((routine) => routine.projectId === projectId);
}

/** Projeto dono de cada rotina, para o chip do menu de rotinas. */
export function buildRoutineProjectNames(
  projects: Project[],
): Map<string, string> {
  return new Map(projects.map((project) => [project.id, project.name]));
}

export function filterProjects(
  projects: Project[],
  query: string,
  tasks: BacklogItem[] = [],
): Project[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return sortProjectsByOrder(projects);

  const taskTextsByProject = new Map<string, string[]>();
  for (const task of tasks) {
    if (!task.projectId) continue;
    const list = taskTextsByProject.get(task.projectId);
    if (list) list.push(task.text);
    else taskTextsByProject.set(task.projectId, [task.text]);
  }

  return sortProjectsByOrder(
    projects.filter((project) => {
      if (project.name.toLowerCase().includes(normalized)) return true;
      if (project.area.toLowerCase().includes(normalized)) return true;
      if (project.description.toLowerCase().includes(normalized)) return true;
      return (taskTextsByProject.get(project.id) ?? []).some((text) =>
        text.toLowerCase().includes(normalized),
      );
    }),
  );
}

/** Tarefas de projeto concluídas e não arquivadas, agrupadas para a lista. */
export function splitProjectTasks(tasks: BacklogItem[]): {
  pending: BacklogItem[];
  completed: BacklogItem[];
} {
  const pending: BacklogItem[] = [];
  const completed: BacklogItem[] = [];

  for (const task of tasks) {
    if (task.completed) completed.push(task);
    else pending.push(task);
  }

  return { pending, completed };
}

/**
 * Tarefas que apontam para um projeto inexistente ficam invisíveis (saem da
 * lista de Pendências e não pertencem a projeto nenhum). Ao excluir o projeto,
 * desvinculá-las as devolve para as Pendências.
 */
export function detachProjectTasks(
  tasks: BacklogItem[],
  projectId: string,
): BacklogItem[] {
  return tasks
    .filter((task) => task.projectId === projectId)
    .map((task) => {
      const { projectId: _projectId, section: _section, ...rest } = task;
      return rest;
    });
}

/** Seções de um projeto na ordem em que aparecem nas tarefas. Tarefas sem seção
 * ficam em `section = ""` e são desenhadas soltas, antes das seções nomeadas.
 */
export function groupTasksBySection(tasks: BacklogItem[]): Array<{
  section: string;
  tasks: BacklogItem[];
}> {
  const groups = new Map<string, BacklogItem[]>();

  for (const task of tasks) {
    if (task.completed) continue;
    const key = task.section?.trim() ?? "";
    const list = groups.get(key);
    if (list) list.push(task);
    else groups.set(key, [task]);
  }

  const entries = [...groups.entries()];
  const named = entries.filter(([section]) => section.length > 0);
  const loose = entries.filter(([section]) => section.length === 0);

  return [...loose, ...named].map(([section, grouped]) => ({
    section,
    tasks: grouped,
  }));
}
