import type { BacklogItem, NoteBlock } from "@shared/types";

/**
 * Uma única definição de "tarefa do dia" e do seu progresso.
 *
 * O recorte se repete em vários lugares — cabeçalho do dia
 * (`useNotes().getProgress`), seletor `selectNoteProgress`, estatísticas
 * (`isUserTask`) e painel. `getProgress` e `selectNoteProgress` já chamam esta
 * função; as estatísticas mantêm o recorte próprio (incluem subtarefas e texto
 * vazio por desenho histórico) e não devem ser misturadas como se fossem iguais.
 *
 * - Conta tarefas de topo (subtarefa não soma com o pai);
 * - Ignora ocorrências de rotina (rotina é hábito, não tarefa do dia);
 * - Ignora notas sem texto (linha vazia em edição não entra no total).
 */
export function selectDayProgressTasks(notes: NoteBlock[]): NoteBlock[] {
  return notes.filter(
    (note) =>
      note.isCheckbox &&
      !note.routineId &&
      !note.parentId &&
      note.text.trim().length > 0,
  );
}

export interface DayProgress {
  completedCount: number;
  totalCheckboxes: number;
  /** Fração concluída (0..1) ou `null` quando não há tarefas no dia. */
  ratio: number | null;
}

export function computeDayProgress(notes: NoteBlock[]): DayProgress {
  const tasks = selectDayProgressTasks(notes);
  const totalCheckboxes = tasks.length;
  const completedCount = tasks.filter((task) => task.completed).length;

  return {
    completedCount,
    totalCheckboxes,
    ratio: totalCheckboxes > 0 ? completedCount / totalCheckboxes : null,
  };
}

/** Mesma regra do dia, aplicada a uma coleção de notas de várias datas. */
export function countDayProgress(
  notes: NoteBlock[],
): { completed: number; total: number } {
  const tasks = selectDayProgressTasks(notes);
  return {
    completed: tasks.filter((task) => task.completed).length,
    total: tasks.length,
  };
}

/**
 * Ocorrências de rotina materializadas no dia. O progresso de rotina conta o
 * pai de topo; as subtarefas da rotina aparecem apenas como detalhe.
 */
export function selectRoutineProgressTasks(notes: NoteBlock[]): NoteBlock[] {
  return notes.filter(
    (note) => note.isCheckbox && !!note.routineId && !note.parentId,
  );
}

export function computeRoutineProgress(notes: NoteBlock[]): DayProgress {
  const tasks = selectRoutineProgressTasks(notes);
  const totalCheckboxes = tasks.length;
  const completedCount = tasks.filter((task) => task.completed).length;

  return {
    completedCount,
    totalCheckboxes,
    ratio: totalCheckboxes > 0 ? completedCount / totalCheckboxes : null,
  };
}

export interface BacklogProgress {
  open: number;
  total: number;
}

/** Pendências abertas: itens com texto que ainda não foram concluídos. */
export function computeBacklogProgress(
  backlog: BacklogItem[],
): BacklogProgress {
  const tasks = backlog.filter((item) => item.text.trim().length > 0);
  return {
    open: tasks.filter((item) => !item.completed).length,
    total: tasks.length,
  };
}
