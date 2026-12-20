/**
 * Geometria pura do céu da saudação: sol de dia e lua seguindo sua rota
 * real de nascer/pôr pelo mesmo arco. Sem rota informada, cai no arco
 * noturno padrão (18h–6h) para manter a arte estável.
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

export interface PanelMoonSkyWindow {
  /** Hora local fracionária do nascer (pode ser negativa). */
  rise: number;
  /** Hora local fracionária do pôr (pode passar de 24). */
  set: number;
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

function isFiniteWindow(window: PanelMoonSkyWindow): boolean {
  return (
    Number.isFinite(window.rise) &&
    Number.isFinite(window.set) &&
    window.set > window.rise
  );
}

/**
 * Posição da lua na rota real: escolhe a janela acima do horizonte que
 * contém a hora, aceitando arcos que cruzam a meia-noite (horas somadas ou
 * subtraídas de 24). Devolve também a opacidade, esmaecendo perto do
 * horizonte e durante o dia (lua diurna aparece mais discreta).
 */
function resolveRealMoonBody(
  hour: number,
  sunOpacity: number,
  width: number,
  windows: readonly PanelMoonSkyWindow[],
): PanelSkyBody {
  const validWindows = windows.filter(isFiniteWindow);
  if (validWindows.length === 0) {
    return resolveDefaultMoonBody(hour, width);
  }

  const candidates = [hour, hour + 24, hour - 24];
  for (const candidate of candidates) {
    for (const window of validWindows) {
      if (candidate < window.rise || candidate > window.set) continue;
      const span = window.set - window.rise;
      const progress = clamp01((candidate - window.rise) / span);
      // Fade suave perto do nascer/pôr (~25 min num arco de 12h).
      const horizonEdge = 0.035;
      const horizonFade =
        smoothstep(progress / horizonEdge) *
        smoothstep((1 - progress) / horizonEdge);
      // Lua de dia existe no céu, mas aparece mais fraca que à noite.
      const dayDim = 1 - 0.62 * sunOpacity;
      return {
        progress,
        opacity: horizonFade * dayDim,
        point: pointOnPanelSkyArc(progress, width),
      };
    }
  }

  return {
    progress: 0,
    opacity: 0,
    point: pointOnPanelSkyArc(0, width),
  };
}

function resolveDefaultMoonBody(hour: number, width: number): PanelSkyBody {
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

  const moonProgressClamped = clamp01(moonProgress);
  return {
    progress: moonProgressClamped,
    opacity: moonOpacity,
    point: pointOnPanelSkyArc(moonProgressClamped, width),
  };
}

/**
 * Estado do céu em uma hora fracionária (0–24, normalizada).
 * O sol percorre o arco das 6h às 18h. A lua usa `moonRoute` (janelas reais
 * de nascer/pôr do dia) quando disponível; sem rota, percorre 18h–6h.
 */
export function resolvePanelSkyState(
  hours: number,
  width = PANEL_SKY_WIDTH,
  moonRoute?: readonly PanelMoonSkyWindow[] | null,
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

  const sunProgressClamped = clamp01(sunProgress);
  const moon =
    moonRoute && moonRoute.length > 0
      ? resolveRealMoonBody(hour, sunOpacity, width, moonRoute)
      : resolveDefaultMoonBody(hour, width);

  return {
    sun: {
      progress: sunProgressClamped,
      opacity: sunOpacity,
      point: pointOnPanelSkyArc(sunProgressClamped, width),
    },
    moon,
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
