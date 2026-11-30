export interface RealtimeChangePayload {
  eventType?: string;
  new?: Record<string, unknown>;
  old?: Record<string, unknown>;
}

interface ReduceRealtimeOptions<T> {
  sort?: (a: T, b: T) => number;
  dedupeOnInsert?: boolean;
  prepend?: boolean;
}

/**
 * Applies a realtime INSERT/UPDATE/DELETE payload to a collection.
 * Returns null when the payload does not change the collection.
 */
export function reduceRealtimeEvent<T extends { id: string }>(
  previous: T[],
  payload: RealtimeChangePayload,
  mapNew: (raw: Record<string, unknown>) => T,
  options: ReduceRealtimeOptions<T> = {},
): T[] | null {
  const { eventType } = payload;

  if (eventType === "INSERT" && payload.new) {
    const item = mapNew(payload.new);
    if (
      options.dedupeOnInsert &&
      previous.some((current) => current.id === item.id)
    ) {
      return null;
    }
    const next = options.prepend ? [item, ...previous] : [...previous, item];
    return options.sort ? next.sort(options.sort) : next;
  }

  if (eventType === "UPDATE" && payload.new) {
    const item = mapNew(payload.new);
    return previous.map((current) => (current.id === item.id ? item : current));
  }

  if (eventType === "DELETE") {
    const deletedId =
      typeof payload.old?.id === "string" ? payload.old.id : undefined;
    if (!deletedId) return null;
    return previous.filter((current) => current.id !== deletedId);
  }

  return null;
}
