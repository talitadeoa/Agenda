import { useCallback, useEffect, useMemo, useState } from "react";
import { computeLunarDay, computeMoonSkyRoute } from "@api/lunar";
import { formatDateForURL, formatDayTitle } from "@shared/utils/dateUtils";
import { resolvePanelQuote } from "./dailyQuote";
import { PanelGreetingArt } from "./PanelGreetingArt";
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
  const [now, setNow] = useState(() => new Date());
  const [quoteIndex, setQuoteIndex] = useState(() => readQuoteIndex());

  useEffect(() => {
    const interval = window.setInterval(() => {
      setNow(new Date());
    }, 30_000);
    return () => window.clearInterval(interval);
  }, []);

  const dateStr = formatDateForURL(date);
  const moon = useMemo(() => {
    try {
      const info = computeLunarDay(dateStr);
      return {
        illumination: info.phaseFraction ?? 0.5,
        waxing: info.waxing ?? true,
        route: computeMoonSkyRoute(dateStr),
      };
    } catch {
      return { illumination: 0.5, waxing: true, route: [] };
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
        moonRoute={moon.route}
      />
      <p className="panel-greeting-title">
        {greeting}
        {firstName ? `, ${firstName}` : ""}
      </p>
      <p className="panel-greeting-date">
        {formatDayTitle(date, { includeYear: false })}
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
