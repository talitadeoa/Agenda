import { useCallback } from "react";
import type { User } from "@supabase/supabase-js";
import type { BacklogItem, NoteBlock, Routine } from "@shared/types";
import { localAdapter, remoteAdapter } from "@api/notes";
import { formatDateForURL } from "@shared/utils/dateUtils";
import { canInitSupabase } from "@core/config";
import { useFeatureRuntime } from "@features/providers/FeatureRuntime";
import {
  buildBacklogToNoteMove,
  buildNoteToBacklogMove,
  buildProjectTaskToNoteDraft,
  findScheduledNoteForTask,
  shouldTrackCompletionTransition,
} from "./application/use-cases/taskTransferUseCases";
import {
  removeRoutineLinkedNotes,
  updateRoutineLinkedNoteText,
} from "./application/use-cases/routineNotesUseCases";

interface UseTaskInteractionsParams {
  user: User | null;
  notes: NoteBlock[];
  backlog: BacklogItem[];
  selectedDateStr: string;
  setNotes: (
    nextNotesOrUpdater: NoteBlock[] | ((prev: NoteBlock[]) => NoteBlock[]),
  ) => void;
  removeRoutine: (id: string) => Promise<void>;
  updateRoutine: (id: string, updates: Partial<Routine>) => Promise<void>;
  addNote: (
    afterId?: string,
    isCheckbox?: boolean,
    initial?: {
      text?: string;
      completed?: boolean;
      completedAt?: string;
      parentId?: string;
      projectId?: string;
      sourceId?: string;
    },
  ) => Promise<string | null>;
  removeNote: (id: string) => Promise<boolean>;
  updateNote: (id: string, updates: Partial<NoteBlock>) => Promise<boolean>;
  addBacklogItem: (
    afterId?: string,
    initial?: Partial<BacklogItem>,
  ) => string | Promise<string>;
  removeBacklogItem: (id: string) => Promise<void>;
  updateBacklog: (id: string, updates: Partial<BacklogItem>) => Promise<void>;
  trackCompletion: () => void;
  syncRoutineNotes: () => Promise<void>;
}

