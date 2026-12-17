import type { Page } from "@shared/types";
import { sanitizePage } from "@shared/utils/validation";
import {
  reduceRealtimeEvent,
  type RealtimeChangePayload,
} from "@shared/utils/realtimeEvents";
import { toPageFromRealtimeRow } from "@api/pages";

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
