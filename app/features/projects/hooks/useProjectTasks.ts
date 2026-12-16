import { useMemo } from "react";
import type { BacklogItem } from "@shared/types";
import { useBacklog } from "@features/backlog";
import { useRoutines } from "@features/routines";
import { useProjectsContext } from "../store";
import {
  buildProjectProgressSummaries,
  computeProjectProgress,
  groupTasksBySection,
  selectProjectRoutines,
  selectProjectTasks,
  splitProjectTasks,
  type ProjectProgress,
} from "../domain/projectProgress";

/**
 * Tarefas do projeto selecionado, já separadas em pendentes/concluídas e em
 * seções. As tarefas vivem no backlog (`backlog.projectId`), então este hook
 * é o único lugar que precisa saber disso.
 */
export function useProjectTasks(projectId?: string | null) {
  const { selectedProjectId } = useProjectsContext();
  const { backlog } = useBacklog();
  const { routines } = useRoutines();
  const targetId = projectId === undefined ? selectedProjectId : projectId;

  return useMemo(() => {
    const tasks = selectProjectTasks(backlog, targetId);
    const { pending, completed } = splitProjectTasks(tasks);
    const sections = groupTasksBySection(tasks);
    const progress: ProjectProgress = computeProjectProgress(tasks);
    const projectRoutines = selectProjectRoutines(routines, targetId);

    return { tasks, pending, completed, sections, progress, routines: projectRoutines };
  }, [backlog, routines, targetId]);
}

/**
 * Resumo pronto por projeto (sem tarefas na assinatura): é o contrato que
 * painéis e badges consomem — `ratio` é `null` quando o projeto não tem
 * tarefas, nunca 100% de graça.
 */
export function useProjectSummaries() {
  const { projects, isLoaded } = useProjectsContext();
  const { backlog } = useBacklog();

  const summaries = useMemo(
    () => buildProjectProgressSummaries(projects, backlog),
    [projects, backlog],
  );

  return { summaries, loading: !isLoaded };
}
