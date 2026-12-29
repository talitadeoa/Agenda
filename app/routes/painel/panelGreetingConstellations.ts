/**
 * Geometria pura das constelações no céu da arte do painel.
 *
 * A janela olha para o leste (N → L → S): azimute 0° à esquerda, 90° no
 * centro e 180° à direita, com o zênite comprimido no topo como em um domo.
 * Só entram constelações inteiras dentro da janela e acima do horizonte;
 * quem está saindo ou entrando some suavemente nas bordas.
 */

import type {
  PanelConstellationSky,
  PanelConstellationStarSky,
} from "@api/constellations";
import { PANEL_SKY_WIDTH } from "./panelGreetingSky";

export interface PanelConstellationWindow {
  centerAz: number;
  halfWidthAz: number;
  horizonY: number;
  topPad: number;
  sideInset: number;
  minAltitude: number;
  edgeFadeDeg: number;
}

export const PANEL_CONSTELLATION_WINDOW: PanelConstellationWindow = {
  centerAz: 90,
  halfWidthAz: 90,
  horizonY: 127,
  topPad: 10,
  sideInset: 10,
  minAltitude: 2.5,
  edgeFadeDeg: 5,
};

const FIELD_STAR_MIN_ALTITUDE = 0.5;
const FIELD_STAR_EDGE_MARGIN = 0.25;

export interface PanelProjectedStar {
  x: number;
  y: number;
  /** Raio em unidades do viewBox. */
  r: number;
  opacity: number;
}

export interface PanelProjectedConstellation {
  id: string;
  /** Caminho único com todos os segmentos da constelação. */
  linePath: string;
  /** Estrelas que formam as linhas (mais destacadas que o campo). */
  stars: readonly PanelProjectedStar[];
  /** Opacidade do conjunto, suavizada perto das bordas da janela. */
  opacity: number;
}

export interface PanelConstellationProjection {
  constellations: readonly PanelProjectedConstellation[];
  fieldStars: readonly PanelProjectedStar[];
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function smoothstep(value: number): number {
  const t = clamp(value, 0, 1);
  return t * t * (3 - 2 * t);
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/** Diferença de azimute em relação ao centro da janela (-180° a 180°). */
export function wrapPanelAzimuth(az: number, centerAz: number): number {
  let delta = ((az - centerAz) % 360 + 540) % 360 - 180;
  if (delta === -180) delta = 180;
  return delta;
}

function projectStar(
  star: PanelConstellationStarSky,
  width: number,
  window: PanelConstellationWindow,
): { x: number; y: number; deltaAz: number } {
  const cx = width / 2;
  const radiusX = Math.max(0, (width - window.sideInset * 2) / 2);
  const skyHeight = window.horizonY - window.topPad;
  const deltaAz = wrapPanelAzimuth(star.az, window.centerAz);
  const altitudeRad = (star.alt * Math.PI) / 180;
  const x =
    cx +
    radiusX *
      (deltaAz / window.halfWidthAz) *
      Math.max(0, Math.cos(altitudeRad));
  const y = window.horizonY - skyHeight * (star.alt / 90);
  return { x: round1(x), y: round1(y), deltaAz };
}

function constellationStarRadius(magnitude: number): number {
  return round2(clamp(1.85 - 0.22 * magnitude, 0.8, 2.25));
}

function fieldStarRadius(magnitude: number): number {
  return round2(clamp(1.4 - 0.23 * magnitude, 0.35, 1.45));
}

function fieldStarOpacity(magnitude: number): number {
  return round2(clamp(0.72 - 0.12 * magnitude, 0.2, 0.72));
}

/**
 * Projeta o céu horizontal na janela leste do viewBox. Devolve apenas
 * constelações inteiras dentro da janela e as estrelas de campo que não
 * viraram vértice de nenhuma delas.
 */
export function projectPanelConstellationSky(
  sky: PanelConstellationSky,
  width = PANEL_SKY_WIDTH,
  window = PANEL_CONSTELLATION_WINDOW,
): PanelConstellationProjection {
  const safeWidth =
    Number.isFinite(width) && width > 0 ? width : PANEL_SKY_WIDTH;
  if (sky.stars.length === 0) {
    return { constellations: [], fieldStars: [] };
  }

  const constellations: PanelProjectedConstellation[] = [];
  const drawnVertexIndices = new Set<number>();

  for (const constellation of sky.constellations) {
    const vertexIndices = [
      ...new Set(constellation.chains.flat()),
    ].filter((index) => index >= 0 && index < sky.stars.length);
    if (vertexIndices.length === 0) continue;

    const projected = new Map<
      number,
      { x: number; y: number; mag: number; deltaAz: number }
    >();
    let edgeMargin = Infinity;
    let isWhole = true;

    for (const index of vertexIndices) {
      const star = sky.stars[index];
      if (
        !star ||
        !Number.isFinite(star.alt) ||
        !Number.isFinite(star.az) ||
        star.alt <= window.minAltitude
      ) {
        isWhole = false;
        break;
      }
      const deltaAz = wrapPanelAzimuth(star.az, window.centerAz);
      if (Math.abs(deltaAz) >= window.halfWidthAz) {
        isWhole = false;
        break;
      }
      const point = projectStar(star, safeWidth, window);
      projected.set(index, { ...point, mag: star.mag });
      edgeMargin = Math.min(
        edgeMargin,
        window.halfWidthAz - Math.abs(deltaAz),
        star.alt - window.minAltitude,
      );
    }
    if (!isWhole || projected.size === 0) continue;

    const opacity = smoothstep(edgeMargin / window.edgeFadeDeg);
    if (opacity <= 0.02) continue;

    const pathParts: string[] = [];
    for (const chain of constellation.chains) {
      const points = chain
        .map((index) => projected.get(index))
        .filter((point): point is NonNullable<typeof point> => Boolean(point));
      if (points.length < 2) continue;
      const commands = points.map(
        (point, index) =>
          `${index === 0 ? "M" : "L"}${point.x} ${point.y}`,
      );
      pathParts.push(commands.join(" "));
    }
    if (pathParts.length === 0) continue;

    const stars: PanelProjectedStar[] = [...projected.values()].map(
      (point) => ({
        x: point.x,
        y: point.y,
        r: constellationStarRadius(point.mag),
        opacity: 1,
      }),
    );
    for (const index of projected.keys()) drawnVertexIndices.add(index);

    constellations.push({
      id: constellation.id,
      linePath: pathParts.join(" "),
      stars,
      opacity: round2(opacity),
    });
  }

  const fieldStars: PanelProjectedStar[] = [];
  for (const index of sky.fieldStarIndices) {
    if (drawnVertexIndices.has(index)) continue;
    const star = sky.stars[index];
    if (
      !star ||
      !Number.isFinite(star.alt) ||
      !Number.isFinite(star.az) ||
      star.alt <= FIELD_STAR_MIN_ALTITUDE
    ) {
      continue;
    }
    const deltaAz = wrapPanelAzimuth(star.az, window.centerAz);
    if (
      Math.abs(deltaAz) >=
      window.halfWidthAz - FIELD_STAR_EDGE_MARGIN
    ) {
      continue;
    }
    const point = projectStar(star, safeWidth, window);
    fieldStars.push({
      x: point.x,
      y: point.y,
      r: fieldStarRadius(star.mag),
      opacity: fieldStarOpacity(star.mag),
    });
  }

  return { constellations, fieldStars };
}
