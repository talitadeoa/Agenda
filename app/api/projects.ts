import { createPersistenceAdapter } from "@api/persistence";
import type { DbInsert, DbRow, DbUpdate } from "@api/database.types";
import type { Project } from "@shared/types";
import { STORAGE_KEYS } from "@shared/utils/localStorageSync";
import {
  sanitizeProject,
  sanitizeProjectImageUrl,
} from "@shared/utils/validation";

export type DbProjectRow = DbRow<"projects">;
export type DbProjectInsert = DbInsert<"projects">;
export type DbProjectUpdate = DbUpdate<"projects">;

export const projectsPersistence = createPersistenceAdapter<
  Project,
  DbProjectRow
>("projects", STORAGE_KEYS.PROJECTS, {
  sanitizeLocal: sanitizeProject,
});

export function mapDbProjectRow(row: Partial<DbProjectRow>): Project {
  return sanitizeProject({
    id: row.id,
    user_id: row.user_id,
    name: row.name,
    description: row.description ?? "",
    area: row.area ?? "",
    color: row.color,
    imageUrl: row.image_url ?? "",
    archived: row.archived === true,
    order: typeof row.order === "number" ? row.order : undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  });
}

function asOptionalString(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

export function toProjectFromRealtimeRow(
  projectRow: Record<string, unknown>,
): Project {
  return sanitizeProject({
    id: asOptionalString(projectRow.id),
    name: asOptionalString(projectRow.name),
    description: asOptionalString(projectRow.description),
    area: asOptionalString(projectRow.area),
    color: typeof projectRow.color === "number" ? projectRow.color : undefined,
    imageUrl: asOptionalString(projectRow.image_url),
    archived: projectRow.archived === true,
    order: typeof projectRow.order === "number" ? projectRow.order : undefined,
    createdAt: asOptionalString(projectRow.created_at),
    updatedAt: asOptionalString(projectRow.updated_at),
    user_id: asOptionalString(projectRow.user_id),
  });
}

export function toDbProjectRow(
  project: Project,
  userId: string,
  fallbackOrder = project.order ?? 0,
): DbProjectInsert {
  const safe = sanitizeProject({ ...project, user_id: userId });

  return {
    id: safe.id,
    user_id: userId,
    name: safe.name,
    description: safe.description,
    area: safe.area,
    color: safe.color,
    image_url: safe.imageUrl,
    archived: safe.archived,
    order: safe.order ?? fallbackOrder,
    created_at: safe.createdAt,
    updated_at: safe.updatedAt,
  };
}

export function loadLocalProjects(): Project[] {
  return projectsPersistence.local.load();
}

export function saveLocalProjects(projects: Project[]): void {
  projectsPersistence.local.save(projects);
}

export async function fetchProjectsByUser(userId: string) {
  const { data, error } = await projectsPersistence.remote.fetchByUser(
    userId,
    { orderBy: { column: "order", ascending: true } },
  );

  return {
    data: data ? data.map((row) => mapDbProjectRow(row)) : null,
    error,
  };
}

export async function insertProject(row: {
  user_id: string;
  name: string;
  description?: string;
  area?: string;
  color?: number;
  imageUrl?: string;
  archived?: boolean;
  order?: number;
}) {
  const parsed = sanitizeProject({
    name: row.name,
    description: row.description,
    area: row.area,
    color: row.color,
    imageUrl: row.imageUrl,
    archived: row.archived,
    order: row.order,
  });

  const { data, error } = await projectsPersistence.remote.insertOne(
    toDbProjectRow(parsed, row.user_id, row.order ?? 0),
    { select: "single" },
  );

  return {
    data: data ? mapDbProjectRow(data) : null,
    error,
  };
}

type ProjectDbUpdateFields =
  | "name"
  | "description"
  | "area"
  | "color"
  | "image_url"
  | "archived"
  | "order"
  | "updated_at";

export async function updateProjectById(
  userId: string,
  projectId: string,
  updates: Pick<DbProjectUpdate, ProjectDbUpdateFields>,
) {
  const safeUpdates: Pick<DbProjectUpdate, ProjectDbUpdateFields> = {};
  if (updates.name !== undefined) safeUpdates.name = String(updates.name);
  if (updates.description !== undefined) {
    safeUpdates.description = String(updates.description);
  }
  if (updates.area !== undefined) safeUpdates.area = String(updates.area);
  if (updates.color !== undefined) safeUpdates.color = Number(updates.color);
  if (updates.image_url !== undefined) {
    safeUpdates.image_url = sanitizeProjectImageUrl(updates.image_url);
  }
  if (updates.archived !== undefined) safeUpdates.archived = !!updates.archived;
  if (updates.order !== undefined) safeUpdates.order = Number(updates.order);
  if (updates.updated_at !== undefined) {
    safeUpdates.updated_at = String(updates.updated_at);
  }

  return projectsPersistence.remote.updateById(userId, projectId, safeUpdates);
}

export async function updateProjectOrders(
  userId: string,
  orders: { id: string; order: number }[],
) {
  return projectsPersistence.remote.upsertMany(
    orders.map(({ id, order }) => ({ id, user_id: userId, order })),
  );
}

export async function deleteProjectById(userId: string, projectId: string) {
  return projectsPersistence.remote.deleteById(userId, projectId);
}
