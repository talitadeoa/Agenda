import { NEUTRAL_WIND_KMH } from "@api/weather";

const MIN_SWAY = 0.25;
const MAX_SWAY = 1.8;
const MIN_PACE = 0.66;
const MAX_PACE = 1.36;

export interface PanelWindVisual {
  /** Multiplicador da amplitude (balanço, ondas, deriva das nuvens). */
  sway: number;
  /** Multiplicador do tempo de cada ciclo; menor = movimento mais rápido. */
  time: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

function round(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Converte a velocidade do vento (km/h) na intensidade das animações da arte.
 * Em 18 km/h fica no ritmo base; calmaria deixa o movimento mais curto e
 * lento, rajada deixa mais amplo e rápido.
 */
export function resolvePanelWindVisual(windKmh: number): PanelWindVisual {
  if (!Number.isFinite(windKmh)) return { sway: 1, time: 1 };
  const sway = clamp(windKmh / NEUTRAL_WIND_KMH, MIN_SWAY, MAX_SWAY);
  const pace = clamp(0.55 + sway * 0.45, MIN_PACE, MAX_PACE);
  return { sway: round(sway), time: round(1 / pace) };
}
