import { useCallback, useEffect, useMemo, useState } from "react";
import {
  computeLunarDay,
  computeMoonSkyRoute,
  type MoonSkyWindow,
} from "@api/lunar";
import { useFarolPrefs } from "@features/settings";
import { formatDateForURL } from "@shared/utils/dateUtils";
import { resolvePanelQuote } from "./dailyQuote";
import { PanelGreetingArt } from "./PanelGreetingArt";
import { usePanelWeather } from "./usePanelWeather";
import {
  resolvePanelGreeting,
  resolvePanelTimePeriod,
} from "./panelViewModel";

interface PanelGreetingProps {
  displayName: string | null;
  date: Date;
}

const QUOTE_INDEX_STORAGE_KEY = "Agenda_panel_quote_index";

function readQuoteIndex(): number {
  if (typeof window === "undefined") return 0;
  try {
    const raw = window.localStorage.getItem(QUOTE_INDEX_STORAGE_KEY);
    const parsed = raw === null ? 0 : Number(raw);
    return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 0;
  } catch {
    return 0;
  }
}

function storeQuoteIndex(index: number): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(QUOTE_INDEX_STORAGE_KEY, String(index));
  } catch {
    // ignore localStorage failures
  }
}

export function PanelGreeting({ displayName, date }: PanelGreetingProps) {
  const farolPrefs = useFarolPrefs();
  const weather = usePanelWeather();
  const [now, setNow] = useState(() => new Date());
  const [quoteIndex, setQuoteIndex] = useState(() => readQuoteIndex());
  const [moonRoute, setMoonRoute] = useState<readonly MoonSkyWindow[] | null>(
    null,
  );
  const dateStr = formatDateForURL(date);

  useEffect(() => {
    const interval = window.setInterval(() => {
      setNow(new Date());
    }, 60_000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const run = () => {
      if (cancelled) return;
      setMoonRoute(computeMoonSkyRoute(dateStr));
    };

    // Deixa o primeiro frame pintar antes de calcular a rota lunar: a busca
    // astronômica custa dezenas de ms na primeira data; o cache responde nas
    // visitas seguintes.
    if (typeof window.requestIdleCallback === "function") {
      const id = window.requestIdleCallback(run, { timeout: 600 });
      return () => {
        cancelled = true;
        window.cancelIdleCallback(id);
      };
    }
    const id = window.setTimeout(run, 0);
    return () => {
      cancelled = true;
      window.clearTimeout(id);
    };
  }, [dateStr]);

  const moon = useMemo(() => {
    try {
      const info = computeLunarDay(dateStr);
      return {
        illumination: info.phaseFraction ?? 0.5,
        waxing: info.waxing ?? true,
      };
    } catch {
      return { illumination: 0.5, waxing: true };
    }
  }, [dateStr]);

  const hour = now.getHours();

  const handleRefreshQuote = useCallback(() => {
    setQuoteIndex((current) => {
      const next = current + 1;
      storeQuoteIndex(next);
      return next;
    });
  }, []);

  const greeting = resolvePanelGreeting(hour);
  const period = resolvePanelTimePeriod(hour);
  const firstName = displayName?.trim().split(/\s+/)[0] ?? "";
  const quote = resolvePanelQuote(quoteIndex);

  return (
    <section
      className="panel-greeting"
      data-time={period}
      aria-label="Saudação"
    >
      <PanelGreetingArt
        period={period}
        now={now}
        moonIllumination={moon.illumination}
        moonWaxing={moon.waxing}
        moonRoute={moonRoute}
        farolPrefs={farolPrefs}
        weather={weather.kind}
        windKmh={weather.windKmh}
      />
      <p className="panel-greeting-title">
        {greeting}
        {firstName ? `, ${firstName}` : ""}
      </p>
      <figure className="panel-quote" key={quoteIndex}>
        <div className="panel-quote-body">
          <blockquote className="panel-quote-text">
            “{quote.text}”
          </blockquote>
          <figcaption className="panel-quote-author">
            — {quote.author}
          </figcaption>
        </div>
        <button
          type="button"
          className="panel-quote-refresh"
          onClick={handleRefreshQuote}
          title="Mostrar outra citação"
          aria-label="Mostrar outra citação"
        >
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M21 12a9 9 0 0 0-15.5-6.2L3 8" />
            <path d="M3 3v5h5" />
            <path d="M3 12a9 9 0 0 0 15.5 6.2L21 16" />
            <path d="M21 21v-5h-5" />
          </svg>
        </button>
      </figure>
    </section>
  );
}
