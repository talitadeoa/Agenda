import { useMemo, useState } from "react";
import {
  useActivityHeatmap,
  useStats,
  type Granularity,
  type MoonPhaseWords,
  type PeriodPreset,
} from "@features/stats";
import { useTheme } from "@features/settings";
import { WEEKDAY_LABELS_SHORT } from "@shared/constants";
import { LineChart, type LineSeries } from "./LineChart";
import { ActivityHeatmap } from "./ActivityHeatmap";
import { DayMoodStatsSection } from "./DayMoodStatsSection";
import { WordCloud } from "./WordCloud";
import { RoutineChart, type RoutineMetric } from "./RoutineChart";
import { countLabel, formatNumber } from "./format";
import { MAX_SUBTASK_SERIES, routineColor, subtaskColor } from "./palette";

const GRANULARITY_OPTIONS: { value: Granularity; label: string }[] = [
  { value: "day", label: "Dia" },
  { value: "week", label: "Semana" },
  { value: "month", label: "Mês" },
];

const PRESET_OPTIONS: {
  value: PeriodPreset;
  label: string;
  granularity: Granularity;
}[] = [
  { value: "30d", label: "30 dias", granularity: "day" },
  { value: "3m", label: "3 meses", granularity: "week" },
  { value: "6m", label: "6 meses", granularity: "week" },
  { value: "12m", label: "12 meses", granularity: "month" },
  { value: "all", label: "Tudo", granularity: "month" },
];

function formatDay(dateStr: string): string {
  const [year, month, day] = dateStr.split("-");
  if (!year || !month || !day) return dateStr;
  return `${day}/${month}/${year.slice(2)}`;
}

interface StatisticsViewProps {
  onBack: () => void;
}

