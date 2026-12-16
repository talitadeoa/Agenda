import type { Project } from "@shared/types";
import { sanitizeProject } from "@shared/utils/validation";
import {
  reduceRealtimeEvent,
  type RealtimeChangePayload,
} from "@shared/utils/realtimeEvents";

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
    archived: projectRow.archived === true,
    order: typeof projectRow.order === "number" ? projectRow.order : undefined,
    createdAt: asOptionalString(projectRow.created_at),
    updatedAt: asOptionalString(projectRow.updated_at),
    user_id: asOptionalString(projectRow.user_id),
  });
}

type ProjectSourceRow = Partial<Project> | Record<string, unknown>;

export function sanitizeProjectsCollection(rows: ProjectSourceRow[]): Project[] {
  return rows.map((row) => sanitizeProject(row));
}

export function applyRealtimeProjectEvent(
  previous: Project[],
  payload: RealtimeChangePayload,
): Project[] {
  return (
    reduceRealtimeEvent(previous, payload, toProjectFromRealtimeRow, {
      dedupeOnInsert: true,
      sort: (a, b) => (a.order ?? 0) - (b.order ?? 0),
    }) ?? previous
  );
}
