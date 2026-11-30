/**
 * Stats API
 *
 * Read-only queries used by the statistics screen. Fetches a whole date
 * range of checkbox notes at once (unlike the live per-day notes adapter).
 */

import type { DbRow } from "@api/database.types";
import type { NoteBlock } from "@shared/types";
import {
  getLocalData,
  getLocalNoteDates,
  STORAGE_KEYS,
} from "@shared/utils/localStorageSync";
import { sanitizeNoteBlock } from "@shared/utils/validation";
import { notesPersistence } from "@api/notes";

export type StatsNote = {
  id: string;
  date: string;
  text: string;
  isCheckbox: boolean;
  completed: boolean;
  completedAt: string | null;
  routineId: string | null;
  parentId: string | null;
  createdAt: string | null;
};

type DbNoteRow = DbRow<"notes">;

function mapRowToStatsNote(row: Partial<DbNoteRow>): StatsNote {
  return {
    id: String(row.id ?? ""),
    date: String(row.date ?? ""),
    text: String(row.text ?? "").trim(),
    isCheckbox: !!row.is_checkbox,
    completed: !!row.completed,
    completedAt: row.completed_at ?? null,
    routineId: row.routine_id ?? null,
    parentId: row.parent_id ?? null,
    createdAt: row.created_at ?? null,
  };
}

export async function fetchNotesForRange(
  userId: string,
  startDate: string,
  endDate: string,
): Promise<StatsNote[]> {
  const { data, error } = await notesPersistence.remote.selectRange(
    "id,date,text,is_checkbox,completed,completed_at,routine_id,parent_id,created_at",
    { user_id: userId, is_checkbox: true },
    { column: "date", start: startDate, end: endDate },
  );

  if (error || !data) return [];
  return data.map((row) => mapRowToStatsNote(row));
}

export async function fetchAllNotesForRange(
  userId: string,
  startDate: string,
  endDate: string,
): Promise<StatsNote[]> {
  const { data, error } = await notesPersistence.remote.selectRange(
    "id,date,text,is_checkbox,completed,completed_at,routine_id,parent_id,created_at",
    { user_id: userId },
    { column: "date", start: startDate, end: endDate },
  );

  if (error || !data) return [];
  return data.map((row) => mapRowToStatsNote(row));
}

function loadLocalNotesForRange(
  startDate: string,
  endDate: string,
  onlyCheckbox: boolean,
): StatsNote[] {
  if (typeof window === "undefined") return [];

  const notes: StatsNote[] = [];
  for (const date of getLocalNoteDates()) {
    if (date < startDate || date > endDate) continue;
    const stored = getLocalData<Partial<NoteBlock>>(STORAGE_KEYS.NOTES_PREFIX + date);
    for (const raw of stored) {
      const note = sanitizeNoteBlock(raw);
      if (onlyCheckbox && !note.isCheckbox) continue;
      notes.push({
        id: note.id,
        date,
        text: note.text.trim(),
        isCheckbox: note.isCheckbox,
        completed: note.completed,
        completedAt: note.completedAt ?? null,
        routineId: note.routineId ?? null,
        parentId: note.parentId ?? null,
        createdAt: null,
      });
    }
  }
  return notes;
}

export function loadLocalStatsNotes(
  startDate: string,
  endDate: string,
): StatsNote[] {
  return loadLocalNotesForRange(startDate, endDate, true);
}

export function loadLocalAllNotesForRange(
  startDate: string,
  endDate: string,
): StatsNote[] {
  return loadLocalNotesForRange(startDate, endDate, false);
}
