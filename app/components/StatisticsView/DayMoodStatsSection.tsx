import { useMemo } from "react";
import {
  resolveWindow,
  useDayMoodStats,
  type PeriodPreset,
} from "@features/stats";
import { parseDateFromURL } from "@shared/utils/dateUtils";
import { HBarChart } from "./BarChart";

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

  const frequencyItems = stats.frequency.slice(0, 8).map((item) => ({
    label: `${item.emoji} ${item.count}×`,
    value: item.count,
    valueLabel: `${item.count}`,
    caption: item.days === 1 ? "1 dia" : `${item.days} dias`,
    title: `${item.emoji}: ${item.count} registro(s) em ${item.days} dia(s)`,
  }));

  if (stats.loading) {
    return (
      <section className="stats-section">
        <h2 className="stats-section-title">Humor do dia</h2>
        <p className="stats-empty">Carregando humores…</p>
      </section>
    );
  }

  if (stats.totalSelections === 0 && stats.notes.length === 0) {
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
          {stats.daysWithEmoji} dia(s) com humor · {stats.notes.length} com nota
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
        <h3 className="stats-card-title">Últimos dias com nota</h3>
        {stats.notes.length > 0 ? (
          <ul className="stats-mood-notes">
            {stats.notes.slice(0, 10).map((day) => (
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
    </section>
  );
}
