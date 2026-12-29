/**
 * View-model do Painel: tudo que a tela mostra é derivado aqui, sem React.
 */

import type { BacklogItem, NoteBlock, Page, Project, Routine } from "@shared/types";
import { WEEKDAY_LABELS_SHORT } from "@shared/constants";
import {
  getWeekDateRange,
  parseDateFromURL,
  shiftDateString,
} from "@shared/utils/dateUtils";
import { routineScheduleOnDate } from "@features/routines/domain/routineSchedule";

/**
 * Título da aba do navegador no painel: usa o primeiro nome da conta logada
 * (ex.: "Agenda de Talita") e cai em "Agenda" quando não há nome/usuário.
 */
export function resolvePanelDocumentTitle(displayName: string | null): string {
  const firstName = displayName?.trim().split(/\s+/)[0] ?? "";
  return firstName ? `Agenda de ${firstName}` : "Agenda";
}

export const PANEL_CONTEXT_DEFAULT_WIDTH = 340;
export const PANEL_CONTEXT_MIN_WIDTH = 240;
export const PANEL_CONTEXT_MAX_WIDTH = 720;

/** Fração da largura útil da coluna de contexto quando não há login. */
export const PANEL_CONTEXT_OPEN_RATIO = 0.4;

/**
 * Largura padrão da coluna de contexto (saudação/projetos). Quem não está
 * logado começa com 40% para a coluna de contexto e 60% para
 * rotinas/tarefas, descontando o espaço do divisor.
 */
export function resolvePanelContextDefaultWidth(params: {
  layoutWidth: number;
  gap: number;
  isAuthenticated: boolean;
}): number {
  const { layoutWidth, gap, isAuthenticated } = params;
  const safeGap = Number.isFinite(gap) && gap > 0 ? gap : 0;
  if (!isAuthenticated && layoutWidth > safeGap) {
    const width = Math.round(
      (layoutWidth - safeGap) * PANEL_CONTEXT_OPEN_RATIO,
    );
    return Math.max(
      PANEL_CONTEXT_MIN_WIDTH,
      Math.min(PANEL_CONTEXT_MAX_WIDTH, width),
    );
  }
  return PANEL_CONTEXT_DEFAULT_WIDTH;
}

export interface PanelWeekDay {
  date: string;
  dayNumber: number;
  weekdayShort: string;
  isToday: boolean;
  isSelected: boolean;
}

// Semana começa no domingo (getWeekDateRange(date, 0)), consistente com o
// calendário semanal do app.
export function buildPanelWeekDays(
  selectedDateStr: string,
  todayStr: string,
): PanelWeekDay[] {
  const { dates } = getWeekDateRange(parseDateFromURL(selectedDateStr), 0);
  return dates.map((dateStr) => {
    const date = parseDateFromURL(dateStr);
    return {
      date: dateStr,
      dayNumber: date.getDate(),
      weekdayShort: WEEKDAY_LABELS_SHORT[date.getDay()],
      isToday: dateStr === todayStr,
      isSelected: dateStr === selectedDateStr,
    };
  });
}

// Soma/subtrai semanas mantendo o dia da semana.
export function shiftPanelWeek(selectedDateStr: string, weeks: number): string {
  return shiftDateString(selectedDateStr, weeks * 7);
}

function normalizePanelHour(hour: number): number {
  return Number.isFinite(hour)
    ? ((Math.floor(hour) % 24) + 24) % 24
    : 0;
}

// 5 <= hora < 12 => "Bom dia"; 12 <= hora < 18 => "Boa tarde"; caso contrário "Boa noite".
export function resolvePanelGreeting(hour: number): string {
  const normalized = normalizePanelHour(hour);
  if (normalized >= 5 && normalized < 12) return "Bom dia";
  if (normalized >= 12 && normalized < 18) return "Boa tarde";
  return "Boa noite";
}

export type PanelTimePeriod =
  | "dawn"
  | "morning"
  | "afternoon"
  | "dusk"
  | "night";

/**
 * Período visual da arte da saudação:
 * 5–7 amanhecer, 7–12 manhã, 12–17 tarde, 17–19 entardecer, resto noite.
 */
