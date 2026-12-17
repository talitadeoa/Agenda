import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { BacklogItem } from "@shared/types";
import { generateId } from "@shared/utils/dateUtils";
import { sanitizeNoteBlock } from "@shared/utils/validation";
import { useAuth } from "@core/auth";
import {
  deleteScheduledProjectNote,
  fetchProjectScheduledNotes,
  insertScheduledProjectNote,
  loadLocalProjectScheduledNotes,
  moveScheduledProjectNote,
  remoteAdapter,
  updateScheduledProjectNote,
} from "@api/notes";
import { useFeatureRuntime } from "@features/providers/FeatureRuntime";

export interface ProjectTaskScheduleEntry {
  noteId: string;
  date: string;
  children: Array<{ id: string; date: string }>;
}

type ScheduleMap = Record<string, ProjectTaskScheduleEntry>;

function buildScheduleMap(
  notes: Array<{
    id: string;
    date: string;
    parentId?: string;
    sourceId?: string;
  }>,
): ScheduleMap {
  const childrenByParent = new Map<string, Array<{ id: string; date: string }>>();
  for (const note of notes) {
    if (!note.parentId) continue;
    const list = childrenByParent.get(note.parentId) ?? [];
    list.push({ id: note.id, date: note.date });
    childrenByParent.set(note.parentId, list);
  }

  const entries: ScheduleMap = {};
  for (const note of notes) {
    if (!note.sourceId || note.parentId || entries[note.sourceId]) continue;
    entries[note.sourceId] = {
      noteId: note.id,
      date: note.date,
      children: childrenByParent.get(note.id) ?? [],
    };
  }
  return entries;
}

/**
 * Datas das tarefas de projeto usando a estrutura existente: a tarefa vive no
 * backlog e, ao ganhar um dia, vira uma nota do dia ligada por `sourceId`
 * (e `projectId`). Assim a data é a da nota, sem campo novo no backlog.
 * Aceita vários projetos para o painel montar o mapa de uma vez.
 */
export function useProjectTaskSchedules(projectIds: readonly string[]) {
  const { user } = useAuth();
  const { notifyFeedback } = useFeatureRuntime();
  const [scheduleByTaskId, setScheduleByTaskId] = useState<ScheduleMap>({});
  const [isLoaded, setIsLoaded] = useState(false);
  const scheduleRef = useRef<ScheduleMap>({});
  const projectKey = projectIds.join("\u0000");

  const updateScheduleState = useCallback(
    (updater: (previous: ScheduleMap) => ScheduleMap) => {
      setScheduleByTaskId((previous) => {
        const next = updater(previous);
        scheduleRef.current = next;
        return next;
      });
    },
    [],
  );

  useEffect(() => {
    let active = true;
    const ids = projectKey ? projectKey.split("\u0000") : [];
    if (ids.length === 0) {
      updateScheduleState(() => ({}));
      setIsLoaded(true);
      return;
    }

    setIsLoaded(false);
    (async () => {
      const lists = await Promise.all(
        ids.map((projectId) =>
          user?.id && remoteAdapter.isAvailable()
            ? fetchProjectScheduledNotes(user.id, projectId)
            : loadLocalProjectScheduledNotes(projectId),
        ),
      );
      if (!active) return;
      updateScheduleState(() => buildScheduleMap(lists.flat()));
      setIsLoaded(true);
    })();

    return () => {
      active = false;
    };
  }, [projectKey, user?.id, updateScheduleState]);

  const scheduleTaskOnDate = useCallback(
    async (task: BacklogItem, dateStr: string): Promise<boolean> => {
      const userId = user?.id ?? null;
      const existing = scheduleRef.current[task.id];

      if (existing) {
        if (existing.date === dateStr) return true;
        const movedParent = await moveScheduledProjectNote(
          userId,
          existing.noteId,
          existing.date,
          dateStr,
        );
        if (!movedParent) {
          notifyFeedback({
            level: "error",
            message: "Não foi possível mudar a data da tarefa.",
          });
          return false;
        }

        const movedChildren: Array<{ id: string; date: string }> = [];
        for (const child of existing.children) {
          const moved = await moveScheduledProjectNote(
            userId,
            child.id,
            child.date,
            dateStr,
          );
          movedChildren.push({
            id: child.id,
            date: moved ? dateStr : child.date,
          });
        }

        updateScheduleState((previous) => ({
          ...previous,
          [task.id]: {
            noteId: existing.noteId,
            date: dateStr,
            children: movedChildren,
          },
        }));
        return true;
      }

      const parent = sanitizeNoteBlock({
        id: generateId(),
        text: task.text,
        isCheckbox: true,
        completed: task.completed,
        completedAt: task.completedAt,
        projectId: task.projectId,
        sourceId: task.id,
      });
      const createdParent = await insertScheduledProjectNote(
        userId,
        dateStr,
        parent,
      );
      if (!createdParent) {
        notifyFeedback({
          level: "error",
          message: "Não foi possível agendar a tarefa para este dia.",
        });
        return false;
      }

      const children: Array<{ id: string; date: string }> = [];
      for (const subtask of task.subtasks ?? []) {
        if (!subtask.text.trim()) continue;
        const child = sanitizeNoteBlock({
          id: generateId(),
          text: subtask.text,
          isCheckbox: true,
          completed: subtask.completed,
          completedAt: subtask.completedAt,
          parentId: parent.id,
          projectId: task.projectId,
        });
        const createdChild = await insertScheduledProjectNote(
          userId,
          dateStr,
          child,
        );
        if (createdChild) children.push({ id: child.id, date: dateStr });
      }

      updateScheduleState((previous) => ({
        ...previous,
        [task.id]: {
          noteId: parent.id,
          date: dateStr,
          children,
        },
      }));
      return true;
    },
    [user?.id, notifyFeedback, updateScheduleState],
  );

  const clearTaskSchedule = useCallback(
    async (taskId: string): Promise<boolean> => {
      const userId = user?.id ?? null;
      const existing = scheduleRef.current[taskId];
      if (!existing) return true;

      for (const child of existing.children) {
        await deleteScheduledProjectNote(userId, child.date, child.id);
      }
      const deleted = await deleteScheduledProjectNote(
        userId,
        existing.date,
        existing.noteId,
      );
      if (!deleted) {
        notifyFeedback({
          level: "error",
          message: "Não foi possível remover a data da tarefa.",
        });
        return false;
      }

      updateScheduleState((previous) => {
        const next = { ...previous };
        delete next[taskId];
        return next;
      });
      return true;
    },
    [user?.id, notifyFeedback, updateScheduleState],
  );

  const syncTaskCompletion = useCallback(
    (task: BacklogItem, updates: Partial<BacklogItem>) => {
      if (updates.completed === undefined) return;
      const existing = scheduleRef.current[task.id];
      if (!existing) return;
      void updateScheduledProjectNote(
        user?.id ?? null,
        existing.date,
        existing.noteId,
        {
          completed: updates.completed,
          completedAt: updates.completed
            ? (updates.completedAt ?? new Date().toISOString())
            : undefined,
        },
      );
    },
    [user?.id],
  );

  return {
    scheduleByTaskId,
    isLoaded,
    scheduleTaskOnDate,
    clearTaskSchedule,
    syncTaskCompletion,
  };
}

export function useProjectTaskSchedule(projectId: string | null | undefined) {
  const ids = useMemo(() => (projectId ? [projectId] : []), [projectId]);
  return useProjectTaskSchedules(ids);
}
