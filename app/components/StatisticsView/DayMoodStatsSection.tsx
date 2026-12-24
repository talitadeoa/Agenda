import { useMemo, useState } from "react";
import {
  resolveWindow,
  useDayMoodStats,
  type PeriodPreset,
} from "@features/stats";
import { parseDateFromURL } from "@shared/utils/dateUtils";
import { countLabel, formatNumber } from "./format";

const FREQUENCY_LIMIT = 8;
const NOTES_VISIBLE = 5;
const NOTES_LIMIT = 10;

interface DayMoodStatsSectionProps {
  preset: PeriodPreset;
  offset: number;
}

function formatDayLabel(dateStr: string): string {
  const date = parseDateFromURL(dateStr);
  const weekday = date
    .toLocaleDateString("pt-BR", { weekday: "short" })
    .replace(".", "");
  return `${weekday}, ${date.getDate()}/${String(date.getMonth() + 1).padStart(2, "0")}`;
}

export function DayMoodStatsSection({ preset, offset }: DayMoodStatsSectionProps) {
  const [showAllNotes, setShowAllNotes] = useState(false);

  // A janela do humor segue o mesmo período selecionado no topo, sem depender
  // de existirem tarefas/rotinas no intervalo.
  const window = useMemo(
    () => resolveWindow(preset, offset, new Date()),
    [preset, offset],
  );

  const stats = useDayMoodStats({
    startDate: window.startDate,
    endDate: window.endDate,
  });

  const topFrequency = stats.frequency.slice(0, FREQUENCY_LIMIT);
  const maxFrequency = Math.max(1, ...topFrequency.map((item) => item.count));
  const totalNotesShown = Math.min(stats.notes.length, NOTES_LIMIT);
  const hiddenNoteCount = Math.max(0, totalNotesShown - NOTES_VISIBLE);
  const visibleNotes = stats.notes.slice(
    0,
    showAllNotes ? NOTES_LIMIT : NOTES_VISIBLE,
  );

  if (stats.loading) {
    return (
      <section className="stats-section">
        <div className="stats-section-head">
          <div className="stats-section-heading">
            <h2 className="stats-section-title">Humor do dia</h2>
          </div>
        </div>
        <p className="stats-empty">Carregando humores…</p>
      </section>
    );
  }

  if (stats.totalSelections === 0 && stats.notes.length === 0) {
    return (
      <section className="stats-section">
        <div className="stats-section-head">
          <div className="stats-section-heading">
            <h2 className="stats-section-title">Humor do dia</h2>
          </div>
        </div>
        <p className="stats-empty">
          Nenhum humor registrado no período. Escolha um no menu da conta para
          começar a acompanhar.
        </p>
      </section>
    );
  }

  return (
    <section className="stats-section">
      <div className="stats-section-head">
        <div className="stats-section-heading">
          <h2 className="stats-section-title">Humor do dia</h2>
          <span className="stats-section-meta">
            {countLabel(stats.daysWithEmoji, "dia", "dias")} com humor ·{" "}
            {countLabel(stats.notes.length, "nota", "notas")}
          </span>
        </div>
      </div>

      <div className="stats-card">
        <h3 className="stats-card-title">Emojis mais frequentes</h3>
        {topFrequency.length > 0 ? (
          <ul className="stats-mood-frequency">
            {topFrequency.map((item) => (
              <li
                key={item.emoji}
                className="stats-mood-frequency-item"
                aria-label={`${item.emoji}: ${countLabel(item.count, "registro", "registros")} em ${countLabel(item.days, "dia", "dias")}`}
                title={`${item.emoji}: ${countLabel(item.count, "registro", "registros")} em ${countLabel(item.days, "dia", "dias")}`}
              >
                <span className="stats-mood-frequency-emoji" aria-hidden>
                  {item.emoji}
                </span>
                <span className="stats-mood-frequency-count" aria-hidden>
                  {formatNumber(item.count)}×
                </span>
                <span className="stats-mood-frequency-days" aria-hidden>
                  {countLabel(item.days, "dia", "dias")}
                </span>
                <span className="stats-mood-frequency-bar" aria-hidden>
                  <span
                    className="stats-mood-frequency-fill"
                    style={{ width: `${(item.count / maxFrequency) * 100}%` }}
                  />
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="stats-empty">Sem registros no período.</p>
        )}
      </div>

      <div className="stats-card">
        <h3 className="stats-card-title">Últimos dias com nota</h3>
        {stats.notes.length > 0 ? (
          <>
            <ul className="stats-mood-notes">
              {visibleNotes.map((day) => (
                <li key={day.date} className="stats-mood-note-row">
                  <span className="stats-mood-note-emoji" aria-hidden>
                    {day.emoji || "·"}
                  </span>
                  <div className="stats-mood-note-copy">
                    <span className="stats-mood-note-date">
                      {formatDayLabel(day.date)}
                    </span>
                    <span className="stats-mood-note-text">{day.note}</span>
                  </div>
                </li>
              ))}
            </ul>
            {hiddenNoteCount > 0 && (
              <button
                type="button"
                className="stats-more-btn"
                aria-expanded={showAllNotes}
                onClick={() => setShowAllNotes((value) => !value)}
              >
                {showAllNotes ? "Mostrar menos" : `Ver mais ${hiddenNoteCount}`}
              </button>
            )}
          </>
        ) : (
          <p className="stats-empty">Nenhuma nota registrada nos dias do período.</p>
        )}
      </div>
    </section>
  );
}