export function resolvePanelTimePeriod(hour: number): PanelTimePeriod {
  const normalized = normalizePanelHour(hour);
  if (normalized >= 5 && normalized < 7) return "dawn";
  if (normalized >= 7 && normalized < 12) return "morning";
  if (normalized >= 12 && normalized < 17) return "afternoon";
  if (normalized >= 17 && normalized < 19) return "dusk";
  return "night";
}

export interface PanelRoutineSubtask {
  id: string;
  text: string;
  completed: boolean;
  interactive: boolean;
}

export interface PanelRoutineItem {
  id: string;
  noteId: string | null;
  text: string;
  completed: boolean;
  interactive: boolean;
  timeLabel: string | null;
  subtasks: PanelRoutineSubtask[];
  subtaskCompleted: number;
  subtaskTotal: number;
}

export function buildPanelRoutines(params: {
  routines: Routine[];
  notes: NoteBlock[];
  dateStr: string;
  isVisible: (routine: Routine, date: Date) => boolean;
}): PanelRoutineItem[] {
  const { routines, notes, dateStr, isVisible } = params;
  const date = parseDateFromURL(dateStr);

  return routines
    .filter((routine) => routine.text.trim().length > 0 && isVisible(routine, date))
    .sort(
      (a, b) =>
        (a.order ?? 0) - (b.order ?? 0) ||
        a.text.localeCompare(b.text, "pt-BR"),
    )
    .map((routine) => {
      const occurrence = notes.find(
        (note) => note.routineId === routine.id && !note.parentId,
      );
      const children = occurrence
        ? notes.filter(
            (note) =>
              note.parentId === occurrence.id && note.text.trim().length > 0,
          )
        : [];
      const fallbackSubtasks = occurrence
        ? []
        : (routine.subtasks ?? []).filter((sub) => sub.text.trim().length > 0);

      const subtasks: PanelRoutineSubtask[] = occurrence
        ? children.map((child) => ({
            id: child.id,
            text: child.text.trim(),
            completed: child.completed,
            interactive: true,
          }))
        : fallbackSubtasks.map((sub) => ({
            id: sub.id,
            text: sub.text.trim(),
            completed: false,
            interactive: false,
          }));

      const schedule = occurrence?.startTime
        ? {
            startTime: occurrence.startTime,
            endTime: occurrence.endTime,
          }
        : routineScheduleOnDate(routine, dateStr);

      const timeLabel = schedule
        ? schedule.endTime
          ? `${schedule.startTime}–${schedule.endTime}`
          : schedule.startTime
        : null;

      return {
        id: routine.id,
        noteId: occurrence?.id ?? null,
        text: occurrence?.text.trim() || routine.text.trim(),
        completed: occurrence?.completed ?? false,
        interactive: Boolean(occurrence),
        timeLabel,
        subtasks,
        subtaskCompleted: subtasks.filter((subtask) => subtask.completed).length,
        subtaskTotal: subtasks.length,
      };
    });
}

export interface PanelSubtask {
  id: string;
  text: string;
  completed: boolean;
}

export interface PanelTaskItem {
  id: string;
  text: string;
  completed: boolean;
  startTime?: string;
  endTime?: string;
  projectId?: string;
  sourceId?: string;
  subtasks: PanelSubtask[];
  subtaskCompleted: number;
  subtaskTotal: number;
}

export interface PanelTaskGroup {
  open: PanelTaskItem[];
  completed: PanelTaskItem[];
}

export function buildPanelDayTasks(
  notes: NoteBlock[],
  focusedNoteId: string | null = null,
  draftNoteIds: ReadonlySet<string> = new Set(),
): PanelTaskGroup {
  const isVisibleNote = (note: NoteBlock) =>
    note.text.trim().length > 0 ||
    note.id === focusedNoteId ||
    draftNoteIds.has(note.id);

  const topLevel = notes.filter(
    (note) =>
      note.isCheckbox &&
      !note.routineId &&
      !note.parentId &&
      !note.projectId &&
      isVisibleNote(note),
  );

  const toTask = (note: NoteBlock): PanelTaskItem => {
    const children = notes.filter(
      (child) => child.parentId === note.id && isVisibleNote(child),
    );
    const subtasks: PanelSubtask[] = children.map((child) => ({
      id: child.id,
      text: child.text.trim(),
      completed: child.completed,
    }));
    return {
      id: note.id,
      text: note.text.trim(),
      completed: note.completed,
      ...(note.startTime !== undefined ? { startTime: note.startTime } : {}),
      ...(note.endTime !== undefined ? { endTime: note.endTime } : {}),
      ...(note.projectId !== undefined ? { projectId: note.projectId } : {}),
      ...(note.sourceId !== undefined ? { sourceId: note.sourceId } : {}),
      subtasks,
      subtaskCompleted: subtasks.filter((sub) => sub.completed).length,
      subtaskTotal: subtasks.length,
    };
  };

  const open = topLevel.filter((note) => !note.completed);
  const completed = topLevel.filter((note) => note.completed);

  return {
    open: open.map(toTask),
    completed: completed.map(toTask),
  };
}

