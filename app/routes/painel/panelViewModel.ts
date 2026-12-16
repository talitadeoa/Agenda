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
import { sortPreviewNotesImportantFirst } from "@shared/utils/importance";
import { hasImportantTag } from "@shared/utils/tags";
import { backlogImportantFirstComparator } from "@features/backlog";
import { routineScheduleOnDate } from "@features/routines/domain/routineSchedule";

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

// 5 <= hora < 12 => "Bom dia"; 12 <= hora < 18 => "Boa tarde"; caso contrário "Boa noite".
export function resolvePanelGreeting(hour: number): string {
  const normalized =
    Number.isFinite(hour)
      ? ((Math.floor(hour) % 24) + 24) % 24
      : 0;
  if (normalized >= 5 && normalized < 12) return "Bom dia";
  if (normalized >= 12 && normalized < 18) return "Boa tarde";
  return "Boa noite";
}

export interface PanelRoutineItem {
  id: string;
  noteId: string | null;
  text: string;
  completed: boolean;
  interactive: boolean;
  timeLabel: string | null;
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
        subtaskCompleted: children.filter((child) => child.completed).length,
        subtaskTotal: occurrence ? children.length : fallbackSubtasks.length,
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
  isImportant: boolean;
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
      isImportant: hasImportantTag(note.text),
      subtasks,
      subtaskCompleted: subtasks.filter((sub) => sub.completed).length,
      subtaskTotal: subtasks.length,
    };
  };

  const open = topLevel.filter((note) => !note.completed);
  const completed = topLevel.filter((note) => note.completed);

  return {
    open: sortPreviewNotesImportantFirst(open).map(toTask),
    completed: completed.map(toTask),
  };
}

export interface PanelProjectTaskPreview {
  id: string;
  text: string;
  completed: boolean;
}

export interface PanelActiveProject {
  id: string;
  name: string;
  color: number;
  area: string;
  tasks: PanelProjectTaskPreview[];
  totalTasks: number;
}

export function buildPanelActiveProjects(params: {
  projects: Project[];
  notes: NoteBlock[];
  limit?: number;
}): PanelActiveProject[] {
  const { projects, notes, limit = 3 } = params;

  const activeTasksByProject = new Map<string, NoteBlock[]>();
  for (const note of notes) {
    if (
      !note.projectId ||
      !note.isCheckbox ||
      note.parentId ||
      note.routineId ||
      note.completed ||
      note.text.trim().length === 0
    ) {
      continue;
    }
    const list = activeTasksByProject.get(note.projectId);
    if (list) list.push(note);
    else activeTasksByProject.set(note.projectId, [note]);
  }

  return projects
    .filter((project) => !project.archived)
    .sort(
      (a, b) =>
        (a.order ?? 0) - (b.order ?? 0) ||
        a.name.localeCompare(b.name, "pt-BR"),
    )
    .flatMap((project): PanelActiveProject[] => {
      const activeTasks = activeTasksByProject.get(project.id) ?? [];
      if (activeTasks.length === 0) return [];
      return [
        {
          id: project.id,
          name: project.name,
          color: project.color,
          area: project.area,
          tasks: activeTasks.slice(0, limit).map((note) => ({
            id: note.id,
            text: note.text.trim(),
            completed: note.completed,
          })),
          totalTasks: activeTasks.length,
        },
      ];
    });
}

export interface PanelPendingItem extends BacklogItem {
  projectName: string | null;
  projectColor: number | null;
}

export interface PanelPendingState {
  columns: [PanelPendingItem[], PanelPendingItem[]];
  openCount: number;
  totalCount: number;
}

export function buildPanelPendingColumns(params: {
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
        item.text.trim().length > 0 || draftItemIds.has(item.id),
    );

  const ordered = filtered
    .sort((a, b) => {
      if (a.item.completed !== b.item.completed) {
        return a.item.completed ? 1 : -1;
      }
      const important = backlogImportantFirstComparator(a.item, b.item);
      if (important !== 0) return important;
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

  const split = Math.ceil(ordered.length / 2);
  return {
    columns: [ordered.slice(0, split), ordered.slice(split)],
    openCount: ordered.filter((item) => !item.completed).length,
    totalCount: ordered.length,
  };
}

export function selectPanelPinnedPages(pages: Page[]): Page[] {
  return pages.filter((page) => page.pinned);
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
