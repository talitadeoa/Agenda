import type { NoteBlock } from "@shared/types";

interface LiveDayNotesOptions {
  includeRoutines?: boolean;
  /** Nota recém-criada ainda vazia precisa continuar visível para receber foco. */
  focusedNoteId?: string | null;
  /**
   * Rascunhos criados pelo painel: continuam visíveis mesmo depois que o foco
   * sai do editor, até ganharem texto ou serem removidos.
   */
  draftNoteIds?: ReadonlySet<string>;
}

/**
 * Notas "ao vivo" do dia selecionado (estado editável do NotesProvider),
 * já filtradas pelo que deve aparecer no calendário.
 */
export function selectLiveDayNotes(
  notes: NoteBlock[],
  {
    includeRoutines = false,
    focusedNoteId = null,
    draftNoteIds,
  }: LiveDayNotesOptions = {},
): NoteBlock[] {
  return notes.filter(
    (note) =>
      (includeRoutines || !note.routineId) &&
      (note.text.trim().length > 0 ||
        note.id === focusedNoteId ||
        draftNoteIds?.has(note.id) === true),
  );
}

interface OverlayLiveDayNotesParams {
  notesByDate: Record<string, NoteBlock[]>;
  currentDateStr: string;
  liveNotes: NoteBlock[];
  liveNotesLoaded: boolean;
}

/**
 * Sobrepõe as notas ao vivo sobre o mapa `date -> notes`, mas só quando o dia
 * atual já terminou de carregar. Durante o load o mapa anterior é mantido para
 * a coluna do dia não piscar para "Sem notas".
 */
export function overlayLiveDayNotes({
  notesByDate,
  currentDateStr,
  liveNotes,
  liveNotesLoaded,
}: OverlayLiveDayNotesParams): Record<string, NoteBlock[]> {
  if (!liveNotesLoaded) return notesByDate;
  if (liveNotes.length === 0 && !notesByDate[currentDateStr]) return notesByDate;
  return { ...notesByDate, [currentDateStr]: liveNotes };
}
