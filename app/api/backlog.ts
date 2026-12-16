import { createPersistenceAdapter } from "@api/persistence";
import type { DbInsert, DbRow, DbUpdate, Json } from "@api/database.types";
import type { BacklogItem, BacklogSubtask } from "@shared/types";
import { STORAGE_KEYS } from "@shared/utils/localStorageSync";
import {
  sanitizeBacklogItem,
  sanitizeBacklogSubtasks,
} from "@shared/utils/validation";

export type DbBacklogRow = DbRow<"backlog">;
export type DbBacklogInsert = DbInsert<"backlog">;
export type DbBacklogUpdate = DbUpdate<"backlog">;

export const backlogPersistence = createPersistenceAdapter<BacklogItem, DbBacklogRow>(
  "backlog",
  STORAGE_KEYS.BACKLOG,
  {
    sanitizeLocal: sanitizeBacklogItem,
  },
);

export function mapDbBacklogRow(row: Partial<DbBacklogRow>): BacklogItem {
  return sanitizeBacklogItem({
    id: row.id,
    text: row.text,
    completed: row.completed,
    completedAt: row.completed_at ?? undefined,
    subtasks: Array.isArray(row.subtasks)
      ? (row.subtasks as unknown as BacklogSubtask[])
      : undefined,
    projectId: row.project_id ?? undefined,
    section: row.section ?? undefined,
    scheduledDate: row.scheduled_date ?? undefined,
    order: typeof row.order === "number" ? row.order : undefined,
  });
}

export function toDbBacklogRow(
  item: BacklogItem,
  userId: string,
): DbBacklogInsert {
  const safe = sanitizeBacklogItem(item);
  return {
    id: safe.id,
    user_id: userId,
    text: safe.text,
    completed: safe.completed,
    completed_at: safe.completedAt ?? null,
    subtasks: (safe.subtasks ?? []) as unknown as Json,
    project_id: safe.projectId ?? null,
    section: safe.section ?? null,
    scheduled_date: safe.scheduledDate ?? null,
    order: safe.order ?? 0,
  };
}

export function loadLocalBacklog(): BacklogItem[] {
  return backlogPersistence.local.load();
}

export function saveLocalBacklog(backlog: BacklogItem[]): void {
  backlogPersistence.local.save(backlog);
}

export async function fetchBacklogByUser(userId: string) {
  const { data, error } = await backlogPersistence.remote.fetchByUser(userId, {
    orderBy: { column: "created_at", ascending: false },
  });

  return {
    data: data ? data.map((row) => mapDbBacklogRow(row)) : null,
    error,
  };
}

export async function insertBacklogItem(row: {
  id: string;
  user_id: string;
  text: string;
  completed: boolean;
  completedAt?: string;
  subtasks?: BacklogSubtask[];
  projectId?: string;
  section?: string;
  scheduledDate?: string;
  order?: number;
}) {
  const safe = toDbBacklogRow(
    {
      id: row.id,
      text: row.text,
      completed: row.completed,
      completedAt: row.completedAt,
      subtasks: row.subtasks,
      projectId: row.projectId,
      section: row.section,
      scheduledDate: row.scheduledDate,
      order: row.order,
    },
    row.user_id,
  );

  return backlogPersistence.remote.insertOne(safe);
}

export async function updateBacklogItem(
  userId: string,
  itemId: string,
  updates: Pick<
    DbBacklogUpdate,
    "text" | "completed" | "completed_at" | "subtasks" | "project_id" | "section" | "scheduled_date" | "order"
  >,
) {
  const safeUpdates: Pick<
    DbBacklogUpdate,
    "text" | "completed" | "completed_at" | "subtasks" | "project_id" | "section" | "scheduled_date" | "order"
  > = {};
  if (updates.text !== undefined) safeUpdates.text = String(updates.text);
  if (updates.completed !== undefined) safeUpdates.completed = !!updates.completed;
  if (updates.completed_at !== undefined) {
    safeUpdates.completed_at = updates.completed_at;
  }
  if (updates.subtasks !== undefined) {
    safeUpdates.subtasks = sanitizeBacklogSubtasks(updates.subtasks) as unknown as Json;
  }
  if (updates.project_id !== undefined) {
    safeUpdates.project_id = updates.project_id;
  }
  if (updates.section !== undefined) safeUpdates.section = updates.section;
  if (updates.scheduled_date !== undefined) {
    safeUpdates.scheduled_date = updates.scheduled_date;
  }
  if (updates.order !== undefined) safeUpdates.order = Number(updates.order);

  return backlogPersistence.remote.updateById(userId, itemId, safeUpdates);
}

export async function deleteBacklogItem(userId: string, itemId: string) {
  return backlogPersistence.remote.deleteById(userId, itemId);
}
