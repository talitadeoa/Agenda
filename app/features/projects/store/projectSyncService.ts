import type { Project } from "@shared/types";
import { sanitizeProject } from "@shared/utils/validation";
import {
  reduceRealtimeEvent,
  type RealtimeChangePayload,
} from "@shared/utils/realtimeEvents";
import { toProjectFromRealtimeRow } from "@api/projects";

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
