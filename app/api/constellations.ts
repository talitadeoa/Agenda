/**
 * Constellations Service
 *
 * Posições horizontais reais (altitude/azimute) das constelações do céu da
 * arte do painel, calculadas localmente com astronomy-engine para o
 * observador de Natal/RN. Zero rede.
 */

import * as astronomy from "astronomy-engine";
import {
  PANEL_CATALOG_CONSTELLATIONS,
  PANEL_CATALOG_FIELD_STAR_COUNT,
  PANEL_CATALOG_STARS,
  type PanelCatalogConstellation,
} from "./constellationCatalog";

// astronomy-engine ships both CJS and ESM builds; some ESM loaders (e.g. tsx in
// tests) expose only the CJS `default`, so fall back to it when named exports
// are missing.
const Astronomy = (astronomy as { default?: typeof astronomy }).default ?? astronomy;

/** Observador do céu da arte: Natal/RN. */
export const PANEL_OBSERVER_LATITUDE = -5.7945;
export const PANEL_OBSERVER_LONGITUDE = -35.211;

const OBSERVER = new Astronomy.Observer(
  PANEL_OBSERVER_LATITUDE,
  PANEL_OBSERVER_LONGITUDE,
  0,
);

export interface PanelConstellationStarSky {
  /** Altitude acima do horizonte, em graus. */
  alt: number;
  /** Azimute a partir do norte, no sentido leste (0–360). */
  az: number;
  /** Magnitude aparente. */
  mag: number;
}

export interface PanelConstellationSky {
  /** Catálogo completo em coordenadas horizontais, na ordem do catálogo. */
  stars: readonly PanelConstellationStarSky[];
  constellations: readonly PanelCatalogConstellation[];
  /** Índices das estrelas de campo (mag <= 4.2) dentro de `stars`. */
  fieldStarIndices: readonly number[];
}

const FIELD_STAR_INDICES: readonly number[] = Object.freeze(
  Array.from({ length: PANEL_CATALOG_FIELD_STAR_COUNT }, (_, index) => index),
);

const EMPTY_SKY: PanelConstellationSky = {
  stars: [],
  constellations: [],
  fieldStarIndices: [],
};

const SKY_CACHE_LIMIT = 8;
const skyCache = new Map<number, PanelConstellationSky>();

function cacheSky(bucket: number, sky: PanelConstellationSky): PanelConstellationSky {
  if (skyCache.size >= SKY_CACHE_LIMIT) {
    const oldest = skyCache.keys().next().value;
    if (oldest !== undefined) skyCache.delete(oldest);
  }
  skyCache.set(bucket, sky);
  return sky;
}

/**
 * Céu de constelações para um instante qualquer. A posição aparente é
 * aproximada (sem refração/paralaxe), adequada à ilustração. O resultado é
 * cacheado por minuto para acompanhar o relógio do painel sem recalcular a
 * cada render.
 */
export function computePanelConstellationSky(date: Date): PanelConstellationSky {
  const time = date.getTime();
  if (!Number.isFinite(time)) return EMPTY_SKY;

  const bucket = Math.floor(time / 60_000);
  const cached = skyCache.get(bucket);
  if (cached) return cached;

  const rotation = Astronomy.Rotation_EQJ_HOR(date, OBSERVER);
  const stars: PanelConstellationStarSky[] = PANEL_CATALOG_STARS.map(
    ([rightAscension, declination, mag]) => {
      const vector = Astronomy.VectorFromSphere(
        new Astronomy.Spherical(declination, rightAscension, 1),
        date,
      );
      const horizon = Astronomy.HorizonFromVector(
        Astronomy.RotateVector(rotation, vector),
        "normal",
      );
      return {
        alt: horizon.lat,
        az: ((horizon.lon % 360) + 360) % 360,
        mag,
      };
    },
  );

  return cacheSky(bucket, {
    stars,
    constellations: PANEL_CATALOG_CONSTELLATIONS,
    fieldStarIndices: FIELD_STAR_INDICES,
  });
}
