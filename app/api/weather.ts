/**
 * Weather Service
 *
 * Clima atual para a arte do painel via Open-Meteo (sem chave de API).
 * Usa o mesmo observador padrão do app (Natal, RN), igual ao sol/lua.
 */

import { DEFAULT_LATITUDE, DEFAULT_LONGITUDE } from "@shared/utils/sunTimes";

export type PanelWeatherKind =
  | "clear"
  | "partly-cloudy"
  | "cloudy"
  | "rain"
  | "storm";

export interface PanelWeatherSnapshot {
  kind: PanelWeatherKind;
  windKmh: number;
}

/** Vento neutro (km/h) que mantém o ritmo base das animações da arte. */
export const NEUTRAL_WIND_KMH = 18;

export const DEFAULT_PANEL_WEATHER: PanelWeatherSnapshot = {
  kind: "clear",
  windKmh: NEUTRAL_WIND_KMH,
};

const WEATHER_ENDPOINT = "https://api.open-meteo.com/v1/forecast";

// Códigos WMO (https://open-meteo.com/en/docs) agrupados nas variações
// visuais da arte: ensolarado (0, 1), nublado e ensolarado (2), encoberto
// (3, 45, 48), chuvoso e tempestade.
const PARTLY_CLOUDY_CODES = new Set([2]);
const CLOUDY_CODES = new Set([3, 45, 48]);
const RAIN_CODES = new Set([
  51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 71, 73, 75, 77, 80, 81, 82, 85, 86,
]);
const STORM_CODES = new Set([95, 96, 99]);

export function resolvePanelWeatherKind(code: number): PanelWeatherKind {
  if (STORM_CODES.has(code)) return "storm";
  if (RAIN_CODES.has(code)) return "rain";
  if (CLOUDY_CODES.has(code)) return "cloudy";
  if (PARTLY_CLOUDY_CODES.has(code)) return "partly-cloudy";
  return "clear";
}

export interface PanelWeatherRequest {
  signal?: AbortSignal;
  latitude?: number;
  longitude?: number;
}

export async function fetchPanelWeather({
  signal,
  latitude = DEFAULT_LATITUDE,
  longitude = DEFAULT_LONGITUDE,
}: PanelWeatherRequest = {}): Promise<PanelWeatherSnapshot | null> {
  const url = `${WEATHER_ENDPOINT}?latitude=${latitude}&longitude=${longitude}&current=weather_code,wind_speed_10m&timezone=auto`;

  try {
    const response = await fetch(url, { signal });
    if (!response.ok) return null;
    const payload = (await response.json()) as {
      current?: { weather_code?: unknown; wind_speed_10m?: unknown };
    };
    const code = payload.current?.weather_code;
    if (typeof code !== "number") return null;
    const wind = payload.current?.wind_speed_10m;
    return {
      kind: resolvePanelWeatherKind(code),
      windKmh:
        typeof wind === "number" && Number.isFinite(wind)
          ? wind
          : NEUTRAL_WIND_KMH,
    };
  } catch {
    return null;
  }
}
