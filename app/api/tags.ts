import { getLocalNoteDates } from "@shared/utils/localStorageSync";
import { logError } from "@shared/utils/logger";
import { backlogPersistence, loadLocalBacklog } from "@api/backlog";
import { localAdapter, notesPersistence } from "@api/notes";

export interface HistoricalTagSource {
  text: string;
  usedAt?: string | null;
}

interface NoteTagRow {
  text?: string | null;
  date?: string | null;
  created_at?: string | null;
}

interface BacklogTagRow {
  text?: string | null;
  created_at?: string | null;
  subtasks?: Array<{ text?: string | null }> | null;
}

function joinBacklogText(
  text: string | null | undefined,
  subtasks: Array<{ text?: string | null }> | null | undefined,
): string {
  return [text ?? "", ...(subtasks ?? []).map((subtask) => subtask.text ?? "")]
    .map((part) => part.trim())
    .filter(Boolean)
    .join("\n");
}

function hasTag(text: string): boolean {
  return text.includes("#");
}

function loadLocalTagSources(): HistoricalTagSource[] {
  const sources: HistoricalTagSource[] = [];

  for (const date of getLocalNoteDates()) {
    for (const note of localAdapter.load(date)) {
      if (!hasTag(note.text)) continue;
      sources.push({ text: note.text, usedAt: date });
    }
  }

  for (const item of loadLocalBacklog()) {
    const text = joinBacklogText(item.text, item.subtasks);
    if (!hasTag(text)) continue;
    sources.push({ text });
  }

  return sources;
}

async function fetchRemoteNoteTagSources(
  userId: string,
): Promise<HistoricalTagSource[] | null> {
  const { data, error } = await notesPersistence.remote.query<NoteTagRow[]>(
    async (tableRef) => {
      const response = await tableRef
        .select("text,date,created_at")
        .eq("user_id", userId)
        .order("date", { ascending: false });

      return {
        data: (response.data ?? null) as NoteTagRow[] | null,
        error: response.error,
      };
    },
  );

  if (error || !data) {
    logError("Error loading note tag sources:", error);
    return null;
  }

  return data
    .map((row) => ({
      text: String(row.text ?? ""),
      usedAt: row.created_at ?? row.date ?? null,
    }))
    .filter((source) => hasTag(source.text));
}

async function fetchRemoteBacklogTagSources(
  userId: string,
): Promise<HistoricalTagSource[] | null> {
  const { data, error } = await backlogPersistence.remote.query<BacklogTagRow[]>(
    async (tableRef) => {
      const response = await tableRef
        .select("text,created_at,subtasks")
        .eq("user_id", userId)
        .order("created_at", { ascending: false });

      return {
        data: (response.data ?? null) as BacklogTagRow[] | null,
        error: response.error,
      };
    },
  );

  if (error || !data) {
    logError("Error loading backlog tag sources:", error);
    return null;
  }

  return data
    .map((row) => ({
      text: joinBacklogText(
        row.text,
        Array.isArray(row.subtasks) ? row.subtasks : null,
      ),
      usedAt: row.created_at ?? null,
    }))
    .filter((source) => hasTag(source.text));
}

export async function fetchHistoricalTagSources(
  userId: string | null,
): Promise<HistoricalTagSource[]> {
  const hasRemote =
    Boolean(userId) &&
    notesPersistence.isRemoteAvailable() &&
    backlogPersistence.isRemoteAvailable();

  if (!userId || !hasRemote) {
    return loadLocalTagSources();
  }

  const [noteSources, backlogSources] = await Promise.all([
    fetchRemoteNoteTagSources(userId),
    fetchRemoteBacklogTagSources(userId),
  ]);

  if (noteSources === null || backlogSources === null) {
    return [
      ...(noteSources ?? []),
      ...(backlogSources ?? []),
      ...loadLocalTagSources(),
    ];
  }

  return [...noteSources, ...backlogSources];
}
