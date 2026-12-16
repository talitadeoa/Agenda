import { useMemo } from "react";
import type { NoteBlock } from "@shared/types";
import { useRoutines } from "./useRoutines";
import {
  applyRoutineScheduleToOccurrences,
  buildRoutineTimeBlockPreviews,
  mergeRoutineTimeBlockPreviews,
} from "../domain/routineTimeBlocks";

/**
 * Blocos de rotina para o Time blocking: as ocorrências já materializadas
 * recebem o horário atual da rotina e os dias ainda sem nota ganham a prévia
 * da ocorrência (as notas de rotina só nascem no dia corrente).
 */
export function useRoutineTimeBlocks(
  dates: string[],
  notesByDate: Record<string, NoteBlock[]>,
): Record<string, NoteBlock[]> {
  const { routines, shouldShowRoutine } = useRoutines();
  const datesKey = dates.join(",");

  const previews = useMemo(
    () =>
      buildRoutineTimeBlockPreviews({
        routines,
        dates,
        isVisible: shouldShowRoutine,
      }),
    // datesKey: o array de datas é recriado a cada render em vários fluxos.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [routines, shouldShowRoutine, datesKey],
  );

  return useMemo(
    () =>
      mergeRoutineTimeBlockPreviews(
        applyRoutineScheduleToOccurrences(notesByDate, routines),
        previews,
      ),
    [notesByDate, previews, routines],
  );
}
