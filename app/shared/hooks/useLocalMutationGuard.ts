import { useCallback, useRef, useEffect } from "react";

const MUTATION_GUARD_TIMEOUT_MS = 2000;

/**
 * Provides a "local mutation" guard to prevent realtime events from
 * overwriting optimistic UI updates. Used by hooks that sync with Supabase
 * and receive realtime payloads.
 *
 * Returns:
 *  - `markLocalMutation` — call before/after a local write so incoming
 *    realtime events are ignored for a short window.
 *  - `isLocalMutation` — read inside the realtime callback to decide
 *    whether to skip the event.
 */
export function useLocalMutationGuard() {
  const inProgressRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const markLocalMutation = useCallback(() => {
    inProgressRef.current = true;
    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }
    timerRef.current = setTimeout(() => {
      inProgressRef.current = false;
    }, MUTATION_GUARD_TIMEOUT_MS);
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  return {
    markLocalMutation,
    isLocalMutation: () => inProgressRef.current,
  };
}
