import { useState, useEffect, useCallback, useRef } from "react";
import type { NoteBlock } from "@shared/types";
import {
  fetchNoteIndicatorTextsByRange,
  getLocalVisibleNotesByDate,
} from "@api/notes";
import { formatDateForURL } from "@shared/utils/dateUtils";
import { textHasTag } from "@shared/utils/tags";
import { sortPreviewNotesImportantFirst } from "@features/notes/domain/noteSorting";
import { useAuth } from "@core/auth";

interface UseNoteIndicatorsOptions {
  selectedDate: Date;
  selectedDateStr: string;
  notes: NoteBlock[];
  searchQuery: string;
  activeTag?: string | null;
  includeRoutines?: boolean;
  /**
   * `false` enquanto as notas do dia selecionado ainda carregam: nesse intervalo
   * `notes` está vazio e não representa o dia, então caímos na fonte por data.
   */
  notesLoaded?: boolean;
}

export function useNoteIndicators({
  selectedDate,
  selectedDateStr,
  notes,
  searchQuery,
  activeTag = null,
  includeRoutines = false,
  notesLoaded = true,
}: UseNoteIndicatorsOptions) {
  const { user } = useAuth();
  const [noteTextsByDate, setNoteTextsByDate] = useState<
    Record<string, string[]>
  >({});

  const normalizedSearchQuery = searchQuery.trim().toLowerCase();

  const fetchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!user?.id) {
      setNoteTextsByDate({});
      return;
    }

    let active = true;

    if (fetchTimerRef.current) clearTimeout(fetchTimerRef.current);

    fetchTimerRef.current = setTimeout(() => {
      if (!active) return;

      const start = new Date(selectedDate);
      start.setDate(start.getDate() - 4 * 7);
      const end = new Date(start);
      end.setDate(start.getDate() + 14 * 7 - 1);

      const startStr = formatDateForURL(start);
      const endStr = formatDateForURL(end);

      (async () => {
        const next = await fetchNoteIndicatorTextsByRange(user.id, startStr, endStr);
        if (!active) return;
        setNoteTextsByDate(next);
      })();
    }, 300);

    return () => {
      active = false;
      if (fetchTimerRef.current) {
        clearTimeout(fetchTimerRef.current);
        fetchTimerRef.current = null;
      }
    };
  }, [user?.id, selectedDateStr]);

  const dateHasNotes = useCallback(
    (checkDate: Date): boolean => {
      const dateStr = formatDateForURL(checkDate);
      const hasMatch = (text: string) => {
        const normalized = text.trim().toLowerCase();
        if (!normalized) return false;
        if (activeTag && !textHasTag(text, activeTag)) return false;
        return normalizedSearchQuery
          ? normalized.includes(normalizedSearchQuery)
          : true;
      };

      if (dateStr === selectedDateStr && notesLoaded) {
        return notes.some((n) => !n.routineId && hasMatch(n.text));
      }

      if (user?.id) {
        const dateTexts = noteTextsByDate[dateStr] ?? [];
        return dateTexts.some((text) => hasMatch(text));
      }

      return getLocalVisibleNotesByDate(dateStr).some((note) => hasMatch(note.text));
    },
    [
      normalizedSearchQuery,
      activeTag,
      selectedDateStr,
      notes,
      notesLoaded,
      user?.id,
      noteTextsByDate,
    ],
  );

  const getCalendarDayPreview = useCallback(
    (checkDate: Date) => {
      const dateStr = formatDateForURL(checkDate);

      const sourceNotes =
        dateStr === selectedDateStr && notesLoaded
          ? notes
          : getLocalVisibleNotesByDate(dateStr, includeRoutines);

      const visibleNotes = sourceNotes
        .filter((note) => {
          const text = note.text.trim();
          if (text.length === 0) return false;
          if (note.parentId) return false;
          if (!includeRoutines && note.routineId) return false;
          if (activeTag && !textHasTag(text, activeTag)) return false;
          return normalizedSearchQuery
            ? text.toLowerCase().includes(normalizedSearchQuery)
            : true;
        });

      return sortPreviewNotesImportantFirst(visibleNotes)
        .slice(0, 3)
        .map((note) => ({
          id: note.id,
          text: note.text.trim(),
          isCheckbox: note.isCheckbox,
          completed: note.completed,
          routineId: note.routineId,
        }));
    },
    [
      notes,
      notesLoaded,
      selectedDateStr,
      normalizedSearchQuery,
      activeTag,
      includeRoutines,
    ],
  );

  return {
    dateHasNotes,
    getCalendarDayPreview,
  };
}
