import { useEffect, useState } from "react";
import { formatDateForURL, formatDayTitle } from "@shared/utils/dateUtils";
import { resolveDailyQuote } from "./dailyQuote";
import { resolvePanelGreeting } from "./panelViewModel";

interface PanelGreetingProps {
  displayName: string | null;
  date: Date;
}

export function PanelGreeting({ displayName, date }: PanelGreetingProps) {
  const [hour, setHour] = useState(() => new Date().getHours());

  useEffect(() => {
    const interval = window.setInterval(() => {
      setHour(new Date().getHours());
    }, 60_000);
    return () => window.clearInterval(interval);
  }, []);

  const greeting = resolvePanelGreeting(hour);
  const firstName = displayName?.trim().split(/\s+/)[0] ?? "";
  const quote = resolveDailyQuote(formatDateForURL(date));

  return (
    <section className="panel-greeting" aria-label="Saudação">
      <p className="panel-greeting-title">
        {greeting}
        {firstName ? `, ${firstName}` : ""}
      </p>
      <p className="panel-greeting-date">
        {formatDayTitle(date, { includeYear: false })}
      </p>
      <figure className="panel-quote">
        <blockquote className="panel-quote-text">
          “{quote.text}”
        </blockquote>
        <figcaption className="panel-quote-author">
          — {quote.author}
        </figcaption>
      </figure>
    </section>
  );
}
