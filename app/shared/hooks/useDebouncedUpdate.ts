import { useCallback, useRef, useEffect } from "react";

/**
 * Generic debounced-update helper used by hooks that need to batch
 * rapid text/content changes before persisting to Supabase.
 *
 * Manages a `Map<id, timer>` and a `Map<id, pendingValue>` so that
 * each entity (backlog item, page, etc.) has its own independent debounce.
 */
export function useDebouncedUpdate<T>(
  debounceMs: number,
  persistFn: (id: string, value: T) => Promise<void>,
) {
  const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const pendingRef = useRef<Map<string, T>>(new Map());

  const schedule = useCallback(
    (id: string, value: T) => {
      const existing = timersRef.current.get(id);
      if (existing) clearTimeout(existing);

      pendingRef.current.set(id, value);

      const timer = setTimeout(() => {
        timersRef.current.delete(id);
        const v = pendingRef.current.get(id);
        pendingRef.current.delete(id);
        if (v !== undefined) {
          persistFn(id, v).catch((err) =>
            console.error("Error in debounced update:", err),
          );
        }
      }, debounceMs);

      timersRef.current.set(id, timer);
    },
    [debounceMs, persistFn],
  );

  const flush = useCallback(
    async (id: string) => {
      const timer = timersRef.current.get(id);
      if (timer) {
        clearTimeout(timer);
        timersRef.current.delete(id);
      }
      const v = pendingRef.current.get(id);
      pendingRef.current.delete(id);
      if (v !== undefined) {
        await persistFn(id, v);
      }
    },
    [persistFn],
  );

  const clear = useCallback((id: string) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }
    pendingRef.current.delete(id);
  }, []);

  const hasPending = useCallback((id: string) => pendingRef.current.has(id), []);

  // Cleanup all timers on unmount
  useEffect(() => {
    return () => {
      for (const timer of timersRef.current.values()) clearTimeout(timer);
      timersRef.current.clear();
      pendingRef.current.clear();
    };
  }, []);

  return { schedule, flush, clear, hasPending };
}
