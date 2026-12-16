import { useMemo } from "react";
import { Link } from "react-router";
import {
  formatDateForURL,
  shiftDateString,
} from "@shared/utils/dateUtils";
import { useNotes } from "@features/notes";
import { useBacklog } from "@features/backlog";
import { useDayMood } from "@features/dayMood";
import { useMetas } from "@features/metas";
import { useProjectSummaries } from "@features/projects";
import { useMoonPhase } from "@features/calendar";
import { useDayMoodStats } from "@features/stats";
import { useTheme } from "@features/settings";
import {
  buildPanelMetas,
  buildPanelMood,
  buildPanelTaskGroup,
  buildPanelToday,
  createPanelProjects,
  type PanelProject,
  type PanelTaskGroup,
} from "./panelViewModel";
import { PanelSection } from "./PanelSection";
import { PanelStatTiles } from "./PanelStatTiles";
import { PanelTaskList } from "./PanelTaskList";

interface PainelViewProps {
  today: Date;
  onBack: () => void;
}

const PROJECTS_LIMIT = 5;
const TASKS_PREVIEW_LIMIT = 5;
const MOOD_WINDOW_DAYS = 30;

/** Rota de retorno do painel: o dia de hoje. */
export function buildTodayPath(now: Date = new Date()): string {
  return `/${formatDateForURL(now)}`;
}

export function PainelView({ today, onBack }: PainelViewProps) {
  const { showMoonPhase } = useTheme();
  const { notes, isLoaded: notesLoaded } = useNotes();
  const { backlog, isLoaded: backlogLoaded } = useBacklog();
  const { metas } = useMetas();
  const { byDate, isLoaded: dayMoodLoaded } = useDayMood();
  const { summaries, loading: projectsLoading } = useProjectSummaries();

  const todayStr = formatDateForURL(today);
  const moonPhase = useMoonPhase(today, showMoonPhase);
  const dayMood = byDate[todayStr] ?? null;

  const moodStats = useDayMoodStats({
    startDate: shiftDateString(todayStr, -(MOOD_WINDOW_DAYS - 1)),
    endDate: todayStr,
  });

  const todayPanel = useMemo(
    () => buildPanelToday({ date: todayStr, notes, backlog }),
    [todayStr, notes, backlog],
  );

  const taskGroup = useMemo(() => buildPanelTaskGroup(notes), [notes]);

  const projects = useMemo(
    () => createPanelProjects(summaries),
    [summaries],
  );

  const panelMetas = useMemo(
    () => buildPanelMetas(metas, todayStr),
    [metas, todayStr],
  );

  const mood = useMemo(
    () =>
      buildPanelMood({
        todayEmoji: dayMood?.emoji ?? null,
        todayNote: dayMood?.note ?? "",
        frequency: moodStats.frequency,
        recentNotes: moodStats.notes,
      }),
    [dayMood, moodStats.frequency, moodStats.notes],
  );

  const moodLoaded = dayMoodLoaded && !moodStats.loading;

  const dateLabel = today.toLocaleDateString("pt-BR", {
    weekday: "long",
    day: "2-digit",
    month: "long",
  });

  const projectsReady = !projectsLoading && backlogLoaded;
  const visibleProjects = projects.slice(0, PROJECTS_LIMIT);
  const hiddenProjects = projects.length - visibleProjects.length;

  const visibleTasks: PanelTaskGroup = {
    open: taskGroup.open.slice(0, TASKS_PREVIEW_LIMIT),
    completed: taskGroup.completed,
  };
  const hiddenTasks = taskGroup.open.length - visibleTasks.open.length;

  const moodLabel = !moodLoaded
    ? "Carregando humor…"
    : mood.topEmoji
      ? `${mood.topEmoji.emoji} ${mood.topEmoji.count}× nos últimos ${MOOD_WINDOW_DAYS} dias`
      : `Sem humor nos últimos ${MOOD_WINDOW_DAYS} dias`;

  return (
    <div className="panel-page">
      <header className="panel-header">
        <button
          type="button"
          className="panel-back"
          onClick={onBack}
          aria-label="Voltar para hoje"
          title="Voltar para hoje"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="15 18 9 12 15 6" />
          </svg>
        </button>
        <div className="panel-heading">
          <h1 className="panel-title">Painel</h1>
          <span className="panel-subtitle">
            {dateLabel}
            {showMoonPhase && moonPhase ? ` · ${moonPhase.emoji} ${moonPhase.label}` : ""}
          </span>
        </div>
        <Link className="btn btn-secondary panel-header-action" to="/estatisticas">
          Ver estatísticas
        </Link>
      </header>

      <div className="panel-body">
        <PanelSection title="Hoje">
          <PanelStatTiles
            today={todayPanel}
            notesLoaded={notesLoaded}
            backlogLoaded={backlogLoaded}
          />
          <div className="panel-chip-row">
            <span className="panel-chip">
              <span aria-hidden>{mood.todayEmoji ?? "🫥"}</span>
              {!moodLoaded
                ? "Carregando humor…"
                : mood.todayEmoji
                  ? "Humor registrado"
                  : "Sem humor hoje"}
            </span>
            {showMoonPhase && moonPhase && (
              <span className="panel-chip">
                <span aria-hidden>{moonPhase.emoji}</span>
                {moonPhase.label}
                {moonPhase.signSymbol ? ` · ${moonPhase.signSymbol}` : ""}
              </span>
            )}
          </div>
        </PanelSection>

        <PanelSection
          title="Projetos em andamento"
          meta={
            projectsReady
              ? `${projects.length} ativo${projects.length === 1 ? "" : "s"}`
              : undefined
          }
          action={
            <Link className="panel-section-link" to="/projetos">
              Ver projetos
            </Link>
          }
        >
          {!projectsReady ? (
            <p className="panel-loading">Carregando projetos…</p>
          ) : visibleProjects.length === 0 ? (
            <p className="panel-empty">Ainda sem projetos.</p>
          ) : (
            <>
              <div className="panel-projects">
                {visibleProjects.map((project) => (
                  <PanelProjectRow key={project.id} project={project} />
                ))}
              </div>
              {hiddenProjects > 0 && (
                <p className="panel-empty">+{hiddenProjects} projeto(s)</p>
              )}
            </>
          )}
        </PanelSection>

        <PanelSection
          title="Tarefas de hoje"
          meta={
            todayPanel.day.totalCheckboxes > 0
              ? `${todayPanel.day.completedCount}/${todayPanel.day.totalCheckboxes} concluídas`
              : undefined
          }
          action={
            <Link className="panel-section-link" to={buildTodayPath(today)}>
              Abrir o dia
            </Link>
          }
        >
          <PanelTaskList group={visibleTasks} notesLoaded={notesLoaded} />
          {hiddenTasks > 0 && (
            <p className="panel-empty">+{hiddenTasks} tarefa(s) em aberto</p>
          )}
        </PanelSection>

        {panelMetas.length > 0 && (
          <PanelSection title="Metas ativas">
            <ul className="panel-list">
              {panelMetas.map((meta) => (
                <li key={meta.id} className="panel-list-item">
                  <span className="panel-list-marker" aria-hidden />
                  <span className="panel-list-text">
                    {meta.text}
                    <span className="panel-meta-status">{meta.status}</span>
                  </span>
                </li>
              ))}
            </ul>
          </PanelSection>
        )}

        <PanelSection title="Humor" meta={moodLabel}>
          <div className="panel-card panel-mood">
            <span className="panel-mood-emoji" aria-hidden>
              {mood.todayEmoji ?? "🫥"}
            </span>
            <div className="panel-mood-copy">
              <span className="panel-mood-note">
                {!moodLoaded
                  ? "Carregando humor…"
                  : mood.todayNote || "Sem nota no humor de hoje."}
              </span>
              {moodLoaded && mood.recentNote && mood.recentNote !== mood.todayNote && (
                <span className="panel-empty">Última nota: {mood.recentNote}</span>
              )}
            </div>
          </div>
        </PanelSection>
      </div>
    </div>
  );
}

