/**
 * Lunations API
 *
 * Manifestation notes for new/full moons. They are stored as regular notes on
 * the moon's date (localStorage when anonymous, Supabase when logged in) so
 * they also show up on that day in the calendar. Each lunation reuses a stable,
 * date-derived note id (`lunationNoteId`) to stay idempotent.
 */

import { fetchNotesByIds, localAdapter, remoteAdapter } from "@api/notes";
import { lunationNoteId } from "@shared/utils/lunarUtils";
import { sanitizeNoteBlock } from "@shared/utils/validation";

export async function readLunationTexts(
  userId: string | null,
  dates: string[],
): Promise<Record<string, string>> {
  const result: Record<string, string> = {};
  for (const date of dates) result[date] = "";

  if (dates.length === 0) return result;

  if (userId && remoteAdapter.isAvailable()) {
    const notesById = await fetchNotesByIds(
      userId,
      dates.map((date) => lunationNoteId(date)),
    );

    for (const date of dates) {
      const note = notesById[lunationNoteId(date)];
      if (note) result[date] = note.text;
    }
    return result;
  }

  for (const date of dates) {
    const note = localAdapter
      .load(date)
      .find((item) => item.id === lunationNoteId(date));
    if (note) result[date] = note.text;
  }
  return result;
}

export async function writeLunationText(
  userId: string | null,
  date: string,
  text: string,
): Promise<void> {
  const id = lunationNoteId(date);
  const trimmed = text.trim();

  if (userId && remoteAdapter.isAvailable()) {
    const dayNotes = await remoteAdapter.load(userId, date);
    const existing = dayNotes.find((note) => note.id === id);

    if (!trimmed) {
      if (existing) await remoteAdapter.deleteOne(id, userId);
      return;
    }

    const note = sanitizeNoteBlock({
      id,
      text: trimmed,
      isCheckbox: false,
      completed: false,
    });

    if (existing) {
      await remoteAdapter.updateFields(id, userId, { text: note.text });
    } else {
      await remoteAdapter.insertOne(note, dayNotes.length, userId, date);
    }
    return;
  }

  const next = localAdapter.load(date).filter((note) => note.id !== id);
  if (trimmed) {
    next.push(
      sanitizeNoteBlock({ id, text: trimmed, isCheckbox: false, completed: false }),
    );
  }
  localAdapter.save(date, next);
}
