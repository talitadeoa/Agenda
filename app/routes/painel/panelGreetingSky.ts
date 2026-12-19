/**
 * Geometria pura do céu da saudação: sol de dia, lua à noite e os dois
 * deslizando pelo mesmo arco, com uma breve transição no amanhecer/anoitecer.
 */

export interface PanelSkyPoint {
  x: number;
  y: number;
}

export interface PanelSkyBody {
  progress: number;
  opacity: number;
  point: PanelSkyPoint;
}

export interface PanelSkyState {
  sun: PanelSkyBody;
  moon: PanelSkyBody;
}

// Largura de referência do viewBox; a arte ajusta a largura real do contêiner
// para o arco cruzar todo o horizonte sem cortar o topo.
export const PANEL_SKY_WIDTH = 420;
const ARC_START_Y = 130;
const ARC_CONTROL_Y = -70;
const ARC_END_Y = 130;
// Recuo lateral para o disco do sol/lua nascer e pousar inteiro nas bordas.
const ARC_EDGE_INSET = 28;

function resolveArcInset(width: number): number {
  return Math.min(ARC_EDGE_INSET, width / 4);
}

export function resolvePanelSkyArcPath(width = PANEL_SKY_WIDTH): string {
  const safeWidth = Number.isFinite(width) && width > 0 ? width : PANEL_SKY_WIDTH;
  const inset = resolveArcInset(safeWidth);
  return `M ${inset} ${ARC_START_Y} Q ${safeWidth / 2} ${ARC_CONTROL_Y} ${safeWidth - inset} ${ARC_END_Y}`;
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

function smoothstep(value: number): number {
  const t = clamp01(value);
  return t * t * (3 - 2 * t);
}

export function normalizePanelClock(hours: number): number {
  return Number.isFinite(hours) ? ((hours % 24) + 24) % 24 : 0;
}

/** Ponto (em unidades do viewBox) sobre o arco parabólico do céu. */
export function pointOnPanelSkyArc(
  progress: number,
  width = PANEL_SKY_WIDTH,
): PanelSkyPoint {
  const t = clamp01(progress);
  const safeWidth =
    Number.isFinite(width) && width > 0 ? width : PANEL_SKY_WIDTH;
  const inset = resolveArcInset(safeWidth);
  const startX = inset;
  const endX = safeWidth - inset;
  return {
    x: startX + (endX - startX) * t,
    y:
      (1 - t) * (1 - t) * ARC_START_Y +
      2 * (1 - t) * t * ARC_CONTROL_Y +
      t * t * ARC_END_Y,
  };
}

/**
 * Estado do céu em uma hora fracionária (0–24, normalizada).
 * O sol percorre o arco das 6h às 18h; a lua, das 18h às 6h. Nos 30 minutos
 * de transição nos extremos os dois aparecem em lados opostos do horizonte.
 */
export function resolvePanelSkyState(
  hours: number,
  width = PANEL_SKY_WIDTH,
): PanelSkyState {
  const hour = normalizePanelClock(hours);

  let sunProgress = (hour - 6) / 12;
  let sunOpacity = 0;
  if (hour >= 5.5 && hour < 6) {
    sunProgress = 0;
    sunOpacity = smoothstep((hour - 5.5) / 0.5);
  } else if (hour >= 6 && hour <= 18) {
    sunOpacity = 1;
  } else if (hour > 18 && hour <= 18.5) {
    sunProgress = 1;
    sunOpacity = 1 - smoothstep((hour - 18) / 0.5);
  }

  let moonProgress = 0;
  let moonOpacity = 0;
  if (hour >= 17.5 && hour < 18) {
    moonProgress = 0;
    moonOpacity = smoothstep((hour - 17.5) / 0.5);
  } else if (hour >= 18) {
    moonProgress = (hour - 18) / 12;
    moonOpacity = 1;
  } else if (hour < 6) {
    moonProgress = (hour + 6) / 12;
    moonOpacity = 1;
  } else if (hour >= 6 && hour <= 6.5) {
    moonProgress = 1;
    moonOpacity = 1 - smoothstep((hour - 6) / 0.5);
  }

  const sunProgressClamped = clamp01(sunProgress);
  const moonProgressClamped = clamp01(moonProgress);

  return {
    sun: {
      progress: sunProgressClamped,
      opacity: sunOpacity,
      point: pointOnPanelSkyArc(sunProgressClamped, width),
    },
    moon: {
      progress: moonProgressClamped,
      opacity: moonOpacity,
      point: pointOnPanelSkyArc(moonProgressClamped, width),
    },
  };
}

/**
 * Caminho SVG da parte iluminada da lua, centrado em (0, 0).
 * `illumination` vai de 0 (nova) a 1 (cheia); `waxing` indica a metade
 * crescente (lado direito iluminado) ou minguante (lado esquerdo).
 */
export function resolvePanelMoonPath(
  radius: number,
  illumination: number,
  waxing: boolean,
): string {
  const r = Number.isFinite(radius) && radius > 0 ? radius : 1;
  const fraction = clamp01(illumination);
  const terminator = 1 - 2 * fraction;
  const rx = Math.max(Math.abs(terminator) * r, 0.01);
  const outerSweep = waxing ? 1 : 0;
  const innerSweep = waxing
    ? terminator >= 0
      ? 0
      : 1
    : terminator >= 0
      ? 1
      : 0;

  return [
    `M 0 ${-r}`,
    `A ${r} ${r} 0 0 ${outerSweep} 0 ${r}`,
    `A ${rx.toFixed(2)} ${r} 0 0 ${innerSweep} 0 ${-r}`,
    "Z",
  ].join(" ");
}
