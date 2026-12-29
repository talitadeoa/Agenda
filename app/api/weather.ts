/**
 * Weather Service
 *
 * Clima atual para a arte do painel via Open-Meteo (sem chave de API).
 * Usa o mesmo observador padrão do app (São Paulo), igual ao sol/lua.
 */

import { DEFAULT_LATITUDE, DEFAULT_LONGITUDE } from "@shared/utils/sunTimes";

export type PanelWeatherKind =
  | "clear"
  | "partly-cloudy"
  | "cloudy"
  | "rain"
  | "storm";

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
}: PanelWeatherRequest = {}): Promise<PanelWeatherKind | null> {
  const url = `${WEATHER_ENDPOINT}?latitude=${latitude}&longitude=${longitude}&current=weather_code&timezone=auto`;

  try {
    const response = await fetch(url, { signal });
    if (!response.ok) return null;
    const payload = (await response.json()) as {
      current?: { weather_code?: unknown };
    };
    const code = payload.current?.weather_code;
    if (typeof code !== "number") return null;
    return resolvePanelWeatherKind(code);
  } catch {
    return null;
  }
}
