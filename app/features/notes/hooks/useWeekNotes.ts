import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import type { NoteBlock } from "@shared/types";
import { fetchLunarNotesByRange, localAdapter, remoteAdapter } from "@api/notes";
import { generateId } from "@shared/utils/dateUtils";
import { sanitizeNoteBlock } from "@shared/utils/validation";
import { resolveCompletedAt } from "@shared/utils/completionTimestamp";
import { useDebouncedUpdate } from "@shared/hooks";
import { useAuth } from "@core/auth";
import { resolveChildInsertIndex } from "@features/notes/domain/subtasks";
import {
  overlayLiveDayNotes,
  selectLiveDayNotes,
} from "@features/notes/domain/liveDayNotes";

interface UseWeekNotesOptions {
  dates: string[];
  enabled: boolean;
  currentDayNotes: NoteBlock[];
  currentDateStr: string;
  /**
   * `false` enquanto o NotesProvider ainda carrega o dia: nesse intervalo
   * `currentDayNotes` está vazio e sobrescreveria a coluna do dia com "Sem notas".
   */
  currentDayNotesLoaded?: boolean;
  focusedNoteId?: string | null;
  includeRoutines?: boolean;
}

export function useWeekNotes({
  dates,
  enabled,
  currentDayNotes,
  currentDateStr,
  currentDayNotesLoaded = true,
  focusedNoteId = null,
  includeRoutines = false,
}: UseWeekNotesOptions) {
  const { user } = useAuth();
  const [notesByDateRaw, setNotesByDateRaw] = useState<Record<string, NoteBlock[]>>({});
  const [loading, setLoading] = useState(false);
  const loadedDatesRef = useRef<Set<string>>(new Set());

  const notesByDateRawRef = useRef(notesByDateRaw);
  useEffect(() => {
    notesByDateRawRef.current = notesByDateRaw;
  }, [notesByDateRaw]);

  // Reset the cache when the user changes (login/logout) or routine visibility changes.
  useEffect(() => {
    loadedDatesRef.current = new Set();
    setNotesByDateRaw({});
  }, [user?.id, includeRoutines]);

  const datesKey = dates.join(",");

  useEffect(() => {
    if (!enabled) return;

    const pending = dates.filter((date) => !loadedDatesRef.current.has(date));
    if (pending.length === 0) return;

    const startStr = pending[0];
    const endStr = pending[pending.length - 1];

    let active = true;

    (async () => {
      setLoading(true);
      try {
        let result: Record<string, NoteBlock[]> = {};

        if (user?.id && remoteAdapter.isAvailable()) {
          result = await fetchLunarNotesByRange(
            user.id,
            startStr,
            endStr,
            includeRoutines,
          );
        } else {
          for (const dateStr of pending) {
            const filtered = localAdapter
              .load(dateStr)
              .filter(
                (note) =>
                  (includeRoutines || !note.routineId) &&
                  note.text.trim().length > 0,
              );
            if (filtered.length > 0) result[dateStr] = filtered;
          }
        }

        if (active) {
          setNotesByDateRaw((prev) => ({ ...prev, ...result }));
        }
        for (const date of pending) loadedDatesRef.current.add(date);
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, user?.id, datesKey, includeRoutines]);

  const persistText = useCallback(
    async (key: string, text: string) => {
      const separator = key.indexOf("|");
      const dateStr = key.slice(0, separator);
      const id = key.slice(separator + 1);
      if (!dateStr || !id) return;

      if (user?.id && remoteAdapter.isAvailable()) {
        await remoteAdapter.updateFields(id, user.id, { text });
      } else {
        const parsed = localAdapter.load(dateStr);
        if (parsed.length === 0) return;
        localAdapter.save(
          dateStr,
          parsed.map((note) => (note.id === id ? { ...note, text } : note)),
        );
      }
    },
    [user?.id],
  );

  const { schedule: scheduleTextUpdate, flush: flushTextUpdate } =
    useDebouncedUpdate<string>(350, persistText);

  const addNoteOnDate = useCallback(
    async (
      dateStr: string,
      afterId?: string,
      isCheckbox = false,
      initial?: {
        text?: string;
        completed?: boolean;
        completedAt?: string;
        parentId?: string;
        startTime?: string;
        endTime?: string;
      },
    ): Promise<string | null> => {
      const current = notesByDateRawRef.current[dateStr] ?? [];
      const afterNote = afterId
        ? current.find((note) => note.id === afterId)
        : undefined;
      const parentId = initial?.parentId ?? afterNote?.parentId;
      const newNote = sanitizeNoteBlock({
        id: generateId(),
        text: initial?.text ?? "",
        isCheckbox,
        completed: initial?.completed ?? false,
        completedAt: initial?.completedAt ?? (initial?.completed
          ? new Date().toISOString()
          : undefined),
        parentId,
        startTime: initial?.startTime,
        endTime: initial?.endTime,
      });

      let insertIndex = current.length;
      const childInsertIndex = parentId
        ? resolveChildInsertIndex(current, parentId)
        : null;
      if (childInsertIndex !== null) {
        insertIndex = childInsertIndex;
      } else if (afterId) {
        const foundIndex = current.findIndex((note) => note.id === afterId);
        if (foundIndex >= 0) insertIndex = foundIndex + 1;
      }
      const next = [
        ...current.slice(0, insertIndex),
        newNote,
        ...current.slice(insertIndex),
      ];

      setNotesByDateRaw((prev) => ({ ...prev, [dateStr]: next }));

      if (user?.id && remoteAdapter.isAvailable()) {
        await remoteAdapter.insertOne(newNote, insertIndex, user.id, dateStr);
      } else {
        const stored = localAdapter.load(dateStr).filter((note) => note.id !== newNote.id);
        localAdapter.save(dateStr, [...stored, newNote]);
      }
      return newNote.id;
    },
    [user?.id],
  );

  const updateNoteOnDate = useCallback(
    async (dateStr: string, id: string, updates: Partial<NoteBlock>) => {
      const clean: Partial<NoteBlock> = {};
      if (updates.text !== undefined) {
        clean.text = sanitizeNoteBlock({ id, text: updates.text }).text;
      }
      if (updates.isCheckbox !== undefined) clean.isCheckbox = !!updates.isCheckbox;
      if (updates.completed !== undefined) {
        clean.completed = !!updates.completed;
        clean.completedAt = resolveCompletedAt(
          clean.completed,
          (notesByDateRawRef.current[dateStr] ?? []).find(
            (note) => note.id === id,
          )?.completedAt,
        );
      }

      const hasScheduleUpdate =
        updates.startTime !== undefined || updates.endTime !== undefined;
      if (hasScheduleUpdate) {
        const scheduled = sanitizeNoteBlock({
          id,
          startTime: updates.startTime,
          endTime: updates.endTime,
        });
        clean.startTime = scheduled.startTime;
        clean.endTime = scheduled.endTime;
      }

      if (Object.keys(clean).length === 0) return;

      setNotesByDateRaw((prev) => ({
        ...prev,
        [dateStr]: (prev[dateStr] || []).map((note) =>
          note.id === id ? { ...note, ...clean } : note,
        ),
      }));

      const { text, ...rest } = clean;
      const { startTime, endTime, ...restWithoutSchedule } = rest;
      const key = `${dateStr}|${id}`;
      const remote = Boolean(user?.id && remoteAdapter.isAvailable());

      if (Object.keys(restWithoutSchedule).length > 0) {
        await flushTextUpdate(key);
        if (remote && user?.id) {
          const dbUpdates: {
            is_checkbox?: boolean;
            completed?: boolean;
            completed_at?: string | null;
          } = {};
          if (restWithoutSchedule.isCheckbox !== undefined) {
            dbUpdates.is_checkbox = restWithoutSchedule.isCheckbox;
          }
          if (restWithoutSchedule.completed !== undefined) {
            dbUpdates.completed = restWithoutSchedule.completed;
            dbUpdates.completed_at =
              restWithoutSchedule.completedAt ?? null;
          }
          await remoteAdapter.updateFields(id, user.id, dbUpdates);
        } else {
          const parsed = localAdapter.load(dateStr);
          if (parsed.length > 0) {
            localAdapter.save(
              dateStr,
              parsed.map((note) =>
                note.id === id ? { ...note, ...restWithoutSchedule } : note,
              ),
            );
          }
        }
      }

      if (hasScheduleUpdate) {
        await flushTextUpdate(key);
        if (remote && user?.id) {
          await remoteAdapter.updateFields(id, user.id, {
            start_time: startTime ?? null,
            end_time: endTime ?? null,
          });
        } else {
          const parsed = localAdapter.load(dateStr);
          if (parsed.length > 0) {
            localAdapter.save(
              dateStr,
              parsed.map((note) =>
                note.id === id ? { ...note, startTime, endTime } : note,
              ),
            );
          }
        }
      }

      if (text !== undefined) {
        scheduleTextUpdate(key, text);
      }
    },
    [user?.id, flushTextUpdate, scheduleTextUpdate],
  );

  /**
   * Move/redimensiona um bloco na agenda: troca dia e/ou horários de uma nota
   * que pode estar fora do dia aberto. Atualiza cache local e persiste.
   */
  const updateNoteScheduleOnDate = useCallback(
    async (
      fromDate: string,
      noteId: string,
      target: { date: string; startTime: string; endTime: string },
      fallbackNote?: NoteBlock,
    ) => {
      const sanitized = sanitizeNoteBlock({
        id: noteId,
        startTime: target.startTime,
        endTime: target.endTime,
      });

      setNotesByDateRaw((prev) => {
        const source = prev[fromDate] ?? [];
        const moving =
          source.find((note) => note.id === noteId) ?? fallbackNote;
        if (!moving) return prev;

        const next = { ...prev };
        if (fromDate !== target.date) {
          next[fromDate] = source.filter((note) => note.id !== noteId);
        }
        const destination = (next[target.date] ?? []).filter(
          (note) => note.id !== noteId,
        );
        next[target.date] = [
          ...destination,
          {
            ...moving,
            startTime: sanitized.startTime,
            endTime: sanitized.endTime,
          },
        ];
        return next;
      });

      if (user?.id && remoteAdapter.isAvailable()) {
        await remoteAdapter.updateSchedule(noteId, user.id, target.date, {
          startTime: sanitized.startTime ?? null,
          endTime: sanitized.endTime ?? null,
        });
        return;
      }

      const source = localAdapter.load(fromDate);
      const moving = source.find((note) => note.id === noteId) ?? fallbackNote;
      if (!moving) return;
      const updated: typeof moving = {
        ...moving,
        startTime: sanitized.startTime,
        endTime: sanitized.endTime,
      };

      if (fromDate === target.date) {
        localAdapter.save(
          fromDate,
          source.map((note) => (note.id === noteId ? updated : note)),
        );
        setNotesByDateRaw((prev) => ({
          ...prev,
          [fromDate]: (prev[fromDate] ?? []).map((note) =>
            note.id === noteId ? updated : note,
          ),
        }));
        return;
      }

      if (fromDate !== target.date) {
        localAdapter.save(
          fromDate,
          source.filter((note) => note.id !== noteId),
        );
      }
      const destination = localAdapter.load(target.date);
      localAdapter.save(target.date, [
        ...destination.filter((note) => note.id !== noteId),
        updated,
      ]);
      setNotesByDateRaw((prev) => ({
        ...prev,
        ...(fromDate !== target.date
          ? {
              [fromDate]: (prev[fromDate] ?? []).filter(
                (note) => note.id !== noteId,
              ),
            }
          : {}),
        [target.date]: [
          ...(prev[target.date] ?? []).filter((note) => note.id !== noteId),
          updated,
        ],
      }));
    },
    [user?.id],
  );

  const removeNoteOnDate = useCallback(
    async (dateStr: string, id: string) => {
      setNotesByDateRaw((prev) => ({
        ...prev,
        [dateStr]: (prev[dateStr] || []).filter((note) => note.id !== id),
      }));

      if (user?.id && remoteAdapter.isAvailable()) {
        await remoteAdapter.deleteOne(id, user.id);
      } else {
        const parsed = localAdapter.load(dateStr);
        localAdapter.save(dateStr, parsed.filter((note) => note.id !== id));
      }
    },
    [user?.id],
  );

  const notesByDate = useMemo<Record<string, NoteBlock[]>>(
    () =>
      overlayLiveDayNotes({
        notesByDate: notesByDateRaw,
        currentDateStr,
        liveNotes: selectLiveDayNotes(currentDayNotes, {
          includeRoutines,
          focusedNoteId,
        }),
        liveNotesLoaded: currentDayNotesLoaded,
      }),
    [
      notesByDateRaw,
      currentDayNotes,
      currentDateStr,
      currentDayNotesLoaded,
      focusedNoteId,
      includeRoutines,
    ],
  );

  return {
    notesByDate,
    loading,
    addNoteOnDate,
    updateNoteOnDate,
    updateNoteScheduleOnDate,
    removeNoteOnDate,
  };
}
