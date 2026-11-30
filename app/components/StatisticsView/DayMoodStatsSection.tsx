import { useMemo, useState } from "react";
import {
  resolveWindow,
  useDayMoodStats,
  type PeriodPreset,
} from "@features/stats";
import { useDayMood, dayMoodNotesWithText } from "@features/dayMood";
import {
  formatHistoryTimestamp,
  parseDateFromURL,
} from "@shared/utils/dateUtils";
import { HBarChart } from "./BarChart";

interface DayMoodStatsSectionProps {
  preset: PeriodPreset;
  offset: number;
}

const HISTORY_PAGE_SIZE = 20;

function formatDayLabel(dateStr: string): string {
  const date = parseDateFromURL(dateStr);
  const weekday = date
    .toLocaleDateString("pt-BR", { weekday: "short" })
    .replace(".", "");
  return `${weekday}, ${date.getDate()}/${String(date.getMonth() + 1).padStart(2, "0")}`;
}

export function DayMoodStatsSection({ preset, offset }: DayMoodStatsSectionProps) {
  // A janela do humor segue o mesmo período selecionado no topo, sem depender
  // de existirem tarefas/rotinas no intervalo.
  const window = useMemo(
    () => resolveWindow(preset, offset, new Date()),
    [preset, offset],
  );
  const startDate = window.startDate;
  const endDate = window.endDate;

  const stats = useDayMoodStats({ startDate, endDate });
  const { byDate } = useDayMood();
  const [historyLimit, setHistoryLimit] = useState(HISTORY_PAGE_SIZE);

  const currentRecords = Object.values(byDate)
    .filter((day) => {
      if (startDate && day.date < startDate) return false;
      return day.date <= endDate;
    })
    .sort((a, b) => (a.date < b.date ? 1 : -1));

  const notesSinceStart = dayMoodNotesWithText(currentRecords);

  const frequencyItems = stats.frequency.slice(0, 8).map((item) => ({
    label: `${item.emoji} ${item.count}×`,
    value: item.count,
    valueLabel: `${item.count}`,
    caption:
      item.days === 1 ? "1 dia" : `${item.days} dias`,
    title: `${item.emoji}: ${item.count} registro(s) em ${item.days} dia(s) — último em ${formatHistoryTimestamp(item.lastSelectedAt)}`,
  }));

  const monthItems = stats.months.slice(0, 6).map((month) => {
    const top = [...month.counts.entries()].sort((a, b) => b[1] - a[1]);
    const total = top.reduce((sum, [, count]) => sum + count, 0);
    return {
      label: month.month,
      value: total,
      valueLabel: `${total}`,
      caption: top
        .slice(0, 3)
        .map(([emoji, count]) => `${emoji} ${count}`)
        .join(" · "),
      title: `${month.month}: ${top
        .map(([emoji, count]) => `${emoji} ${count}`)
        .join(", ")}`,
    };
  });

  if (stats.loading) {
    return (
      <section className="stats-section">
        <h2 className="stats-section-title">Humor do dia</h2>
        <p className="stats-empty">Carregando humores…</p>
      </section>
    );
  }

  if (stats.totalSelections === 0 && currentRecords.length === 0) {
    return (
      <section className="stats-section">
        <h2 className="stats-section-title">Humor do dia</h2>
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
        <h2 className="stats-section-title">Humor do dia</h2>
        <span className="stats-section-meta">
          {stats.totalSelections} registro(s) · {stats.uniqueEmojis} emoji(s) ·{" "}
          {stats.daysWithEmoji} dia(s)
        </span>
      </div>

      <div className="stats-card">
        <h3 className="stats-card-title">Emojis mais frequentes</h3>
        {frequencyItems.length > 0 ? (
          <HBarChart items={frequencyItems} />
        ) : (
          <p className="stats-empty">Sem registros no período.</p>
        )}
      </div>

      <div className="stats-card">
        <h3 className="stats-card-title">Relação com os dias</h3>
        <div className="stats-mood-metrics">
          <div className="stats-mood-metric">
            <span className="stats-mood-metric-value">{stats.daysWithEmoji}</span>
            <span className="stats-mood-metric-label">dias com humor</span>
          </div>
          <div className="stats-mood-metric">
            <span className="stats-mood-metric-value">
              {stats.notes.length}
            </span>
            <span className="stats-mood-metric-label">dias com nota</span>
          </div>
          <div className="stats-mood-metric">
            <span className="stats-mood-metric-value">
              {startDate ? `${Math.round(stats.noteRate * 100)}%` : "—"}
            </span>
            <span className="stats-mood-metric-label">dias com nota no período</span>
          </div>
        </div>
        {monthItems.length > 0 && (
          <HBarChart items={monthItems} />
        )}
      </div>

      <div className="stats-card">
        <h3 className="stats-card-title">Últimos dias com nota</h3>
        {notesSinceStart.length > 0 ? (
          <ul className="stats-mood-notes">
            {notesSinceStart.slice(0, 10).map((day) => (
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
        ) : (
          <p className="stats-empty">Nenhuma nota registrada nos dias do período.</p>
        )}
      </div>

      <div className="stats-card">
        <h3 className="stats-card-title">Histórico de humores</h3>
        {stats.timeline.length > 0 ? (
          <>
            <ol className="stats-mood-timeline">
              {stats.timeline.slice(0, historyLimit).map((entry) => (
                <li key={entry.id} className="stats-mood-timeline-row">
                  <span className="stats-mood-timeline-emoji" aria-hidden>
                    {entry.emoji}
                  </span>
                  <span className="stats-mood-timeline-date">
                    {formatDayLabel(entry.date)}
                  </span>
                  <span className="stats-mood-timeline-note">
                    {entry.note || "Sem nota"}
                  </span>
                  <time
                    className="stats-mood-timeline-time"
                    dateTime={entry.selectedAt}
                  >
                    {formatHistoryTimestamp(entry.selectedAt)}
                  </time>
                </li>
              ))}
            </ol>
            {stats.timeline.length > historyLimit && (
              <button
                type="button"
                className="stats-mood-more"
                onClick={() =>
                  setHistoryLimit((limit) => limit + HISTORY_PAGE_SIZE)
                }
              >
                Mostrar mais ({stats.timeline.length - historyLimit})
              </button>
            )}
          </>
        ) : (
          <p className="stats-empty">Nenhum humor registrado no período.</p>
        )}
      </div>
    </section>
  );
}
