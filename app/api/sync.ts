/**
 * Local-to-remote sync API
 *
 * Runs after login to migrate anonymous localStorage data to Supabase.
 */

import { supabase } from "@api/client";
import { notesPersistence, remoteAdapter as notesRemoteAdapter, toDbRow } from "@api/notes";
import { backlogPersistence, toDbBacklogRow } from "@api/backlog";
import { pagesPersistence, toDbPageRow } from "@api/pages";
import { projectsPersistence, toDbProjectRow } from "@api/projects";
import { routinesPersistence, toDbRoutineRow } from "@api/routines";
import { metasPersistence, toDbMetaRow } from "@api/metas";
import {
  dayMoodHistoryPersistence,
  dayMoodPersistence,
  toDbDayMoodHistoryRow,
  toDbDayMoodRow,
} from "@api/dayMood";
import type {
  BacklogItem,
  DayMood,
  DayMoodHistoryEntry,
  Meta,
  NoteBlock,
  Page,
  Project,
  Routine,
} from "@shared/types";
import {
  getLocalData,
  getLocalNoteDates,
  STORAGE_KEYS,
} from "@shared/utils/localStorageSync";
import {
  sanitizeBacklogItem,
  sanitizeDayMood,
  sanitizeDayMoodHistoryEntry,
  sanitizeMeta,
  sanitizeNoteBlock,
  sanitizePage,
  sanitizeProject,
  sanitizeRoutine,
} from "@shared/utils/validation";
import { selectNotesToSync } from "@shared/utils/syncNoteDedupe";

function clearLocalDataKeys(keys: string[]): void {
  if (typeof window === "undefined") return;
  keys.forEach((key) => localStorage.removeItem(key));
}