function PanelProjectRow({ project }: { project: PanelProject }) {
  const percentage =
    project.ratio === null ? null : Math.round(project.ratio * 100);
  const hasTasks = project.totalTasks > 0;

  return (
    <Link
      className="panel-project"
      to={`/projetos/${encodeURIComponent(project.id)}`}
      // `data-project-color` é a paleta canônica dos projetos (projects.css).
      data-project-color={project.color}
    >
      <span className="panel-project-head">
        <span className="panel-project-dot" aria-hidden />
        <span className="panel-project-name">{project.name}</span>
        {project.area && <span className="panel-project-area">{project.area}</span>}
      </span>
      <span className="panel-project-progress">
        {hasTasks ? (
          <span
            className="panel-project-track"
            role="progressbar"
            aria-label={`${project.name}: ${project.completedTasks} de ${project.totalTasks} tarefas`}
            aria-valuemin={0}
            aria-valuemax={project.totalTasks}
            aria-valuenow={project.completedTasks}
          >
            <span
              className="panel-project-fill"
              style={{ width: `${percentage ?? 0}%` }}
            />
          </span>
        ) : (
          <span className="panel-project-track" aria-hidden />
        )}
        <span className="panel-project-count">
          {hasTasks ? `${project.completedTasks}/${project.totalTasks}` : "Sem tarefas"}
        </span>
      </span>
    </Link>
  );
}

