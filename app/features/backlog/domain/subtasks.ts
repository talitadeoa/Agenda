import type { BacklogSubtask } from "@shared/types";
import { generateId } from "@shared/utils/dateUtils";
import { resolveCompletedAt } from "@shared/utils/completionTimestamp";

export function addSubtask(
  subtasks: BacklogSubtask[] | undefined,
  text = "",
): BacklogSubtask[] {
  return [
    ...(subtasks ?? []),
    { id: generateId(), text, completed: false },
  ];
}

export function updateSubtask(
  subtasks: BacklogSubtask[] | undefined,
  id: string,
  updates: Partial<BacklogSubtask>,
): BacklogSubtask[] {
  return (subtasks ?? []).map((subtask) => {
    if (subtask.id !== id) return subtask;

    const completed =
      updates.completed !== undefined ? !!updates.completed : subtask.completed;
    const completedAt =
      updates.completed !== undefined
        ? resolveCompletedAt(completed, subtask.completedAt)
        : subtask.completedAt;

    const { completedAt: _previousCompletedAt, ...rest } = subtask;
    return {
      ...rest,
      ...(updates.text !== undefined ? { text: String(updates.text) } : {}),
      completed,
      ...(completed && completedAt ? { completedAt } : {}),
    };
  });
}

export function removeSubtask(
  subtasks: BacklogSubtask[] | undefined,
  id: string,
): BacklogSubtask[] {
  return (subtasks ?? []).filter((subtask) => subtask.id !== id);
}
