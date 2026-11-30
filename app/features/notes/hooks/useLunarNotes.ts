import { useState, useEffect, useCallback, useMemo } from "react";
import type { NoteBlock } from "@shared/types";
import {
  fetchLunarNotesByRange,
  localAdapter,
  remoteAdapter,
} from "@api/notes";
import { useAuth } from "@core/auth";
import { resolveCompletedAt } from "@shared/utils/completionTimestamp";
import {
  overlayLiveDayNotes,
  selectLiveDayNotes,
} from "@features/notes/domain/liveDayNotes";

interface UseLunarNotesOptions {
  selectedDate: Date;
  enabled: boolean;
  currentDayNotes: NoteBlock[];
  currentDateStr: string;
  /** Ver `useWeekNotes`: evita zerar o dia atual durante o load. */
  currentDayNotesLoaded?: boolean;
}

export function useLunarNotes({
  selectedDate,
  enabled,
  currentDayNotes,
  currentDateStr,
  currentDayNotesLoaded = true,
}: UseLunarNotesOptions) {
  const { user } = useAuth();
  const [notesByDateRaw, setNotesByDateRaw] = useState<Record<string, NoteBlock[]>>({});
  const [loading, setLoading] = useState(false);

  const year = selectedDate.getFullYear();
  const month = selectedDate.getMonth();

  useEffect(() => {
    if (!enabled) {
      setNotesByDateRaw({});
      return;
    }

    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const monthStr = String(month + 1).padStart(2, "0");
    const startStr = `${year}-${monthStr}-01`;
    const endStr = `${year}-${monthStr}-${String(daysInMonth).padStart(2, "0")}`;

    let active = true;

    (async () => {
      setLoading(true);
      try {
        if (user?.id && remoteAdapter.isAvailable()) {
          const result = await fetchLunarNotesByRange(user.id, startStr, endStr);
          if (active) setNotesByDateRaw(result);
        } else {
          const result: Record<string, NoteBlock[]> = {};
          for (let day = 1; day <= daysInMonth; day++) {
            const dateStr = `${year}-${monthStr}-${String(day).padStart(2, "0")}`;
            const filtered = localAdapter
              .load(dateStr)
              .filter((note) => !note.routineId && note.text.trim().length > 0);

            if (filtered.length > 0) result[dateStr] = filtered;
          }
          if (active) setNotesByDateRaw(result);
        }
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [enabled, user?.id, year, month]);

  const notesByDate = useMemo<Record<string, NoteBlock[]>>(
    () =>
      overlayLiveDayNotes({
        notesByDate: notesByDateRaw,
        currentDateStr,
        liveNotes: selectLiveDayNotes(currentDayNotes),
        liveNotesLoaded: currentDayNotesLoaded,
      }),
    [notesByDateRaw, currentDayNotes, currentDateStr, currentDayNotesLoaded],
  );

  const updateNoteCompletion = useCallback(
    async (noteId: string, dateStr: string, completed: boolean) => {
      const completedAt = resolveCompletedAt(
        completed,
        (notesByDateRaw[dateStr] ?? []).find((note) => note.id === noteId)
          ?.completedAt,
      );
      const patch: Partial<NoteBlock> = { completed, completedAt };

      setNotesByDateRaw((prev) => ({
        ...prev,
        [dateStr]: (prev[dateStr] || []).map((n) =>
          n.id === noteId ? { ...n, ...patch } : n,
        ),
      }));

      if (user?.id && remoteAdapter.isAvailable()) {
        await remoteAdapter.updateFields(noteId, user.id, {
          completed,
          completed_at: completedAt ?? null,
        });
      } else {
        const parsed = localAdapter.load(dateStr);
        if (parsed.length === 0) return;
        const updated = parsed.map((n) =>
          n.id === noteId ? { ...n, ...patch } : n,
        );
        localAdapter.save(dateStr, updated);
      }
    },
    [user?.id, notesByDateRaw],
  );

  return { notesByDate, loading, updateNoteCompletion };
}
