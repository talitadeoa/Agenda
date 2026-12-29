import { useEffect, useState } from "react";
import {
  fetchPanelWeather,
  type PanelWeatherKind,
} from "@api/weather";

const WEATHER_REFRESH_MS = 10 * 60_000;

/**
 * Clima atual em tempo real para a arte da saudação. Atualiza a cada 10
 * minutos e ao voltar para a aba; falha de rede mantém o último valor.
 */
export function usePanelWeather(): PanelWeatherKind {
  const [weather, setWeather] = useState<PanelWeatherKind>("clear");

  useEffect(() => {
    let active = true;
    let controller: AbortController | null = null;

    const load = () => {
      if (!active) return;
      if (typeof navigator !== "undefined" && navigator.onLine === false) return;
      controller?.abort();
      controller = new AbortController();
      const current = controller;
      void fetchPanelWeather({ signal: current.signal }).then((kind) => {
        if (!active || current.signal.aborted || !kind) return;
        setWeather(kind);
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
