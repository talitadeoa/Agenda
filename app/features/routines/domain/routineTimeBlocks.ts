import type { NoteBlock, Routine } from "@shared/types";
import { routineScheduleOnDate } from "./routineSchedule";
import { buildRoutinePreviewId, routineIdFromPreviewId } from "@shared/utils/timeBlocking";

export interface RoutineTimeBlocksParams {
  routines: Routine[];
  /** Datas visíveis (YYYY-MM-DD). */
  dates: string[];
  /** Recorrência da rotina para a data (mesma regra das tarefas do dia). */
  isVisible: (routine: Routine, date: Date) => boolean;
}

/**
 * Blocos de rotina para todas as datas da semana do Time blocking.
 *
 * As notas de rotina só são materializadas no dia corrente (ver
 * `routineOccurrencePolicy`), então o resto da semana ficaria sem os blocos
 * recorrentes — inclusive dias passados que nunca foram abertos. Aqui montamos
 * "prévias" com id sintético (`routine-preview:<routineId>`): elas mostram a
 * rotina no horário definido no menu e permitem agendar a rotina pela própria
 * grade. A prévia é descartada onde a ocorrência real do dia já existe
 * (ver `mergeRoutineTimeBlockPreviews`).
 */
export function buildRoutineTimeBlockPreviews({
  routines,
  dates,
  isVisible,
}: RoutineTimeBlocksParams): Record<string, NoteBlock[]> {
  const result: Record<string, NoteBlock[]> = {};

  for (const dateStr of dates) {
    const date = new Date(`${dateStr}T12:00:00`);
    const notes: NoteBlock[] = [];

    for (const routine of routines) {
      if (!isVisible(routine, date)) continue;
      const schedule = routineScheduleOnDate(routine, dateStr);
      notes.push({
        id: buildRoutinePreviewId(routine.id),
        text: routine.text,
        isCheckbox: true,
        completed: false,
        routineId: routine.id,
        ...(schedule
          ? { startTime: schedule.startTime, endTime: schedule.endTime }
          : {}),
      });
    }

    if (notes.length > 0) result[dateStr] = notes;
  }

  return result;
}

/**
 * Aplica o horário do template da rotina nas ocorrências já materializadas.
 *
 * A reconciliação de horário só roda no dia corrente
 * (`syncRoutineTemplateNotes`), então notas de dias passados — e ocorrências
 * criadas antes do horário existir — ficariam fora da grade mesmo com a rotina
 * agendada. O template é a fonte da verdade do bloco de rotina, então a leitura
 * da semana reflete o horário atual sem reescrever as notas.
 *
 * Rotina sem horário não mexe no horário do dia (mesma regra da reconciliação).
 */
export function applyRoutineScheduleToOccurrences(
  notesByDate: Record<string, NoteBlock[]>,
  routines: Routine[],
): Record<string, NoteBlock[]> {
  const routinesById = new Map(routines.map((routine) => [routine.id, routine] as const));
  if (routinesById.size === 0) return notesByDate;

  let changed = false;
  const result: Record<string, NoteBlock[]> = {};

  for (const [dateStr, notes] of Object.entries(notesByDate)) {
    result[dateStr] = (notes ?? []).map((note) => {
      if (!note.routineId || note.parentId) return note;
      const routine = routinesById.get(note.routineId);
      if (!routine) return note;
      const schedule = routineScheduleOnDate(routine, dateStr);
      if (!schedule) return note;
      if (
        note.startTime === schedule.startTime &&
        note.endTime === schedule.endTime
      ) {
        return note;
      }
      changed = true;
      return { ...note, startTime: schedule.startTime, endTime: schedule.endTime };
    });
  }

  return changed ? result : notesByDate;
}

/**
 * Junta prévias de rotina às notas reais do dia, descartando a prévia quando a
 * ocorrência da rotina já existe como nota (evita bloco duplicado).
 */
export function mergeRoutineTimeBlockPreviews(
  notesByDate: Record<string, NoteBlock[]>,
  routineNotesByDate: Record<string, NoteBlock[]>,
): Record<string, NoteBlock[]> {
  const result: Record<string, NoteBlock[]> = { ...notesByDate };

  for (const [dateStr, routineNotes] of Object.entries(routineNotesByDate)) {
    if (!routineNotes || routineNotes.length === 0) continue;

    const current = result[dateStr] ?? [];
    const materialized = new Set(
      current
        .filter(
          (note) =>
            note.routineId && !note.parentId && !routineIdFromPreviewId(note.id),
        )
        .map((note) => note.routineId as string),
    );

    const previews = routineNotes.filter((note) => {
      const routineId = note.routineId ?? routineIdFromPreviewId(note.id);
      return Boolean(routineId) && !materialized.has(routineId as string);
    });
    if (previews.length === 0) continue;

    result[dateStr] = [...current, ...previews];
  }

  return result;
}
