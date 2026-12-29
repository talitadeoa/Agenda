import { useEffect, useState } from "react";
import {
  fetchPanelWeather,
  DEFAULT_PANEL_WEATHER,
  type PanelWeatherSnapshot,
} from "@api/weather";

const WEATHER_REFRESH_MS = 10 * 60_000;
const GEOLOCATION_TIMEOUT_MS = 8_000;
// Localização do dispositivo desativada por ora: a arte usa só o observador
// padrão (Natal/RN). O código fica aqui para reativar trocando para true.
const USE_DEVICE_LOCATION = false;

interface UserCoords {
  latitude: number;
  longitude: number;
}

let cachedCoords: UserCoords | null = null;
let pendingCoords: Promise<UserCoords | null> | null = null;

function requestUserCoords(): Promise<UserCoords | null> {
  if (!USE_DEVICE_LOCATION) return Promise.resolve(null);
  if (cachedCoords) return Promise.resolve(cachedCoords);
  if (pendingCoords) return pendingCoords;
  if (typeof navigator === "undefined" || !navigator.geolocation) {
    return Promise.resolve(null);
  }

  pendingCoords = new Promise<UserCoords | null>((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (position) => {
        cachedCoords = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        };
        pendingCoords = null;
        resolve(cachedCoords);
      },
      () => {
        pendingCoords = null;
        resolve(null);
      },
      {
        enableHighAccuracy: false,
        timeout: GEOLOCATION_TIMEOUT_MS,
        maximumAge: WEATHER_REFRESH_MS,
      },
    );
  });

  return pendingCoords;
}

/**
 * Clima atual em tempo real para a arte da saudação: condição do céu e vento.
 * Usa o observador padrão (Natal/RN) — a geolocalização do dispositivo está
 * desativada em USE_DEVICE_LOCATION — e atualiza a cada 10 minutos, ao voltar
 * para a aba e ao recuperar a conexão.
 */
export function usePanelWeather(): PanelWeatherSnapshot {
  const [weather, setWeather] = useState<PanelWeatherSnapshot>(
    DEFAULT_PANEL_WEATHER,
  );

  useEffect(() => {
    let active = true;
    let controller: AbortController | null = null;

    const load = () => {
      if (!active) return;
      if (typeof navigator !== "undefined" && navigator.onLine === false) return;
      controller?.abort();
      controller = new AbortController();
      const current = controller;
      void requestUserCoords().then((coords) => {
        if (!active || current.signal.aborted) return;
        return fetchPanelWeather({
          signal: current.signal,
          ...(coords ?? {}),
        }).then((snapshot) => {
          if (!active || current.signal.aborted || !snapshot) return;
          setWeather(snapshot);
        });
      });
    };

    load();
    const interval = window.setInterval(load, WEATHER_REFRESH_MS);
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") load();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      active = false;
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      controller?.abort();
    };
  }, []);

  return weather;
}
