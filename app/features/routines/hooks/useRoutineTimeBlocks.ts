import { useMemo } from "react";
import type { NoteBlock } from "@shared/types";
import { textHasTag } from "@shared/utils/tags";
import { useRoutines } from "./useRoutines";
import {
  applyRoutineScheduleToOccurrences,
  buildRoutineTimeBlockPreviews,
  mergeRoutineTimeBlockPreviews,
} from "../domain/routineTimeBlocks";

interface UseRoutineTimeBlocksOptions {
  /** Filtro de tag ativo no calendário (mesmo usado nas notas do dia). */
  activeTag?: string | null;
}

/**
 * Blocos de rotina para o Time blocking: as ocorrências já materializadas
 * recebem o horário atual da rotina e os dias ainda sem nota ganham a prévia
 * da ocorrência (as notas de rotina só nascem no dia corrente).
 */
export function useRoutineTimeBlocks(
  dates: string[],
  notesByDate: Record<string, NoteBlock[]>,
  { activeTag = null }: UseRoutineTimeBlocksOptions = {}): Record<string, NoteBlock[]> {
  const { routines, shouldShowRoutine } = useRoutines();
  const datesKey = dates.join(",");

  const visibleRoutines = useMemo(
    () =>
      routines.filter(
        (routine) => !activeTag || textHasTag(routine.text, activeTag),
      ),
    [routines, activeTag],
  );

  const previews = useMemo(
    () =>
      buildRoutineTimeBlockPreviews({
        routines: visibleRoutines,
        dates,
        isVisible: shouldShowRoutine,
      }),
    // datesKey: o array de datas é recriado a cada render em vários fluxos.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [visibleRoutines, shouldShowRoutine, datesKey],
  );

  return useMemo(
    () =>
      mergeRoutineTimeBlockPreviews(
        applyRoutineScheduleToOccurrences(notesByDate, visibleRoutines),
        previews,
      ),
    [notesByDate, previews, visibleRoutines],
  );
}