export interface PanelProjectTaskPreview {
  id: string;
  text: string;
  completed: boolean;
  /** Data agendada da tarefa (nota ligada por `sourceId`), quando houver. */
  scheduledDate?: string;
  /** Agendada para o dia selecionado: sobe para o topo e ganha destaque. */
  isOnSelectedDate: boolean;
  subtasks: PanelSubtask[];
  subtaskCompleted: number;
  subtaskTotal: number;
}

export interface PanelActiveProject {
  id: string;
  name: string;
  color: number;
  area: string;
  imageUrl: string;
  tasks: PanelProjectTaskPreview[];
  completedTasks: number;
  totalTasks: number;
}

/**
 * Projetos ativos do painel. As tarefas vivem no backlog (`projectId`); a data
 * vem do mapa de notas agendadas (`sourceId`). O painel mostra só as tarefas
 * sem data e as agendadas para o dia selecionado — as de outros dias ficam
 * para o dia correspondente. As do dia selecionado aparecem primeiro e
 * destacadas.
 */
export function buildPanelActiveProjects(params: {
  projects: Project[];
  tasks: BacklogItem[];
  scheduleByTaskId?: Record<string, { date: string } | undefined>;
  selectedDateStr?: string;
  limit?: number;
}): PanelActiveProject[] {
  const {
    projects,
    tasks,
    scheduleByTaskId = {},
    selectedDateStr = "",
    limit,
  } = params;

  const tasksByProject = new Map<string, BacklogItem[]>();
  for (const task of tasks) {
    if (!task.projectId) continue;
    const scheduledDate = scheduleByTaskId[task.id]?.date;
    const isOnSelectedDate = Boolean(
      selectedDateStr && scheduledDate === selectedDateStr,
    );
    if (scheduledDate && !isOnSelectedDate) continue;

    const list = tasksByProject.get(task.projectId);
    if (list) list.push(task);
    else tasksByProject.set(task.projectId, [task]);
  }

  return projects
    .filter((project) => !project.archived)
    .filter((project) => (tasksByProject.get(project.id)?.length ?? 0) > 0)
    .sort(
      (a, b) =>
        (a.order ?? 0) - (b.order ?? 0) ||
        a.name.localeCompare(b.name, "pt-BR"),
    )
    .map((project): PanelActiveProject => {
      const projectTasks = [...(tasksByProject.get(project.id) ?? [])].sort(
        (a, b) => (a.order ?? 0) - (b.order ?? 0),
      );
      const dayTasks: BacklogItem[] = [];
      const undatedTasks: BacklogItem[] = [];
      for (const task of projectTasks) {
        const scheduledDate = scheduleByTaskId[task.id]?.date;
        if (scheduledDate === selectedDateStr && selectedDateStr) {
          dayTasks.push(task);
        } else {
          undatedTasks.push(task);
        }
      }
      const orderedTasks = [...dayTasks, ...undatedTasks];
      const visible =
        typeof limit === "number"
          ? orderedTasks.slice(0, limit)
          : orderedTasks;

      return {
        id: project.id,
        name: project.name,
        color: project.color,
        area: project.area,
        imageUrl: project.imageUrl ?? "",
        tasks: visible.map((task) => {
          const scheduledDate = scheduleByTaskId[task.id]?.date;
          const isOnSelectedDate = Boolean(
            selectedDateStr && scheduledDate === selectedDateStr,
          );
          const subtasks: PanelSubtask[] = (task.subtasks ?? [])
            .filter((child) => child.text.trim().length > 0)
            .map((child) => ({
              id: child.id,
              text: child.text.trim(),
              completed: child.completed,
            }));
          return {
            id: task.id,
            text: task.text.trim(),
            completed: task.completed,
            ...(scheduledDate ? { scheduledDate } : {}),
            isOnSelectedDate,
            subtasks,
            subtaskCompleted: subtasks.filter((subtask) => subtask.completed)
              .length,
            subtaskTotal: subtasks.length,
          };
        }),
        completedTasks: orderedTasks.filter((task) => task.completed).length,
        totalTasks: orderedTasks.length,
      };
    });
}

