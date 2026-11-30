import { useMemo } from "react";
import {
  MONTH_LABELS_LOWER,
  WEEKDAY_LABELS_SHORT,
} from "@shared/constants";
import { formatDateForURL, parseDateFromURL } from "@shared/utils/dateUtils";
import type { ActivityHeatmap as ActivityHeatmapData } from "@features/stats";

interface ActivityHeatmapProps {
  data: ActivityHeatmapData;
  loading: boolean;
  error: string | null;
}

function formatActivityDate(dateStr: string): string {
  return parseDateFromURL(dateStr).toLocaleDateString("pt-BR", {
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function cellTitle(
  date: string,
  count: number,
  created: number,
  completed: number,
  isFuture: boolean,
): string {
  if (isFuture) return `${formatActivityDate(date)} · data futura`;

  const parts = [`${formatActivityDate(date)}`, `${count} atividade(s)`];
  if (count > 0) {
    parts.push(`criadas: ${created}`, `concluídas: ${completed}`);
  }
  return parts.join(" · ");
}

export function ActivityHeatmap({ data, loading, error }: ActivityHeatmapProps) {
  const today = formatDateForURL(new Date());
  const monthLabels = useMemo(() => {
    let previousMonth = "";

    return data.weeks.map((week, index) => {
      const firstDay = week.days[0];
      const month = firstDay.date.slice(0, 7);
      const monthIndex = Number(month.slice(5, 7)) - 1;
      const showLabel = index === 0 || month !== previousMonth;
      previousMonth = month;

      return {
        key: `${month}-${index}`,
        label: showLabel ? MONTH_LABELS_LOWER[monthIndex] ?? "" : "",
      };
    });
  }, [data.weeks]);

  return (
    <section className="stats-section">
      <div className="stats-section-head">
        <h2 className="stats-section-title">Atividade</h2>
        <span className="stats-section-meta">
          {data.total} atividade(s) nos últimos 12 meses
        </span>
      </div>

      {loading ? (
        <p className="stats-status">Carregando…</p>
      ) : error ? (
        <p className="stats-status stats-status-error">{error}</p>
      ) : (
        <div className="stats-card activity-heatmap-card">
          <div className="activity-heatmap-scroll">
            <div className="activity-heatmap-layout">
              <div className="activity-heatmap-weekdays" aria-hidden>
                {WEEKDAY_LABELS_SHORT.map((label) => (
                  <span key={label}>{label}</span>
                ))}
              </div>

              <div className="activity-heatmap-main">
                <div className="activity-heatmap-months" aria-hidden>
                  {monthLabels.map((month) => (
                    <span key={month.key}>{month.label}</span>
                  ))}
                </div>

                <div
                  className="activity-heatmap-grid"
                  role="img"
                  aria-label="Mapa de atividade dos últimos 12 meses"
                >
                  {data.weeks.map((week) => (
                    <div className="activity-heatmap-week" key={week.days[0].date}>
                      {week.days.map((day) => (
                        <span
                          key={day.date}
                          className={[
                            "activity-heatmap-cell",
                            `activity-heatmap-cell--level-${day.level}`,
                            day.isFuture ? "is-future" : "",
                            day.date === today ? "is-current" : "",
                          ]
                            .filter(Boolean)
                            .join(" ")}
                          title={cellTitle(
                            day.date,
                            day.count,
                            day.created,
                            day.completed,
                            day.isFuture,
                          )}
                          aria-label={cellTitle(
                            day.date,
                            day.count,
                            day.created,
                            day.completed,
                            day.isFuture,
                          )}
                        />
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="activity-heatmap-legend">
            <span className="activity-heatmap-legend-label">Menos</span>
            {[0, 1, 2, 3, 4].map((level) => (
              <span
                key={level}
                className={`activity-heatmap-cell activity-heatmap-cell--level-${level} activity-heatmap-legend-cell`}
                aria-hidden
              />
            ))}
            <span className="activity-heatmap-legend-label">Mais</span>
          </div>
        </div>
      )}
    </section>
  );
}
