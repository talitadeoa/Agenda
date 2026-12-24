import { useMemo, useState } from "react";
import {
  useRoutineChart,
  type RoutineBucketSeries,
  type RoutineChartMode,
  type RoutineSubtaskSeries,
} from "@features/stats";
import { LineChart, type LineSeries } from "./LineChart";
import { MAX_SUBTASK_SERIES, routineColor, subtaskColor } from "./palette";

/** Acima disso as cores passam a se repetir e a legenda fica ilegível. */
const MAX_SERIES = 5;
const RANGE_OPTIONS = [
  { weeks: 4, label: "4 sem", windowLabel: "4 semanas" },
  { weeks: 8, label: "8 sem", windowLabel: "8 semanas" },
  { weeks: 12, label: "12 sem", windowLabel: "12 semanas" },
  { weeks: 26, label: "6 meses", windowLabel: "6 meses" },
  { weeks: 52, label: "12 meses", windowLabel: "12 meses" },
];

type RoutineMetric = "parents" | "subtasks";

function formatShort(dateStr: string): string {
  const [year, month, day] = dateStr.split("-");
  if (!year || !month || !day) return dateStr;
  return `${day}/${month}`;
}

function metricTotal(
  routine: RoutineBucketSeries,
  metric: RoutineMetric,
): number {
  return metric === "parents" ? routine.totalParents : routine.totalSubtasks;
}

/**
 * Cada subtarefa é uma linha própria. A cor parte da cor da rotina (na ordem em
 * que as rotinas aparecem no gráfico) para o vínculo ficar visível na legenda.
 */
function toSubtaskLines(
  subtasks: RoutineSubtaskSeries[],
  routines: RoutineBucketSeries[],
  bucketLabels: string[],
): LineSeries[] {
  const routineOrder = new Map(
    routines.map((routine, index) => [routine.routineId, index]),
  );
  const subtaskCountByRoutine = new Map<string, number>();

  return subtasks.map((subtask) => {
    const routineIndex = routineOrder.get(subtask.routineId) ?? 0;
    const subtaskIndex = subtaskCountByRoutine.get(subtask.routineId) ?? 0;
    subtaskCountByRoutine.set(subtask.routineId, subtaskIndex + 1);

    return {
      key: subtask.key,
      label: `${subtask.text} · ${subtask.routineText}`,
      color: subtaskColor(routineIndex, subtaskIndex),
      points: subtask.values.map((value, bucketIndex) => {
        const label = bucketLabels[bucketIndex] ?? "";
        return {
          label,
          value,
          title: `${subtask.routineText} · ${subtask.text} · ${label}: ${value} subtarefa(s)`,
        };
      }),
    };
  });
}

