/**
 * View-model do Painel: tudo que a tela mostra é derivado aqui, sem React.
 *
 * A tela só consumir stores e repassar para estas funções — assim os números
 * do painel concordam com a visão do dia por construção (mesmo recorte de
 * `@shared/utils/dayProgress`) e o comportamento fica coberto por testes.
 */

import type {
  BacklogItem,
  Meta,
  NoteBlock,
  Project,
} from "@shared/types";
import {
  computeBacklogProgress,
  computeDayProgress,
  computeRoutineProgress,
  selectDayProgressTasks,
  type DayProgress,
} from "@shared/utils/dayProgress";
import {
  describeMetaStatus,
  isMetaExpired,
} from "@features/metas/domain/metaPeriod";
import { sortPreviewNotesImportantFirst } from "@shared/utils/importance";

/** Só o necessário para desenhar um card; o modelo de projetos pode mudar. */
export interface PanelProject {
  id: string;
  name: string;
  /** Índice de cor da área (0..5), o mesmo de `ProjectColorIndex`. */
  color: number;
  area: string;
  completedTasks: number;
  totalTasks: number;
  /** `null` quando o projeto ainda não tem tarefas — a tela mostra "—". */
  ratio: number | null;
}

/**
 * O único ponto do painel que conhece o formato do contrato de projetos.
 * Se o tipo real mudar, só este adaptador muda — nenhum componente sabe de
 * `ProjectProgressSummary` nem de onde as tarefas de projeto moram.
 */
export interface ProjectProgressLike {
  project: Pick<
    Project,
    "id" | "name" | "color" | "area" | "archived" | "order"
  >;
  completed: number;
  total: number;
  ratio: number | null;
}

/**
 * Projeta o resumo do contrato de projetos no card do painel: só projetos
 * ativos (arquivado sai da lista sem apagar tarefas), na ordem do usuário.
 */
export function createPanelProjects(
  summaries: ProjectProgressLike[],
): PanelProject[] {
  return summaries
    .filter((summary) => !summary.project.archived)
    .sort(
      (a, b) =>
        (a.project.order ?? 0) - (b.project.order ?? 0) ||
        a.project.name.localeCompare(b.project.name, "pt-BR"),
    )
    .map((summary) => ({
      id: summary.project.id,
      name: summary.project.name,
      color: summary.project.color,
      area: summary.project.area,
      completedTasks: summary.completed,
      totalTasks: summary.total,
      ratio: summary.ratio,
    }));
}

export interface PanelToday {
  date: string;
  day: DayProgress;
  routines: DayProgress;
  backlogOpen: number;
  backlogTotal: number;
}

export function buildPanelToday({
  date,
  notes,
  backlog,
}: {
  date: string;
  notes: NoteBlock[];
  backlog: BacklogItem[];
}): PanelToday {
  // A agenda só mostra pendências soltas no dia: tarefa com projeto fica no
  // projeto. O painel conta o mesmo recorte para os números concordarem.
  const looseBacklog = backlog.filter((item) => !item.projectId);
  const backlogProgress = computeBacklogProgress(looseBacklog);

  return {
    date,
    day: computeDayProgress(notes),
    routines: computeRoutineProgress(notes),
    backlogOpen: backlogProgress.open,
    backlogTotal: backlogProgress.total,
  };
}

export interface PanelTask {
  id: string;
  text: string;
  subtaskCompleted: number;
  subtaskTotal: number;
}

export interface PanelTaskGroup {
  open: PanelTask[];
  completed: PanelTask[];
}

/**
 * Tarefas do dia para a lista: abertas primeiro (com #importante na frente),
 * concluídas à parte. Subtarefas viram contagem `2/3`, nunca linha própria.
 * O recorte de topo é o mesmo de `selectDayProgressTasks` — a lista e o
 * tile "Tarefas" não podem divergir.
 */
export function buildPanelTaskGroup(notes: NoteBlock[]): PanelTaskGroup {
  const topLevel = selectDayProgressTasks(notes);
  const childrenByParent = new Map<string, NoteBlock[]>();

  for (const note of notes) {
    if (!note.parentId) continue;
    const list = childrenByParent.get(note.parentId);
    if (list) list.push(note);
    else childrenByParent.set(note.parentId, [note]);
  }

  const toTask = (note: NoteBlock): PanelTask => {
    const children = (childrenByParent.get(note.id) ?? []).filter(
      (child) => child.text.trim().length > 0,
    );
    return {
      id: note.id,
      text: note.text.trim(),
      subtaskCompleted: children.filter((child) => child.completed).length,
      subtaskTotal: children.length,
    };
  };

  const open = topLevel.filter((note) => !note.completed);
  const completed = topLevel.filter((note) => note.completed);

  return {
    open: sortPreviewNotesImportantFirst(open).map(toTask),
    completed: completed.map(toTask),
  };
}

export interface PanelMeta {
  id: string;
  text: string;
  status: string;
}

/** Metas que valem hoje: o mesmo filtro do carrossel da agenda. */
export function buildPanelMetas(metas: Meta[], today: string): PanelMeta[] {
  return metas
    .filter((meta) => meta.active && !isMetaExpired(meta, today))
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    .map((meta) => ({
      id: meta.id,
      text: meta.text,
      status: describeMetaStatus(meta, today),
    }));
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
