import type { MoonStage } from "@shared/types";
import { zodiacSymbols, zodiacNames } from "@shared/constants/lunar";

export function zodiacFromLongitude(lambda: number | null): { symbol: string; name: string } | null {
  if (lambda == null) return null;
  const idx = Math.floor(lambda / 30) % 12;
  return { symbol: zodiacSymbols[idx], name: zodiacNames[idx] };
}

/**
 * Fatia do ciclo lunar ocupada por Lua Nova e por Lua Cheia (de 0 a 0.5).
 *
 * Com 0.25 as quatro fases principais ficam praticamente equivalentes — cerca
 * de uma semana cada (Nova ~7,2 d, Cheia ~7,3 d, Crescente ~7,9 d, Minguante
 * ~7,1 d por ciclo). Antes, com o ciclo dividido em oitavos iguais, Nova e
 * Cheia duravam ~3,6 dias contra ~11 dias de Crescente/Minguante.
 *
 * O espaço restante de cada metade é dividido entre 3 estágios
 * intermediários (crescente, quarto, gibosa), com ~2,5 dias cada. Reduzir
 * MAIN_PHASE_SHARE alonga esses estágios; aumentar encurta.
 */
const MAIN_PHASE_SHARE = 0.25;
const MAIN_PHASE_HALF = MAIN_PHASE_SHARE / 2;
/** Fatia de cada estágio intermediário (crescente, gibosa, quarto). */
const INTERMEDIATE_SHARE = (0.5 - MAIN_PHASE_SHARE) / 3;

const WAXING_STAGES: MoonStage[] = [
  "waxing-crescent",
  "first-quarter",
  "waxing-gibbous",
];

const WANING_STAGES: MoonStage[] = [
  "waning-gibbous",
  "last-quarter",
  "waning-crescent",
];

function intermediateStage(stages: MoonStage[], offset: number): MoonStage {
  const index = Math.floor(offset / INTERMEDIATE_SHARE);
  return stages[Math.min(Math.max(index, 0), stages.length - 1)];
}

export function stageFromFraction(fraction: number | null): MoonStage {
  if (fraction == null) return "new";
  const wrapped = ((fraction % 1) + 1) % 1;

  if (wrapped < MAIN_PHASE_HALF || wrapped >= 1 - MAIN_PHASE_HALF) return "new";
  if (wrapped < 0.5 - MAIN_PHASE_HALF) {
    return intermediateStage(WAXING_STAGES, wrapped - MAIN_PHASE_HALF);
  }
  if (wrapped < 0.5 + MAIN_PHASE_HALF) return "full";
  return intermediateStage(WANING_STAGES, wrapped - 0.5 - MAIN_PHASE_HALF);
}

function hash32(value: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/**
 * Stable UUID (v4-shaped) derived from a lunation date, so the manifestation
 * note for a given moon keeps the same identity across sessions and devices.
 */
export function lunationNoteId(date: string): string {
  const seed = `lunation:${date}`;
  const hex = (
    hash32(seed).toString(16).padStart(8, "0") +
    hash32(`${seed}#1`).toString(16).padStart(8, "0") +
    hash32(`${seed}#2`).toString(16).padStart(8, "0") +
    hash32(`${seed}#3`).toString(16).padStart(8, "0")
  ).slice(0, 32).split("");

  hex[12] = "4";
  hex[16] = "8";

  const value = hex.join("");
  return `${value.slice(0, 8)}-${value.slice(8, 12)}-${value.slice(12, 16)}-${value.slice(16, 20)}-${value.slice(20, 32)}`;
}

/**
 * Notes written in the Lunations screen are regular notes stored on the moon's
 * date, identified by their date-derived id.
 */
export function isLunationNote(noteId: string, date: string): boolean {
  return noteId === lunationNoteId(date);
}

/**
 * Merges freshly loaded lunation texts with edits that have not been persisted
 * yet, so an async reload cannot wipe what the user just typed.
 */
export function mergeLunationTexts(
  loaded: Record<string, string>,
  current: Record<string, string>,
  dirtyDates: ReadonlySet<string>,
): Record<string, string> {
  const merged = { ...loaded };
  for (const date of dirtyDates) {
    if (date in current) merged[date] = current[date];
  }
  return merged;
}