export async function syncLocalDataToSupabase(userId: string): Promise<void> {
  if (!supabase) {
    console.warn("Supabase not initialized, cannot sync");
    return;
  }

  const keysToRemove: string[] = [];
  let hadErrors = false;

  // Sync notes
  const noteDates = getLocalNoteDates();
  for (const date of noteDates) {
    const localNotes = getLocalData<NoteBlock>(STORAGE_KEYS.NOTES_PREFIX + date).map(
      (note) => sanitizeNoteBlock(note),
    );

    if (localNotes.length === 0) {
      keysToRemove.push(STORAGE_KEYS.NOTES_PREFIX + date);
      continue;
    }

    // O upsert só é idempotente pelo id: descartamos o que a conta já tem
    // (mesma nota ou a ocorrência da mesma rotina na data) antes de enviar.
    const { data: remoteRows, error: remoteError } =
      await notesPersistence.remote.fetchByUser(userId, {
        filters: { date },
      });

    if (remoteError) {
      console.error("Error reading remote notes before sync:", remoteError);
      hadErrors = true;
      continue;
    }

    const notes = selectNotesToSync(localNotes, remoteRows ?? []);

    if (notes.length === 0) {
      keysToRemove.push(STORAGE_KEYS.NOTES_PREFIX + date);
      continue;
    }

    const ok = await notesRemoteAdapter.upsertMany(notes, userId, date);
    if (!ok) {
      hadErrors = true;

      // Retry item-by-item to reduce impact from a single malformed record.
      await Promise.all(
        notes.map((note, index) =>
          notesPersistence.remote
            .upsertMany([toDbRow(note, index, userId, date)])
            .then(({ error: itemError }) => {
              if (itemError) {
                console.error(
                  "Error syncing note item",
                  { id: note.id, date },
                  itemError,
                );
              }
            }),
        ),
      );
    } else {
      keysToRemove.push(STORAGE_KEYS.NOTES_PREFIX + date);
    }
  }

  // Sync backlog
  const backlog = getLocalData<BacklogItem>(STORAGE_KEYS.BACKLOG).map((item) =>
    sanitizeBacklogItem(item),
  );

  if (backlog.length > 0) {
    const dbBacklog = backlog.map((item) => toDbBacklogRow(item, userId));

    const { error } = await backlogPersistence.remote.upsertMany(dbBacklog);
    if (error) {
      console.error("Error syncing backlog:", error);
      hadErrors = true;
    } else {
      keysToRemove.push(STORAGE_KEYS.BACKLOG);
    }
  }

  // Sync pages
  const pages = getLocalData<Page>(STORAGE_KEYS.PAGES).map((page) => sanitizePage(page));
  if (pages.length > 0) {
    const dbPages = pages.map((page) => toDbPageRow(page, userId));

    const { error } = await pagesPersistence.remote.upsertMany(dbPages);
    if (error) {
      console.error("Error syncing pages:", error);
      hadErrors = true;
    } else {
      keysToRemove.push(STORAGE_KEYS.PAGES);
    }
  }

  // Sync projects (antes do backlog: o item aponta para o projeto)
  const projects = getLocalData<Project>(STORAGE_KEYS.PROJECTS).map((project) =>
    sanitizeProject(project),
  );
  if (projects.length > 0) {
    const dbProjects = projects.map((project, index) =>
      toDbProjectRow(project, userId, index),
    );

    const { error } = await projectsPersistence.remote.upsertMany(dbProjects);
    if (error) {
      console.error("Error syncing projects:", error);
      hadErrors = true;
    } else {
      keysToRemove.push(STORAGE_KEYS.PROJECTS);
    }
  }

  // Sync routines
  const routines = getLocalData<Routine>(STORAGE_KEYS.ROUTINES).map((routine) =>
    sanitizeRoutine(routine),
  );

  if (routines.length > 0) {
    const dbRoutines = routines.map((routine) => toDbRoutineRow(routine, userId));

    const { error } = await routinesPersistence.remote.upsertMany(dbRoutines);
    if (error) {
      console.error("Error syncing routines:", error);
      hadErrors = true;
    } else {
      keysToRemove.push(STORAGE_KEYS.ROUTINES);
    }
  }

  // Sync metas
  const metas = getLocalData<Meta>(STORAGE_KEYS.METAS).map((meta) =>
    sanitizeMeta(meta),
  );

  if (metas.length > 0) {
    const dbMetas = metas.map((meta) => toDbMetaRow(meta, userId));

    const { error } = await metasPersistence.remote.upsertMany(dbMetas);
    if (error) {
      console.error("Error syncing metas:", error);
      hadErrors = true;
    } else {
      keysToRemove.push(STORAGE_KEYS.METAS);
    }
  }

  // Sync humores do dia (registro atual)
  const dayMoods = getLocalData<DayMood>(STORAGE_KEYS.DAY_MOODS).map((day) =>
    sanitizeDayMood(day),
  );

  if (dayMoods.length > 0) {
    const dbDayMoods = dayMoods.map((day) => toDbDayMoodRow(day, userId));

    const { error } = await dayMoodPersistence.remote.upsertMany(dbDayMoods, {
      onConflict: "user_id,date",
    });
    if (error) {
      console.error("Error syncing day moods:", error);
      hadErrors = true;
    } else {
      keysToRemove.push(STORAGE_KEYS.DAY_MOODS);
    }
  }

  // Sync histórico de humores
  const dayMoodHistory = getLocalData<DayMoodHistoryEntry>(
    STORAGE_KEYS.DAY_MOOD_HISTORY,
  ).map((entry) => sanitizeDayMoodHistoryEntry(entry));

  if (dayMoodHistory.length > 0) {
    const dbHistory = dayMoodHistory.map((entry) =>
      toDbDayMoodHistoryRow(entry, userId),
    );

    const { error } = await dayMoodHistoryPersistence.remote.upsertMany(dbHistory);
    if (error) {
      console.error("Error syncing day mood history:", error);
      hadErrors = true;
    } else {
      keysToRemove.push(STORAGE_KEYS.DAY_MOOD_HISTORY);
    }
  }

  if (keysToRemove.length > 0) {
    clearLocalDataKeys(keysToRemove);
  }

  if (hadErrors) {
    console.warn("Local data sync completed with errors.");
  }
}