export function RoutineChart() {
  const [mode, setMode] = useState<RoutineChartMode>("week");
  const [rangeWeeks, setRangeWeeks] = useState(4);
  const [weekOffset, setWeekOffset] = useState(0);
  const [metric, setMetric] = useState<RoutineMetric>("parents");

  const step = mode === "range" ? rangeWeeks : 1;
  const chart = useRoutineChart({ mode, weekOffset, rangeWeeks });

  const handleModeChange = (next: RoutineChartMode) => {
    setMode(next);
    setWeekOffset(0);
  };

  const handleRangeChange = (weeks: number) => {
    setRangeWeeks(weeks);
    setWeekOffset(0);
  };

  const visibleSeries = useMemo(
    () =>
      chart.series
        .filter((routine) => metricTotal(routine, metric) > 0)
        .slice(0, MAX_SERIES),
    [chart.series, metric],
  );
  const hiddenCount = useMemo(
    () =>
      chart.series.filter((routine) => metricTotal(routine, metric) > 0).length -
      visibleSeries.length,
    [chart.series, metric, visibleSeries.length],
  );
  const visibleSubtaskSeries = useMemo(
    () => chart.subtaskSeries.slice(0, MAX_SUBTASK_SERIES),
    [chart.subtaskSeries],
  );
  const hiddenSubtaskCount = chart.subtaskSeries.length - visibleSubtaskSeries.length;
  const metricLabel = metric === "parents" ? "rotina" : "subtarefa";

  const series: LineSeries[] = useMemo(
    () => {
      if (metric === "subtasks") {
        return toSubtaskLines(
          visibleSubtaskSeries,
          chart.series,
          chart.bucketLabels,
        );
      }
      return visibleSeries.map((routine, index) => {
        const color = routineColor(index);
        return {
          key: routine.routineId,
          label: routine.text,
          color,
          points: routine.parents.map((value, bucketIndex) => {
            const label = chart.bucketLabels[bucketIndex] ?? "";
            return {
              label,
              value,
              title: `${routine.text} · ${label}: ${value} ${metricLabel}(s)`,
            };
          }),
        };
      });
    },
    [metric, visibleSeries, visibleSubtaskSeries, metricLabel, chart.series, chart.bucketLabels],
  );

  const windowLabel = useMemo(() => {
    const base = `${formatShort(chart.startDate)} – ${formatShort(chart.endDate)}`;
    if (mode === "week") return base;
    const rangeLabel =
      RANGE_OPTIONS.find((option) => option.weeks === rangeWeeks)?.windowLabel ??
      `${rangeWeeks} semanas`;
    return `${rangeLabel} · ${base}`;
  }, [mode, rangeWeeks, chart.startDate, chart.endDate]);

  const hasMetricData = series.length > 0;

  return (
    <div className="stats-routine-chart">
      <div className="stats-routine-chart-toolbar">
        <div
          className="routine-segment stats-routine-chart-modes"
          role="group"
          aria-label="Janela do gráfico"
        >
          <button
            type="button"
            className={`routine-segment-btn ${mode === "week" ? "active" : ""}`}
            aria-pressed={mode === "week"}
            onClick={() => handleModeChange("week")}
          >
            Semana
          </button>
          <button
            type="button"
            className={`routine-segment-btn ${mode === "range" ? "active" : ""}`}
            aria-pressed={mode === "range"}
            onClick={() => handleModeChange("range")}
          >
            Range
          </button>
        </div>

        {mode === "range" && (
          <div
            className="routine-segment stats-routine-chart-ranges"
            role="group"
            aria-label="Tamanho do range"
          >
            {RANGE_OPTIONS.map((option) => (
              <button
                key={option.weeks}
                type="button"
                className={`routine-segment-btn ${rangeWeeks === option.weeks ? "active" : ""}`}
                aria-pressed={rangeWeeks === option.weeks}
                onClick={() => handleRangeChange(option.weeks)}
              >
                {option.label}
              </button>
            ))}
          </div>
        )}

        <div className="stats-window-nav">
          <button
            type="button"
            className="stats-window-btn"
            onClick={() => setWeekOffset((value) => value + step)}
            aria-label={mode === "week" ? "Semana anterior" : "Range anterior"}
            title={mode === "week" ? "Semana anterior" : "Range anterior"}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="15 18 9 12 15 6" />
            </svg>
          </button>
          <span className="stats-window-label">{windowLabel}</span>
          <button
            type="button"
            className="stats-window-btn"
            onClick={() => setWeekOffset((value) => Math.max(0, value - step))}
            disabled={weekOffset === 0}
            aria-label={mode === "week" ? "Próxima semana" : "Próximo range"}
            title={mode === "week" ? "Próxima semana" : "Próximo range"}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="9 18 15 12 9 6" />
            </svg>
          </button>
        </div>
      </div>

      <div
        className="routine-segment stats-routine-chart-metric"
        role="group"
        aria-label="O que contar"
      >
        <button
          type="button"
          className={`routine-segment-btn ${metric === "parents" ? "active" : ""}`}
          aria-pressed={metric === "parents"}
          onClick={() => setMetric("parents")}
        >
          Rotinas
        </button>
        <button
          type="button"
          className={`routine-segment-btn ${metric === "subtasks" ? "active" : ""}`}
          aria-pressed={metric === "subtasks"}
          onClick={() => setMetric("subtasks")}
        >
          Subtarefas
        </button>
      </div>

      {chart.loading ? (
        <p className="stats-status">Carregando…</p>
      ) : chart.error ? (
        <p className="stats-status stats-status-error">{chart.error}</p>
      ) : !chart.hasData || !hasMetricData ? (
        <p className="stats-empty">
          {metric === "subtasks"
            ? "Sem subtarefas de rotinas concluídas nesse período."
            : "Sem conclusões de rotinas nesse período."}
        </p>
      ) : (
        <>
          <LineChart series={series} height={160} showAreas={false} showLegend />
          {metric === "parents" && hiddenCount > 0 && (
            <p className="stats-routine-chart-note">
              +{hiddenCount} rotina(s) fora do gráfico.
            </p>
          )}
          {metric === "subtasks" && hiddenSubtaskCount > 0 && (
            <p className="stats-routine-chart-note">
              +{hiddenSubtaskCount} subtarefa(s) fora do gráfico.
            </p>
          )}
        </>
      )}
    </div>
  );
}