export interface PanelPendingItem extends BacklogItem {
  projectName: string | null;
  projectColor: number | null;
}

export interface PanelPendingState {
  items: PanelPendingItem[];
  openCount: number;
  totalCount: number;
}

export function buildPanelPending(params: {
  backlog: BacklogItem[];
  projects: Project[];
  draftItemIds?: ReadonlySet<string>;
}): PanelPendingState {
  const { backlog, projects, draftItemIds = new Set<string>() } = params;
  const projectsById = new Map(projects.map((project) => [project.id, project]));

  const filtered = backlog
    .map((item, index) => ({ item, index }))
    .filter(
      ({ item }) =>
        // Tarefas de projeto vivem no painel de Projetos, não em Pendências.
        !item.projectId &&
        (item.text.trim().length > 0 || draftItemIds.has(item.id)),
    );

  const ordered = filtered
    .sort((a, b) => {
      if (a.item.completed !== b.item.completed) {
        return a.item.completed ? 1 : -1;
      }
      return a.index - b.index;
    })
    .map(({ item }) => {
      const project = item.projectId
        ? projectsById.get(item.projectId)
        : undefined;
      return {
        ...item,
        projectName: project?.name ?? null,
        projectColor: project?.color ?? null,
      };
    });

  return {
    items: ordered,
    openCount: ordered.filter((item) => !item.completed).length,
    totalCount: ordered.length,
  };
}

export function selectPanelPinnedPages(pages: Page[]): Page[] {
  return pages.filter((page) => page.pinned);
}

function pageTimestamp(page: Page): number {
  const updated = Date.parse(page.updatedAt ?? "");
  if (Number.isFinite(updated)) return updated;
  const created = Date.parse(page.createdAt ?? "");
  return Number.isFinite(created) ? created : 0;
}

/**
 * Páginas recentes para o rodapé do painel: mais editadas primeiro, sem repetir
 * as fixadas que já aparecem logo acima.
 */
export function selectPanelRecentPages(
  pages: Page[],
  limit = 5,
): Page[] {
  const safeLimit = Number.isFinite(limit) ? Math.max(0, Math.floor(limit)) : 5;
  return [...pages]
    .filter((page) => !page.pinned)
    .sort((a, b) => {
      const timeDiff = pageTimestamp(b) - pageTimestamp(a);
      if (timeDiff !== 0) return timeDiff;
      return (a.title || "").localeCompare(b.title || "", "pt-BR");
    })
    .slice(0, safeLimit);
}

export interface PanelMoodEmoji {
  emoji: string;
  count: number;
}

export interface PanelMood {
  todayEmoji: string | null;
  todayNote: string;
  /** Emoji mais frequente na janela, quando há registro. */
  topEmoji: PanelMoodEmoji | null;
  recentNote: string | null;
}

export function buildPanelMood({
  todayEmoji,
  todayNote,
  frequency,
  recentNotes,
}: {
  todayEmoji: string | null;
  todayNote: string;
  frequency: Array<{ emoji: string; count: number }>;
  recentNotes: Array<{ note: string; emoji: string }>;
}): PanelMood {
  const top = [...frequency].sort((a, b) => b.count - a.count)[0] ?? null;
  const recentNote =
    recentNotes.find((entry) => entry.note.trim().length > 0)?.note.trim() ??
    null;
  // Registro com emoji vazio é permitido (limpar o humor salva ""), então
  // string vazia não conta como humor registrado.
  const trimmedEmoji = todayEmoji?.trim() ?? "";
  const normalizedEmoji = trimmedEmoji || null;

  return {
    todayEmoji: normalizedEmoji,
    todayNote: todayNote.trim(),
    topEmoji: top ? { emoji: top.emoji, count: top.count } : null,
    recentNote,
  };
}
