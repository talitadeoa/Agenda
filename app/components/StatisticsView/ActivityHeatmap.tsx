import { useEffect, useMemo, useState } from "react";
import {
  MONTH_LABELS_LOWER,
  WEEKDAY_LABELS_SHORT,
} from "@shared/constants";
import { formatDateForURL, parseDateFromURL } from "@shared/utils/dateUtils";
import type { ActivityHeatmap as ActivityHeatmapData } from "@features/stats";
import { countLabel } from "./format";

/** No celular o grid cabe com ~6 meses; 12 meses só cabem em telas largas. */
const COMPACT_WEEKS = 26;
const COMPACT_WEEK_PITCH = 11; // 9px da célula + 2px do gap no mobile
const WEEKDAY_COLUMN_WIDTH = 32;
const FULL_GRID_MIN_WIDTH = 668;

function useElementWidth<T extends HTMLElement>() {
  const [element, setElement] = useState<T | null>(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    if (!element) return;

    const update = () => setWidth(element.clientWidth);
    update();

    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, [element]);

  return [setElement, width] as const;
}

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

  const parts = [formatActivityDate(date), countLabel(count, "atividade", "atividades")];
  if (count > 0) {
    parts.push(`criadas: ${created}`, `concluídas: ${completed}`);
  }
  return parts.join(" · ");
}

export function ActivityHeatmap({ data, loading, error }: ActivityHeatmapProps) {
  const today = formatDateForURL(new Date());
  const [scrollRef, scrollWidth] = useElementWidth<HTMLDivElement>();
  const compactShell =
    scrollWidth > 0 &&
    scrollWidth < FULL_GRID_MIN_WIDTH &&
    data.weeks.length > 0;
  const compactWeekCount = compactShell
    ? Math.max(
        12,
        Math.min(
          COMPACT_WEEKS,
          Math.floor((scrollWidth - WEEKDAY_COLUMN_WIDTH) / COMPACT_WEEK_PITCH),
        ),
      )
    : data.weeks.length;
  const weeks = useMemo(
    () => data.weeks.slice(-compactWeekCount),
    [compactWeekCount, data.weeks],
  );
  const total = useMemo(
    () =>
      weeks.reduce(
        (sum, week) => sum + week.days.reduce((daySum, day) => daySum + day.count, 0),
        0,
      ),
    [weeks],
  );
  const monthsShown = Math.max(1, Math.round(weeks.length / 4.345));
  const rangeLabel = compactShell
    ? `últimos ${monthsShown} ${monthsShown === 1 ? "mês" : "meses"}`
    : "últimos 12 meses";

  const monthLabels = useMemo(() => {
    let previousMonth = "";

    return weeks.map((week, index) => {
      // Usa o meio da semana como referência para o rótulo do mês: assim uma
      // semana que começa no fim de junho e termina em julho já conta como julho.
      const referenceDay = week.days[3] ?? week.days[0];
      const month = referenceDay.date.slice(0, 7);
      const monthIndex = Number(month.slice(5, 7)) - 1;
      const showLabel = index === 0 || month !== previousMonth;
      previousMonth = month;

      return {
        key: `${month}-${index}`,
        label: showLabel ? MONTH_LABELS_LOWER[monthIndex] ?? "" : "",
      };
    });
  }, [weeks]);

  return (
    <section className="stats-section">
      <div className="stats-section-head">
        <div className="stats-section-heading">
          <h2 className="stats-section-title">Atividade</h2>
          <span className="stats-section-meta">
            {countLabel(total, "atividade", "atividades")} nos {rangeLabel}
          </span>
        </div>
      </div>

      {loading ? (
        <p className="stats-status">Carregando…</p>
      ) : error ? (
        <p className="stats-status stats-status-error">{error}</p>
      ) : (
        <div className="stats-card activity-heatmap-card">
          <div className="activity-heatmap-scroll" ref={scrollRef}>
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
                  aria-label={`Mapa de atividade dos ${rangeLabel}`}
                >
                  {weeks.map((week) => (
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
