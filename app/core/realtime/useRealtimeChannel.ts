import { useEffect, useRef, useCallback } from "react";
import type { RealtimePostgresChangesPayload } from "@supabase/supabase-js";
import {
  __realtimeTestHooks,
  subscribeToRealtimeChanges,
} from "@api/realtime";
import type { RealtimeCallback, TableName } from "@api/realtime";
import { useAuth } from "@core/auth";

export type { RealtimeCallback, TableName };
export { __realtimeTestHooks };

// ── Hook ──────────────────────────────────────────────────────────────

/**
 * Subscribe to Realtime changes for a specific table.
 * All subscriptions share a single WebSocket channel.
 */
export function useRealtimeChannel(
  table: TableName,
  callback: RealtimeCallback,
) {
  const { user } = useAuth();
  const callbackRef = useRef(callback);
  callbackRef.current = callback;

  const stableCallback = useCallback(
    (payload: RealtimePostgresChangesPayload<Record<string, unknown>>) => {
      callbackRef.current(payload);
    },
    []
  );

  useEffect(() => {
    if (!user?.id) return;
    return subscribeToRealtimeChanges(user.id, table, stableCallback);
  }, [user?.id, table, stableCallback]);
}
