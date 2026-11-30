import type { Page } from "@shared/types";
import { sanitizePage } from "@shared/utils/validation";
import {
  reduceRealtimeEvent,
  type RealtimeChangePayload,
} from "@shared/utils/realtimeEvents";

function asOptionalString(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

export function toPageFromRealtimeRow(pageRow: Record<string, unknown>): Page {
  return sanitizePage({
    id: asOptionalString(pageRow.id),
    title: asOptionalString(pageRow.title),
    content: asOptionalString(pageRow.content),
    pinned: pageRow.pinned === true,
    createdAt: asOptionalString(pageRow.created_at),
    updatedAt: asOptionalString(pageRow.updated_at),
    user_id: asOptionalString(pageRow.user_id),
  });
}

type PageSourceRow = Partial<Page> | Record<string, unknown>;

export function sanitizePagesCollection(rows: PageSourceRow[]): Page[] {
  return rows.map((row) => sanitizePage(row));
}

export function applyRealtimePageEvent(
  previous: Page[],
  payload: RealtimeChangePayload,
): Page[] {
  return (
    reduceRealtimeEvent(previous, payload, toPageFromRealtimeRow, {
      dedupeOnInsert: true,
      prepend: true,
    }) ?? previous
  );
}
