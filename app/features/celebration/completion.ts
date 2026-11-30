import type { NoteBlock } from "@shared/types";

export function selectDayTasks(notes: NoteBlock[]): NoteBlock[] {
  return notes.filter(
    (note) => note.isCheckbox && !note.routineId && note.text.trim().length > 0,
  );
}

export function selectRoutineTasks(notes: NoteBlock[]): NoteBlock[] {
  return notes.filter((note) => note.isCheckbox && !!note.routineId);
}

function isGroupComplete(tasks: NoteBlock[]): boolean {
  return tasks.length > 0 && tasks.every((task) => task.completed);
}

export function isDayComplete(notes: NoteBlock[]): boolean {
  return isGroupComplete(selectDayTasks(notes));
}

export function isRoutineComplete(notes: NoteBlock[]): boolean {
  return isGroupComplete(selectRoutineTasks(notes));
}

export interface CelebrationGroups {
  day: boolean;
  routine: boolean;
  backlog: boolean;
}

/**
 * Cada celebração é um evento com id crescente. O overlay só deve animar ids
 * que ainda não foram exibidos; assim remontar o overlay (trocar de tela e
 * voltar) não repete o confete de um evento antigo.
 */
export function shouldPlayCelebration(
  trigger: number,
  lastShownTrigger: number,
): boolean {
  return trigger > 0 && trigger !== lastShownTrigger;
}

export function buildCelebrationLabel({
  day,
  routine,
  backlog,
}: CelebrationGroups): string {
  if (day && routine && backlog) return "Dia, rotinas e pendências concluídos!";
  if (day && routine) return "Dia e rotinas concluídos!";
  if (day && backlog) return "Dia e pendências concluídos!";
  if (routine && backlog) return "Rotinas e pendências concluídas!";
  if (day) return "Dia concluído!";
  if (routine) return "Rotinas concluídas!";
  return "Pendências zeradas!";
}
