/**
 * Local storage helpers used by offline/anonymous flows.
 * This module must stay local-only (no remote infrastructure calls).
 */

// Storage keys
export const STORAGE_KEYS = {
  NOTES_PREFIX: "Agenda_notes_",
  BACKLOG: "Agenda_backlog",
  PAGES: "Agenda_pages",
  PROJECTS: "Agenda_projects",
  ROUTINES: "Agenda_routines",
  METAS: "Agenda_metas",
  /** Humor do dia (registro atual), array plano ordenado por data. */
  DAY_MOODS: "Agenda_day_moods",
  /** Histórico de humores selecionados, array plano ordenado por data/hora. */
  DAY_MOOD_HISTORY: "Agenda_day_mood_history",
} as const;

// Generic get/set helpers
export function getLocalData<T>(key: string): T[] {
  if (typeof window === "undefined") return [];

  try {
    const data = localStorage.getItem(key);
    return data ? JSON.parse(data) : [];
  } catch (error) {
    console.warn("Error reading localStorage:", error);
    return [];
  }
}

export function setLocalData<T>(key: string, data: T[]): void {
  if (typeof window === "undefined") return;

  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch (error) {
    console.warn("Error writing to localStorage:", error);
  }
}

// Get all dates that have locally persisted notes.
export function getLocalNoteDates(): string[] {
  if (typeof window === "undefined") return [];

  return Object.keys(localStorage)
    .filter((key) => key.startsWith(STORAGE_KEYS.NOTES_PREFIX))
    .map((key) => key.replace(STORAGE_KEYS.NOTES_PREFIX, ""));
}

export function hasLocalDataToSync(): boolean {
  if (typeof window === "undefined") return false;

  for (const key of Object.keys(localStorage)) {
    const isNotes = key.startsWith(STORAGE_KEYS.NOTES_PREFIX);
    const isKnownListKey =
      key === STORAGE_KEYS.BACKLOG ||
      key === STORAGE_KEYS.PAGES ||
      key === STORAGE_KEYS.PROJECTS ||
      key === STORAGE_KEYS.ROUTINES ||
      key === STORAGE_KEYS.METAS ||
      key === STORAGE_KEYS.DAY_MOODS ||
      key === STORAGE_KEYS.DAY_MOOD_HISTORY;

    if (!isNotes && !isKnownListKey) continue;

    const data = localStorage.getItem(key);
    if (!data) continue;

    try {
      const parsed = JSON.parse(data);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return true;
      }
    } catch (error) {
      console.warn("Skipping invalid localStorage data for key:", key, error);
    }
  }

  return false;
}
