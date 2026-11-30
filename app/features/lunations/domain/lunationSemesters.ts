import { MONTH_LABELS_UPPER } from "@shared/constants";
import { SWIPE_FLICK_VELOCITY } from "@shared/utils/swipeOffset";
import type { LunationEvent } from "@shared/types";

/** O ano de lunação é navegado em dois semestres; 12 luas cabem de uma vez. */
export const SEMESTER_MONTHS = [
  [0, 1, 2, 3, 4, 5],
  [6, 7, 8, 9, 10, 11],
] as const;

export const SEMESTER_COUNT = SEMESTER_MONTHS.length;

/** Deslocamento mínimo (px) para trocar de semestre num arrasto lento. */
const SEMESTER_SWIPE_THRESHOLD_PX = 64;
const EDGE_RESISTANCE = 0.28;

export function clampSemester(index: number) {
  if (!Number.isFinite(index)) return 0;
  return Math.min(SEMESTER_COUNT - 1, Math.max(0, Math.trunc(index)));
}

export function lunationSemester(date: string) {
  const month = Number(date.slice(5, 7)) - 1;
  return month >= 6 ? 1 : 0;
}

export function semesterLabel(index: number) {
  const months = SEMESTER_MONTHS[clampSemester(index)];
  const first = MONTH_LABELS_UPPER[months[0]];
  const last = MONTH_LABELS_UPPER[months[months.length - 1]];
  return `${first} – ${last}`;
}

export function splitBySemester(moons: LunationEvent[]) {
  const buckets: LunationEvent[][] = SEMESTER_MONTHS.map(() => []);
  for (const moon of moons) buckets[lunationSemester(moon.date)].push(moon);
  return buckets;
}

/** Puxar além das bordas move uma fração da distância em vez de travar. */
export function applySemesterResistance(
  dx: number,
  canPrevious: boolean,
  canNext: boolean,
) {
  if (dx > 0 && !canPrevious) return dx * EDGE_RESISTANCE;
  if (dx < 0 && !canNext) return dx * EDGE_RESISTANCE;
  return dx;
}

/** Semestre de destino ao soltar o dedo: distância ou flick, nunca fora do range. */
export function getSemesterSwipeTarget(
  current: number,
  dx: number,
  velocity = 0,
) {
  if (dx <= -SEMESTER_SWIPE_THRESHOLD_PX || velocity <= -SWIPE_FLICK_VELOCITY) {
    return clampSemester(current + 1);
  }
  if (dx >= SEMESTER_SWIPE_THRESHOLD_PX || velocity >= SWIPE_FLICK_VELOCITY) {
    return clampSemester(current - 1);
  }
  return clampSemester(current);
}
