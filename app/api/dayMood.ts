/**
 * Day Emoji API
 *
 * Persistência do humor do dia (registro atual) e do histórico de humores.
 *
 * Regras:
 * - `day_moods` tem no máximo uma linha por (user_id, date) — o registro do dia
 *   é atualizado, não duplicado.
 * - `day_mood_history` é append-only: cada humor registrado vira um evento
 *   com data/horário (`selected_at`).
 */

import { createPersistenceAdapter } from "@api/persistence";
import type { DbInsert, DbRow } from "@api/database.types";
import type { DayMood, DayMoodHistoryEntry } from "@shared/types";
import { STORAGE_KEYS } from "@shared/utils/localStorageSync";
import { logError } from "@shared/utils/logger";
import {
  sanitizeDayMood,
  sanitizeDayMoodHistoryEntry,
} from "@shared/utils/validation";

export type DbDayMoodRow = DbRow<"day_moods">;
export type DbDayMoodInsert = DbInsert<"day_moods">;
export type DbDayMoodHistoryRow = DbRow<"day_mood_history">;
export type DbDayMoodHistoryInsert = DbInsert<"day_mood_history">;

export const dayMoodPersistence = createPersistenceAdapter<
  DayMood,
  DbDayMoodRow
>("day_moods", STORAGE_KEYS.DAY_MOODS, {
  sanitizeLocal: sanitizeDayMood,
});

export const dayMoodHistoryPersistence = createPersistenceAdapter<
  DayMoodHistoryEntry,
  DbDayMoodHistoryRow
>("day_mood_history", STORAGE_KEYS.DAY_MOOD_HISTORY, {
  sanitizeLocal: sanitizeDayMoodHistoryEntry,
});

export function mapDbDayMoodRow(row: Partial<DbDayMoodRow>): DayMood {
  return sanitizeDayMood({
    id: row.id,
    date: row.date,
    emoji: row.emoji,
    note: row.note ?? "",
    updatedAt: row.updated_at ?? undefined,
  });
}

export function toDbDayMoodRow(
  dayMood: DayMood,
  userId: string,
): DbDayMoodInsert {
  const safe = sanitizeDayMood(dayMood);
  return {
    id: safe.id,
    user_id: userId,
    date: safe.date,
    emoji: safe.emoji,
    note: safe.note,
    updated_at: safe.updatedAt,
  };
}

export function mapDbDayMoodHistoryRow(
  row: Partial<DbDayMoodHistoryRow>,
): DayMoodHistoryEntry {
  return sanitizeDayMoodHistoryEntry({
    id: row.id,
    date: row.date,
    emoji: row.emoji,
    note: row.note ?? "",
    selectedAt: row.selected_at ?? undefined,
  });
}

export function toDbDayMoodHistoryRow(
  entry: DayMoodHistoryEntry,
  userId: string,
): DbDayMoodHistoryInsert {
  const safe = sanitizeDayMoodHistoryEntry(entry);
  return {
    id: safe.id,
    user_id: userId,
    date: safe.date,
    emoji: safe.emoji,
    note: safe.note,
    selected_at: safe.selectedAt,
  };
}

export const dayMoodRemote = {
  isAvailable(): boolean {
    return dayMoodPersistence.isRemoteAvailable();
  },
  async loadAll(userId: string): Promise<DayMood[]> {
    const { data, error } = await dayMoodPersistence.remote.fetchByUser(
      userId,
      { orderBy: { column: "date", ascending: true } },
    );

    if (error || !data) {
      logError("Error loading day moods:", error);
      return [];
    }
    return data.map((row) => mapDbDayMoodRow(row));
  },

  async save(dayMood: DayMood, userId: string): Promise<boolean> {
    const { error } = await dayMoodPersistence.remote.upsertMany(
      [toDbDayMoodRow(dayMood, userId)],
      { onConflict: "user_id,date" },
    );
    if (error) {
      logError("Error saving day mood:", error);
      return false;
    }
    return true;
  },

  async loadHistory(userId: string): Promise<DayMoodHistoryEntry[]> {
    const { data, error } =
      await dayMoodHistoryPersistence.remote.fetchByUser(userId, {
        orderBy: { column: "selected_at", ascending: false },
      });

    if (error || !data) {
      logError("Error loading day mood history:", error);
      return [];
    }
    return data.map((row) => mapDbDayMoodHistoryRow(row));
  },

  async appendHistory(
    entry: DayMoodHistoryEntry,
    userId: string,
  ): Promise<boolean> {
    const { error } = await dayMoodHistoryPersistence.remote.insertOne(
      toDbDayMoodHistoryRow(entry, userId),
    );
    if (error) {
      logError("Error appending day mood history:", error);
      return false;
    }
    return true;
  },

  async remove(date: string, userId: string): Promise<boolean> {
    const { error } = await dayMoodPersistence.remote.deleteWhere({
      user_id: userId,
      date,
    });
    if (error) {
      logError("Error removing day mood:", error);
      return false;
    }
    return true;
  },
};

export function loadLocalDayMoods(): DayMood[] {
  return dayMoodPersistence.local.load();
}

export function loadLocalDayMoodHistory(): DayMoodHistoryEntry[] {
  return dayMoodHistoryPersistence.local.load();
}

export function saveLocalDayMoods(dayMoods: DayMood[]): void {
  dayMoodPersistence.local.save(dayMoods);
}

export function saveLocalDayMoodHistory(
  history: DayMoodHistoryEntry[],
): void {
  dayMoodHistoryPersistence.local.save(history);
}
