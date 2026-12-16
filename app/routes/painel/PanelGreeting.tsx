import { useCallback, useEffect, useState } from "react";
import { formatDateForURL, formatDayTitle } from "@shared/utils/dateUtils";
import { resolveDailyQuote } from "./dailyQuote";
import { resolvePanelGreeting } from "./panelViewModel";

interface PanelGreetingProps {
  displayName: string | null;
  date: Date;
}

const QUOTE_OFFSET_STORAGE_PREFIX = "Agenda_panel_quote_offset:";

function readQuoteOffset(dateStr: string): number {
  if (typeof window === "undefined") return 0;
  try {
    const raw = window.localStorage.getItem(
      `${QUOTE_OFFSET_STORAGE_PREFIX}${dateStr}`,
    );
    const parsed = raw === null ? 0 : Number(raw);
    return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 0;
  } catch {
    return 0;
  }
}

function storeQuoteOffset(dateStr: string, offset: number): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      `${QUOTE_OFFSET_STORAGE_PREFIX}${dateStr}`,
      String(offset),
    );
  } catch {
    // ignore localStorage failures
  }
}

export function PanelGreeting({ displayName, date }: PanelGreetingProps) {
  const dateStr = formatDateForURL(date);
  const [hour, setHour] = useState(() => new Date().getHours());
  const [quoteOffset, setQuoteOffset] = useState(() => readQuoteOffset(dateStr));

  useEffect(() => {
    const interval = window.setInterval(() => {
      setHour(new Date().getHours());
    }, 60_000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    setQuoteOffset(readQuoteOffset(dateStr));
  }, [dateStr]);

  const handleRefreshQuote = useCallback(() => {
    setQuoteOffset((current) => {
      const next = current + 1;
      storeQuoteOffset(dateStr, next);
      return next;
    });
  }, [dateStr]);

  const greeting = resolvePanelGreeting(hour);
  const firstName = displayName?.trim().split(/\s+/)[0] ?? "";
  const quote = resolveDailyQuote(dateStr, quoteOffset);

  return (
    <section className="panel-greeting" aria-label="Saudação">
      <p className="panel-greeting-title">
        {greeting}
        {firstName ? `, ${firstName}` : ""}
      </p>
      <p className="panel-greeting-date">
        {formatDayTitle(date, { includeYear: false })}
      </p>
      <figure className="panel-quote" key={`${dateStr}-${quoteOffset}`}>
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
