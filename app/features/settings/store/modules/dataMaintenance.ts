import type { DatabaseImportResult } from "@features/settings/services/databaseTransfer";

export interface StorageLike {
  length: number;
  key: (index: number) => string | null;
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
}

const NOTES_PREFIX = "Agenda_notes_";

function parseJsonArray(text: string | null): unknown[] {
  if (!text) return [];

  try {
    const parsed = JSON.parse(text);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function collectNotesByDateFromStorage(storage: StorageLike) {
  const notesByDate: Record<string, unknown[]> = {};

  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (!key?.startsWith(NOTES_PREFIX)) continue;

    const dateKey = key.replace(NOTES_PREFIX, "");
    notesByDate[dateKey] = parseJsonArray(storage.getItem(key));
  }

  return notesByDate;
}

export function applyImportedDatabaseToStorage(
  storage: StorageLike,
  parsed: DatabaseImportResult,
) {
  storage.setItem("Agenda_routines", JSON.stringify(parsed.routines));
  storage.setItem("Agenda_backlog", JSON.stringify(parsed.backlog));
  storage.setItem("Agenda_metas", JSON.stringify(parsed.metas ?? []));

  // Backups antigos não têm as colunas de emoji: preserva o que existe no
  // dispositivo em vez de gravar listas vazias.
  if (parsed.hasDayMoodColumns) {
    storage.setItem("Agenda_day_moods", JSON.stringify(parsed.dayMoods ?? []));
    storage.setItem(
      "Agenda_day_mood_history",
      JSON.stringify(parsed.dayMoodHistory ?? []),
    );
  }

  // Mesma regra para a entidade de projetos, adicionada depois dos backups
  // antigos: sem as colunas, o que existe no dispositivo fica intacto.
  if (parsed.hasProjectColumns) {
    storage.setItem("Agenda_projects", JSON.stringify(parsed.projects ?? []));
  }

  const keysToRemove: string[] = [];
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (key?.startsWith(NOTES_PREFIX)) keysToRemove.push(key);
  }
  keysToRemove.forEach((key) => storage.removeItem(key));

  Object.entries(parsed.notesByDate).forEach(([dateKey, notesArray]) => {
    storage.setItem(`${NOTES_PREFIX}${dateKey}`, JSON.stringify(notesArray));
  });
}