export function useTaskInteractions({
  user,
  notes,
  backlog,
  selectedDateStr,
  setNotes,
  removeRoutine,
  updateRoutine,
  addNote,
  removeNote,
  updateNote,
  addBacklogItem,
  removeBacklogItem,
  updateBacklog,
  trackCompletion,
  syncRoutineNotes,
}: UseTaskInteractionsParams) {
  const { notifyFeedback } = useFeatureRuntime();

  const handleRemoveRoutine = useCallback(
    async (id: string) => {
      await removeRoutine(id);

      // Apagar uma rotina apaga todas as ocorrências dela (inclusive em dias
      // passados), para as estatísticas não manterem histórico de uma rotina
      // que não existe mais.
      setNotes((prev) => removeRoutineLinkedNotes(prev, id));

      if (user && canInitSupabase()) {
        await remoteAdapter.deleteByRoutineId(id, user.id);
      } else {
        localAdapter.deleteByRoutineId(id);
      }
    },
    [removeRoutine, setNotes, user],
  );

  const handleUpdateRoutine = useCallback(
    async (id: string, updates: Partial<Routine>) => {
      const todayStr = formatDateForURL(new Date());

      await updateRoutine(id, updates);

      if (updates.text !== undefined) {
        const newText = updates.text;

        // Só atualiza o texto do dia exibido se ele for hoje ou futuro. O
        // passado preserva o texto original do dia.
        if (selectedDateStr >= todayStr) {
          setNotes((prev) => updateRoutineLinkedNoteText(prev, id, newText));
        }

        if (user && canInitSupabase()) {
          await remoteAdapter.updateTextByRoutineId(id, user.id, newText);
        } else {
          localAdapter.updateTextByRoutineId(id, newText);
        }
      }

      if (updates.subtasks !== undefined) {
        await syncRoutineNotes();
      }
    },
    [updateRoutine, setNotes, user, syncRoutineNotes, selectedDateStr],
  );

  const moveBacklogToNotes = useCallback(
    async (id: string) => {
      const movePlan = buildBacklogToNoteMove(backlog, id);
      if (!movePlan) return;

      const createdNoteId = await addNote(undefined, true, {
        text: movePlan.text,
        completed: movePlan.completed,
        completedAt: movePlan.completedAt,
      });
      if (!createdNoteId) {
        console.error("Failed to move backlog item to notes.");
        notifyFeedback({
          level: "error",
          message: "Não foi possível mover o item do backlog para notas.",
        });
        return;
      }

      for (const subtask of movePlan.subtasks) {
        await addNote(undefined, true, {
          text: subtask.text,
          completed: subtask.completed,
          completedAt: subtask.completedAt,
          parentId: createdNoteId,
        });
      }

      await removeBacklogItem(id);
    },
    [backlog, addNote, removeBacklogItem, notifyFeedback],
  );

  /**
   * Agenda uma tarefa de projeto para hoje sem removê-la do projeto: a nota do
   * dia fica ligada ao item do backlog por `sourceId` (e ao projeto por
   * `projectId`). Se a tarefa já tem nota agendada hoje, não duplica.
   */
  const scheduleProjectTaskForToday = useCallback(
    async (taskId: string) => {
      const draft = buildProjectTaskToNoteDraft(backlog, taskId);
      if (!draft) return;

      if (findScheduledNoteForTask(notes, taskId)) {
        notifyFeedback({
          level: "info",
          message: "Esta tarefa já está agendada para hoje.",
        });
        return;
      }

      const createdNoteId = await addNote(undefined, true, {
        text: draft.text,
        completed: draft.completed,
        completedAt: draft.completedAt,
        projectId: draft.projectId,
        sourceId: draft.sourceId,
      });
      if (!createdNoteId) {
        notifyFeedback({
          level: "error",
          message: "Não foi possível agendar a tarefa para hoje.",
        });
        return;
      }

      for (const subtask of draft.subtasks) {
        await addNote(undefined, true, {
          text: subtask.text,
          completed: subtask.completed,
          completedAt: subtask.completedAt,
          parentId: createdNoteId,
        });
      }
    },
    [backlog, notes, addNote, notifyFeedback],
  );

  const moveNoteToBacklog = useCallback(
    (id: string) => {
      const movePlan = buildNoteToBacklogMove(notes, id, {
        date: selectedDateStr,
      });
      if (!movePlan) return;

      if (movePlan.shouldCreateBacklogItem && movePlan.draft) {
        addBacklogItem(undefined, {
          text: movePlan.draft.text,
          completed: movePlan.draft.completed,
          completedAt: movePlan.draft.completedAt,
          subtasks: movePlan.draft.subtasks,
        });
      }
      void removeNote(id);
    },
    [notes, selectedDateStr, addBacklogItem, removeNote],
  );

  const handleUpdateNote = useCallback(
    (id: string, updates: Partial<NoteBlock>) => {
      if (updates.completed !== undefined) {
        const previousCompleted = notes.find((note) => note.id === id)?.completed;
        if (shouldTrackCompletionTransition(previousCompleted, updates.completed)) {
          trackCompletion();
        }
      }

      updateNote(id, updates);
    },
    [notes, updateNote, trackCompletion],
  );

  const handleUpdateBacklog = useCallback(
    (id: string, updates: Partial<BacklogItem>) => {
      if (updates.completed !== undefined) {
        const previousCompleted = backlog.find((item) => item.id === id)?.completed;
        if (shouldTrackCompletionTransition(previousCompleted, updates.completed)) {
          trackCompletion();
        }
      }

      updateBacklog(id, updates);
    },
    [backlog, updateBacklog, trackCompletion],
  );

  return {
    handleRemoveRoutine,
    handleUpdateRoutine,
    moveBacklogToNotes,
    scheduleProjectTaskForToday,
    moveNoteToBacklog,
    handleUpdateNote,
    handleUpdateBacklog,
  };
}