export function StatisticsView({ onBack }: StatisticsViewProps) {
  const { showMoonPhase } = useTheme();
  const [granularity, setGranularity] = useState<Granularity>("month");
  const [preset, setPreset] = useState<PeriodPreset>("12m");
  const [offset, setOffset] = useState(0);
  const [moonPhase, setMoonPhase] = useState<MoonPhaseWords["phase"] | null>(null);
  const [routineMetric, setRoutineMetric] = useState<RoutineMetric>("parents");

  const stats = useStats({ granularity, preset, offset, moonEnabled: showMoonPhase });
  const activity = useActivityHeatmap();

  // Sem fase selecionada a nuvem mostra as palavras de todas as fases juntas.
  const activeMoonGroup = useMemo(
    () => stats.moonWords.find((group) => group.phase === moonPhase) ?? null,
    [stats.moonWords, moonPhase],
  );
  const moonCloudWords = activeMoonGroup ? activeMoonGroup.words : stats.moonAllWords;
  const moonCloudTitle = activeMoonGroup ? activeMoonGroup.label : "Todas as fases";

  const handleMoonPhaseToggle = (phase: MoonPhaseWords["phase"]) => {
    setMoonPhase((current) => (current === phase ? null : phase));
  };

  const handlePresetChange = (option: (typeof PRESET_OPTIONS)[number]) => {
    setPreset(option.value);
    setGranularity(option.granularity);
    setOffset(0);
  };

  const windowLabel = useMemo(() => {
    if (preset === "all") {
      return stats.hasData ? `Tudo desde ${formatDay(stats.startDate)}` : "Tudo";
    }
    if (stats.startDate === stats.endDate) return formatDay(stats.endDate);
    return `${formatDay(stats.startDate)} – ${formatDay(stats.endDate)}`;
  }, [preset, stats.hasData, stats.startDate, stats.endDate]);

  const taskSummary = useMemo(
    () =>
      stats.taskBuckets.reduce(
        (acc, bucket) => ({
          completed: acc.completed + bucket.completed,
          total: acc.total + bucket.total,
        }),
        { completed: 0, total: 0 },
      ),
    [stats.taskBuckets],
  );

  const taskSeries: LineSeries[] = useMemo(
    () => [
      {
        key: "completed",
        label: "Concluídas",
        color: "var(--color-theme-accent-primary)",
        points: stats.taskBuckets.map((bucket) => ({
          label: bucket.label,
          value: bucket.completed,
          title: `${bucket.label}: ${countLabel(bucket.completed, "concluída", "concluídas")} de ${formatNumber(bucket.total)}`,
        })),
      },
      {
        key: "created",
        label: "Criadas",
        color: "var(--color-theme-accent-secondary)",
        points: stats.taskBuckets.map((bucket) => ({
          label: bucket.label,
          value: bucket.total,
          title: `${bucket.label}: ${countLabel(bucket.total, "criada", "criadas")}`,
        })),
      },
    ],
    [stats.taskBuckets],
  );

  /** Cada subtarefa tem sua própria linha, agrupada pela cor da rotina. */
  const subtaskWeekdaySeries: LineSeries[] = useMemo(() => {
    const routineOrder = new Map(
      stats.routineWeekday.map((routine, index) => [routine.routineId, index]),
    );
    const subtaskCountByRoutine = new Map<string, number>();

    return stats.routineSubtaskWeekday
      .slice(0, MAX_SUBTASK_SERIES)
      .map((subtask) => {
        const routineIndex = routineOrder.get(subtask.routineId) ?? 0;
        const subtaskIndex = subtaskCountByRoutine.get(subtask.routineId) ?? 0;
        subtaskCountByRoutine.set(subtask.routineId, subtaskIndex + 1);

        return {
          key: subtask.key,
          label: `${subtask.text} · ${subtask.routineText}`,
          color: subtaskColor(routineIndex, subtaskIndex),
          points: subtask.points.map((value, weekday) => ({
            label: WEEKDAY_LABELS_SHORT[weekday],
            value,
            title: `${subtask.routineText} · ${subtask.text} · ${WEEKDAY_LABELS_SHORT[weekday]}: ${countLabel(value, "subtarefa", "subtarefas")}`,
          })),
        };
      });
  }, [stats.routineSubtaskWeekday, stats.routineWeekday]);

  const hiddenSubtaskWeekdayCount =
    stats.routineSubtaskWeekday.length - subtaskWeekdaySeries.length;

  const weekdaySeries: LineSeries[] = useMemo(() => {
    const isSubtask = routineMetric === "subtasks";
    const singular = isSubtask ? "subtarefa" : "rotina";
    const plural = isSubtask ? "subtarefas" : "rotinas";
    return stats.routineWeekday
      .filter((routine) =>
        isSubtask ? routine.subtaskTotal > 0 : routine.total > 0,
      )
      .map((routine, index) => ({
        key: `${routine.routineId}-${routineMetric}`,
        label: routine.text,
        color: routineColor(index),
        points: (isSubtask ? routine.subtaskPoints : routine.points).map(
          (value, weekday) => ({
            label: WEEKDAY_LABELS_SHORT[weekday],
            value,
            title: `${routine.text} · ${WEEKDAY_LABELS_SHORT[weekday]}: ${countLabel(value, singular, plural)}`,
          }),
        ),
      }));
  }, [stats.routineWeekday, routineMetric]);

  const moonProductivitySeries: LineSeries[] = [
    {
      key: "moon-productivity",
      label: "Tarefas concluídas",
      color: "var(--color-theme-accent-primary)",
      points: stats.moonProductivity.map((point) => ({
        label: point.label,
        value: point.completed,
        title: `${point.emoji} ${point.name}: ${countLabel(point.completed, "tarefa", "tarefas")}`,
      })),
    },
  ];

  const taskWeekdaySeries: LineSeries[] = [
    {
      key: "weekday",
      label: "Tarefas",
      color: "var(--color-theme-accent-primary)",
      points: stats.taskWeekday.map((count, index) => ({
        label: WEEKDAY_LABELS_SHORT[index],
        value: count,
        title: `${WEEKDAY_LABELS_SHORT[index]}: ${countLabel(count, "tarefa", "tarefas")}`,
      })),
    },
  ];

  const weekdayLines =
    routineMetric === "subtasks" ? subtaskWeekdaySeries : weekdaySeries;

  const isAll = preset === "all";

  return (
    <div className="stats-page">
      <header className="stats-header">
        <button
          type="button"
          className="stats-back"
          onClick={onBack}
          aria-label="Voltar"
          title="Voltar"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="19" y1="12" x2="5" y2="12" />
            <polyline points="12 19 5 12 12 5" />
          </svg>
        </button>
        <div
          className="routine-segment stats-presets stats-header-presets"
          role="group"
          aria-label="Período"
        >
          {PRESET_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              className={`routine-segment-btn ${preset === option.value ? "active" : ""}`}
              aria-pressed={preset === option.value}
              onClick={() => handlePresetChange(option)}
            >
              {option.label}
            </button>
          ))}
        </div>
        <div className="stats-window-nav">
          <button
            type="button"
            className="stats-window-btn"
            onClick={() => setOffset((value) => value + 1)}
            disabled={isAll}
            aria-label="Período anterior"
            title="Período anterior"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="15 18 9 12 15 6" />
            </svg>
          </button>
          <span className="stats-window-label">{windowLabel}</span>
          <button
            type="button"
            className="stats-window-btn"
            onClick={() => setOffset((value) => Math.max(0, value - 1))}
            disabled={isAll || offset === 0}
            aria-label="Próximo período"
            title="Próximo período"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="9 18 15 12 9 6" />
            </svg>
          </button>
        </div>
      </header>

      <div className="stats-body">
        <ActivityHeatmap
          data={activity.heatmap}
          loading={activity.loading}
          error={activity.error}
        />

        {stats.loading ? (
          <p className="stats-status">Carregando…</p>
        ) : stats.error ? (
          <p className="stats-status stats-status-error">{stats.error}</p>
        ) : !stats.hasData ? (
          <p className="stats-status">Sem tarefas ou rotinas no período.</p>
        ) : null}

        {/* Humor do dia independe de tarefas/rotinas no período. */}
        <DayMoodStatsSection preset={preset} offset={offset} />

        {!stats.loading && !stats.error && stats.hasData && (
          <>
            <section className="stats-section">
              <div className="stats-section-head">
                <div className="stats-section-heading">
                  <h2 className="stats-section-title">Tarefas ao longo do tempo</h2>
                  <span className="stats-section-meta">
                    {countLabel(taskSummary.completed, "concluída", "concluídas")} de{" "}
                    {formatNumber(taskSummary.total)}
                  </span>
                </div>
                {!isAll && (
                  <div
                    className="routine-segment stats-granularity"
                    role="group"
                    aria-label="Granularidade"
                  >
                    {GRANULARITY_OPTIONS.map((option) => (
                      <button
                        key={option.value}
                        type="button"
                        className={`routine-segment-btn ${granularity === option.value ? "active" : ""}`}
                        aria-pressed={granularity === option.value}
                        onClick={() => setGranularity(option.value)}
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <LineChart series={taskSeries} height={140} />
              <h3 className="stats-card-title">Tarefas por dia da semana</h3>
              <LineChart series={taskWeekdaySeries} height={120} />
            </section>

            <section className="stats-section">
              <div className="stats-section-head">
                <div className="stats-section-heading">
                  <h2 className="stats-section-title">Rotinas</h2>
                </div>
                <div
                  className="routine-segment stats-routine-chart-metric"
                  role="group"
                  aria-label="O que contar nos gráficos de rotinas"
                >
                  <button
                    type="button"
                    className={`routine-segment-btn ${routineMetric === "parents" ? "active" : ""}`}
                    aria-pressed={routineMetric === "parents"}
                    onClick={() => setRoutineMetric("parents")}
                  >
                    Rotinas
                  </button>
                  <button
                    type="button"
                    className={`routine-segment-btn ${routineMetric === "subtasks" ? "active" : ""}`}
                    aria-pressed={routineMetric === "subtasks"}
                    onClick={() => setRoutineMetric("subtasks")}
                  >
                    Subtarefas
                  </button>
                </div>
              </div>
              <h3 className="stats-card-title">
                Rotinas e subtarefas ao longo do tempo
              </h3>
              <div className="stats-card stats-routine-card">
                <RoutineChart metric={routineMetric} />
              </div>
              <h3 className="stats-card-title">Conclusões por dia da semana</h3>
              {weekdayLines.length > 0 ? (
                <>
                  <LineChart
                    series={weekdayLines}
                    height={160}
                    showAreas={false}
                    showLegend
                  />
                  {routineMetric === "subtasks" &&
                    hiddenSubtaskWeekdayCount > 0 && (
                      <p className="stats-routine-chart-note">
                        +{countLabel(hiddenSubtaskWeekdayCount, "subtarefa", "subtarefas")} fora do
                        gráfico.
                      </p>
                    )}
                </>
              ) : (
                <p className="stats-empty">
                  {routineMetric === "subtasks"
                    ? "Sem conclusões de subtarefas de rotinas no período."
                    : "Sem conclusões de rotinas no período."}
                </p>
              )}
            </section>

            {showMoonPhase &&
              stats.moonProductivity.some((point) => point.completed > 0) && (
                <section className="stats-section">
                  <div className="stats-section-head">
                    <div className="stats-section-heading">
                      <h2 className="stats-section-title">
                        Produtividade por fase da lua
                      </h2>
                    </div>
                  </div>
                  <LineChart series={moonProductivitySeries} height={140} />
                </section>
              )}

            {showMoonPhase && stats.moonWords.length > 0 && (
              <section className="stats-section">
                <div className="stats-section-head">
                  <div className="stats-section-heading">
                    <h2 className="stats-section-title">Palavras por fase da lua</h2>
                  </div>
                </div>
                <div className="stats-moon-phases">
                  <div
                    className="routine-segment stats-moon-phases-tabs"
                    role="group"
                    aria-label="Fase da lua"
                  >
                    <button
                      type="button"
                      className={`routine-segment-btn ${activeMoonGroup ? "" : "active"}`}
                      aria-pressed={activeMoonGroup === null}
                      onClick={() => setMoonPhase(null)}
                      title="Todas as fases"
                    >
                      Todas
                    </button>
                    {stats.moonWords.map((group) => (
                      <button
                        key={group.phase}
                        type="button"
                        className={`routine-segment-btn ${
                          activeMoonGroup?.phase === group.phase ? "active" : ""
                        }`}
                        aria-pressed={activeMoonGroup?.phase === group.phase}
                        onClick={() => handleMoonPhaseToggle(group.phase)}
                        title={`${group.emoji} ${group.label}`}
                      >
                        <span className="stats-moon-emoji" aria-hidden>
                          {group.emoji}
                        </span>{" "}
                        {group.shortLabel}
                      </button>
                    ))}
                  </div>
                  <div className="stats-card">
                    <h3 className="stats-card-title">
                      {activeMoonGroup && (
                        <>
                          <span className="stats-moon-emoji" aria-hidden>
                            {activeMoonGroup.emoji}
                          </span>{" "}
                        </>
                      )}
                      {moonCloudTitle}
                    </h3>
                    <WordCloud
                      words={moonCloudWords}
                      height={260}
                      emptyLabel="Sem palavras registradas nesta fase."
                    />
                  </div>
                </div>
              </section>
            )}
          </>
        )}
      </div>
    </div>
  );
}
