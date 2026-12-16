import type { BacklogItem, BacklogSubtask, NoteBlock } from "@shared/types";
import { isLunationNote } from "@shared/utils/lunarUtils";

export interface BacklogToNoteDraft {
  text: string;
  completed: boolean;
  completedAt?: string;
  subtasks: BacklogSubtask[];
}

export interface NoteToBacklogDraft {
  text: string;
  completed: boolean;
  completedAt?: string;
  subtasks: BacklogSubtask[];
}

export interface NoteToBacklogMovePlan {
  shouldCreateBacklogItem: boolean;
  draft: NoteToBacklogDraft | null;
}

export interface NoteToBacklogMoveContext {
  date?: string;
}

export interface PageLineDraft {
  text: string;
  completed: boolean;
}

const PAGE_LINE_MARKER = /^[-*•]\s+/;
const PAGE_CHECKBOX_LINE = /^[-*•]?\s*\[( |x|X)\]\s*(.*)$/;

function pageContentToLines(content: string): string[] {
  return String(content ?? "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(?:div|p|h[1-6]|li|blockquote|tr)[^>]*>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&amp;/gi, "&")
    .split("\n");
}

function parsePageLine(raw: string): PageLineDraft {
  const trimmed = raw.trim();
  const checkbox = trimmed.match(PAGE_CHECKBOX_LINE);
  if (checkbox) {
    return {
      text: checkbox[2].trim(),
      completed: checkbox[1].toLowerCase() === "x",
    };
  }
  return {
    text: trimmed.replace(PAGE_LINE_MARKER, "").trim(),
    completed: false,
  };
}

export function buildPageToBacklogDrafts(content: string): PageLineDraft[] {
  return pageContentToLines(content)
    .map(parsePageLine)
    .filter((line) => line.text.length > 0);
}

export function buildBacklogToNoteMove(
  backlog: BacklogItem[],
  backlogId: string,
): BacklogToNoteDraft | null {
  const item = backlog.find((backlogItem) => backlogItem.id === backlogId);
  if (!item) return null;

  return {
    text: item.text,
    completed: item.completed,
    ...(item.completedAt ? { completedAt: item.completedAt } : {}),
    subtasks: (item.subtasks ?? []).map((subtask) => ({ ...subtask })),
  };
}

export function buildNoteToBacklogMove(
  notes: NoteBlock[],
  noteId: string,
  context?: NoteToBacklogMoveContext,
): NoteToBacklogMovePlan | null {
  const note = notes.find((noteItem) => noteItem.id === noteId);
  if (!note) return null;

  if (context?.date && isLunationNote(noteId, context.date)) {
    return null;
  }

  const hasText = note.text.trim().length > 0;
  if (!hasText) {
    return {
      shouldCreateBacklogItem: false,
      draft: null,
    };
  }

  return {
    shouldCreateBacklogItem: true,
    draft: {
      text: note.text,
      completed: note.completed,
      ...(note.completedAt ? { completedAt: note.completedAt } : {}),
      subtasks: notes
        .filter((child) => child.parentId === noteId && child.text.trim().length > 0)
        .map((child) => ({
          id: child.id,
          text: child.text,
          completed: child.completed,
          ...(child.completedAt ? { completedAt: child.completedAt } : {}),
        })),
    },
  };
}

export interface BacklogToProjectMovePlan {
  projectId: string;
  order: number;
}

/**
 * Move uma pendência solta para o projeto aberto: o item continua no backlog,
 * agora com `projectId` e no fim da ordem manual do projeto. Devolve `null`
 * sem projeto aberto ou item inexistente.
 */
export function buildBacklogToProjectMove(
  backlog: BacklogItem[],
  itemId: string,
  projectId: string | null | undefined,
): BacklogToProjectMovePlan | null {
  if (!projectId) return null;
  const item = backlog.find((entry) => entry.id === itemId);
  if (!item) return null;

  const order =
    backlog.reduce(
      (max, entry) =>
        entry.projectId === projectId ? Math.max(max, entry.order ?? 0) : max,
      -1,
    ) + 1;

  return { projectId, order };
}

export interface ProjectTaskToNoteDraft {
  text: string;
  completed: boolean;
  completedAt?: string;
  subtasks: BacklogSubtask[];
  /** Projeto dono da tarefa, gravado em `notes.projectId`. */
  projectId: string;
  /** Item do backlog de origem, gravado em `notes.sourceId`. */
  sourceId: string;
}

/**
 * "Agendar para hoje" uma tarefa de projeto: a tarefa continua no projeto
 * (diferente de `moveBacklogToNotes`, que remove o item do backlog) e ganha uma
 * ocorrência no dia ligada a ela por `sourceId`.
 */
export function buildProjectTaskToNoteDraft(
  backlog: BacklogItem[],
  taskId: string,
): ProjectTaskToNoteDraft | null {
  const item = backlog.find((backlogItem) => backlogItem.id === taskId);
  if (!item || !item.projectId) return null;

  return {
    text: item.text,
    completed: item.completed,
    ...(item.completedAt ? { completedAt: item.completedAt } : {}),
    subtasks: (item.subtasks ?? []).map((subtask) => ({ ...subtask })),
    projectId: item.projectId,
    sourceId: item.id,
  };
}

/** Nota do dia que já representa a tarefa do projeto (evita agendar duas vezes). */
export function findScheduledNoteForTask(
  notes: NoteBlock[],
  taskId: string,
): NoteBlock | null {
  return notes.find((note) => note.sourceId === taskId) ?? null;
}

export function shouldTrackCompletionTransition(
  previousCompleted: boolean | undefined,
  nextCompleted: boolean | undefined,
): boolean {
  return nextCompleted === true && !previousCompleted;
}
