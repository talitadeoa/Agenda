import type {
  RealtimeChannel,
  RealtimePostgresChangesPayload,
} from "@supabase/supabase-js";
import { supabase } from "@api/client";

export type TableName =
  | "notes"
  | "routines"
  | "backlog"
  | "pages"
  | "metas"
  | "day_moods"
  | "day_mood_history"
  | "projects";
export type RealtimeCallback = (
  payload: RealtimePostgresChangesPayload<Record<string, unknown>>,
) => void;

interface Listener {
  table: TableName;
  callback: RealtimeCallback;
}

let sharedChannel: RealtimeChannel | null = null;
let sharedChannelUserId: string | null = null;
let listeners: Listener[] = [];
let refCount = 0;

function notifyListeners(
  table: TableName,
  payload: RealtimePostgresChangesPayload<Record<string, unknown>>,
) {
  for (const listener of listeners) {
    if (listener.table !== table) continue;

    try {
      listener.callback(payload);
    } catch (err) {
      console.error(`Realtime listener error (${table}):`, err);
    }
  }
}

function ensureChannel(userId: string) {
  if (!supabase) return;

  if (sharedChannel && sharedChannelUserId === userId) return;

  if (sharedChannel) {
    supabase.removeChannel(sharedChannel);
    sharedChannel = null;
  }

  sharedChannelUserId = userId;

  sharedChannel = supabase
    .channel(`Agenda_${userId}`)
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "notes", filter: `user_id=eq.${userId}` },
      (payload) => notifyListeners("notes", payload),
    )
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "routines", filter: `user_id=eq.${userId}` },
      (payload) => notifyListeners("routines", payload),
    )
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "backlog", filter: `user_id=eq.${userId}` },
      (payload) => notifyListeners("backlog", payload),
    )
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "pages", filter: `user_id=eq.${userId}` },
      (payload) => notifyListeners("pages", payload),
    )
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "metas", filter: `user_id=eq.${userId}` },
      (payload) => notifyListeners("metas", payload),
    )
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "day_moods", filter: `user_id=eq.${userId}` },
      (payload) => notifyListeners("day_moods", payload),
    )
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "day_mood_history", filter: `user_id=eq.${userId}` },
      (payload) => notifyListeners("day_mood_history", payload),
    )
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "projects", filter: `user_id=eq.${userId}` },
      (payload) => notifyListeners("projects", payload),
    )
    .subscribe();
}

function teardownChannelIfUnused() {
  if (refCount <= 0 && sharedChannel && supabase) {
    supabase.removeChannel(sharedChannel);
    sharedChannel = null;
    sharedChannelUserId = null;
  }
}

export function subscribeToRealtimeChanges(
  userId: string,
  table: TableName,
  callback: RealtimeCallback,
): (() => void) | undefined {
  if (!supabase || !userId) return undefined;

  const listener: Listener = { table, callback };
  listeners.push(listener);
  refCount++;
  ensureChannel(userId);

  return () => {
    listeners = listeners.filter((l) => l !== listener);
    refCount--;
    teardownChannelIfUnused();
  };
}

function resetRealtimeStateForTests() {
  if (sharedChannel && supabase) {
    supabase.removeChannel(sharedChannel);
  }
  sharedChannel = null;
  sharedChannelUserId = null;
  listeners = [];
  refCount = 0;
}

function addListenerForTests(listener: Listener) {
  listeners.push(listener);
}

export const __realtimeTestHooks = {
  notifyListeners,
  resetRealtimeStateForTests,
  addListenerForTests,
};
