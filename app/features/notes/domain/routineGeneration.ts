import type { NoteBlock, Routine, RoutineSubtask } from "@shared/types";
import { stableUuidFromSeed } from "@shared/utils/stableId";
import { routineScheduleOnDate } from "@features/routines/domain/routineSchedule";

/**
 * Ocorrências de rotina são geradas a partir de um template, e o app pode
 * tentar gerar a mesma ocorrência várias vezes (duas cargas em paralelo, efeito
 * de sincronização junto do load, outro device abrindo o mesmo dia). O
 * `upsert` do Supabase é idempotente apenas por `id`, então ids aleatórios
 * (`generateId`) criavam uma tarefa nova a cada tentativa — era a origem das
 * rotinas duplicadas no mesmo dia.
 *
 * Aqui o id é derivado de (rotina, dia, subtarefa): gerar de novo reusa a mesma
 * linha. Duplicar deixa de ser possível por construção.
 */
export function routineOccurrenceNoteId(
  routineId: string,
  date: string,
): string {
  return stableUuidFromSeed(`routine:${routineId}:${date}:parent`);
}

export function routineSubtaskOccurrenceNoteId(
  routineId: string,
  date: string,
  subtaskKey: string,
  duplicateIndex = 0,
): string {
  // `duplicateIndex` só entra quando o template repete a mesma chave: assim
  // reordenar subtarefas no menu não muda o id da ocorrência do dia.
  return stableUuidFromSeed(
    `routine:${routineId}:${date}:subtask:${subtaskKey}:${duplicateIndex}`,
  );
}

const templateMatchKey = (text: string) => text.trim().toLowerCase();

function subtaskKey(subtask: RoutineSubtask): string {
  const id = typeof subtask.id === "string" ? subtask.id.trim() : "";
  return id.length > 0 ? id : templateMatchKey(subtask.text);
}

/**
 * Expands a routine into its occurrence notes for a single day: the parent task
 * followed by one child per template subtask. Children point to the parent and
 * carry the routine id so they stay grouped with the routine.
 *
 * Os ids são determinísticos (rotina + dia) — ver `routineOccurrenceNoteId`.
 *
 * Quando a rotina tem horário, a tarefa já nasce agendada (aparece na grade do
 * Time blocking). Sem horário, nasce na régua "Sem horário" — e um horário
 * dado pelo Time blocking fica só naquela ocorrência.
 */
export function buildRoutineNotes(routine: Routine, date: string): NoteBlock[] {
  const parentId = routineOccurrenceNoteId(routine.id, date);
  const schedule = routineScheduleOnDate(routine, date);

  const parent: NoteBlock = {
    id: parentId,
    text: routine.text,
    isCheckbox: true,
    completed: false,
    routineId: routine.id,
    ...(schedule
      ? { startTime: schedule.startTime, endTime: schedule.endTime }
      : {}),
  };

  const children: NoteBlock[] = [];
  const seenKeys = new Map<string, number>();
  for (const subtask of routine.subtasks ?? []) {
    const key = subtaskKey(subtask);
    const duplicateIndex = seenKeys.get(key) ?? 0;
    seenKeys.set(key, duplicateIndex + 1);

    children.push({
      id: routineSubtaskOccurrenceNoteId(
        routine.id,
        date,
        key,
        duplicateIndex,
      ),
      text: subtask.text,
      isCheckbox: true,
      completed: false,
      routineId: routine.id,
      parentId,
    });
  }

  return [parent, ...children];
}

export interface RoutineTemplateSync {
  /** The current notes with the routine occurrence reconciled to the template. */
  notes: NoteBlock[];
  /** Ids of the occurrence children that were dropped from the template. */
  removedIds: string[];
  /** Whether the occurrence differs from the template. */
  changed: boolean;
}

/**
 * Reconciles an already-created routine occurrence with its current template.
 * The parent is kept as-is (never regenerated). Children are matched to the
 * template subtasks by text so completed state and ids survive edits; missing
 * subtasks are inserted in template order right after their siblings and
 * children that left the template are removed.
 *
 * Subtarefas novas usam o id determinístico que o template já carrega, então
 * reconciliar duas vezes não cria linhas diferentes.
 *
 * Com horário definido na rotina, o horário do template governa a ocorrência do
 * dia (é o caminho com permanência: menu de rotinas ou Time blocking salvam no
 * template). Rotina sem horário não apaga um horário do dia.
 */
export function syncRoutineTemplateNotes(
  generated: NoteBlock[],
  current: NoteBlock[],
): RoutineTemplateSync {
  const templateParent = generated.find(
    (note) => note.routineId && !note.parentId,
  );
  if (!templateParent) {
    return { notes: current, removedIds: [], changed: false };
  }

  const routineId = templateParent.routineId as string;
  const routineParents = current.filter(
    (note) => note.routineId === routineId && !note.parentId,
  );

  // Sem ocorrência: entra o grupo inteiro, já com os ids estáveis.
  if (routineParents.length === 0) {
    const group = generated.filter((note) => note.routineId === routineId);
    return { notes: [...current, ...group], removedIds: [], changed: true };
  }

  /**
   * Uma ocorrência por rotina por dia. Se a base já tem duplicatas (lixo de
   * versões antigas), a primeira ocorrência vira a oficial: as subtarefas das
   * outras são aproveitadas e as pais extras são removidos, então o dia volta a
   * ter exatamente uma tarefa da rotina.
   */
  const parent = routineParents[0];
  const duplicateParentIds = new Set(
    routineParents.slice(1).map((note) => note.id),
  );
  const noteById = new Map(current.map((note) => [note.id, note] as const));

  /**
   * O horário definido no menu de rotinas governa a ocorrência: mudar o
   * horário da rotina move o bloco do dia aberto. Rotina sem horário não
   * apaga um horário posto pela tela de Time blocking (ajuste do dia).
   */
  const templateSchedule =
    templateParent.startTime !== undefined
      ? {
          startTime: templateParent.startTime,
          endTime: templateParent.endTime,
        }
      : null;
  const scheduleChanged =
    !!templateSchedule &&
    (parent.startTime !== templateSchedule.startTime ||
      parent.endTime !== templateSchedule.endTime);
  const resolvedParent: NoteBlock = scheduleChanged
    ? { ...parent, ...templateSchedule }
    : parent;

  const templateSubtasks = generated.filter(
    (note) => note.routineId === routineId && note.parentId === templateParent.id,
  );
  const existingChildren = current.filter(
    (note) =>
      note.routineId === routineId &&
      Boolean(note.parentId) &&
      (note.parentId === parent.id ||
        duplicateParentIds.has(note.parentId as string)),
  );

  const availableByKey = new Map<string, NoteBlock[]>();
  for (const child of existingChildren) {
    const key = templateMatchKey(child.text);
    const bucket = availableByKey.get(key) ?? [];
    bucket.push(child);
    availableByKey.set(key, bucket);
  }

  const keptChildren: NoteBlock[] = [];
  const usedIds = new Set<string>();
  let changedChildren = duplicateParentIds.size > 0;

  for (const subtask of templateSubtasks) {
    const key = templateMatchKey(subtask.text);
    const bucket = availableByKey.get(key);
    const match = bucket?.find((child) => !usedIds.has(child.id));
    if (match) {
      usedIds.add(match.id);
      if (match.parentId !== parent.id) {
        changedChildren = true;
        keptChildren.push({ ...match, parentId: parent.id });
        continue;
      }
      keptChildren.push(match);
      continue;
    }

    // Id estável do template: reusa a linha do dia se ela já existir (mesmo com
    // o texto editado), evitando conflito de chave primária no upsert.
    const stableId = subtask.id;
    const existing = noteById.get(stableId);
    if (
      existing &&
      existing.id !== parent.id &&
      !duplicateParentIds.has(existing.id) &&
      !usedIds.has(existing.id)
    ) {
      usedIds.add(existing.id);
      changedChildren =
        changedChildren ||
        existing.parentId !== parent.id ||
        existing.text !== subtask.text;
      keptChildren.push({
        ...existing,
        text: subtask.text,
        isCheckbox: true,
        routineId,
        parentId: parent.id,
      });
      continue;
    }

    keptChildren.push({
      id: stableId,
      text: subtask.text,
      isCheckbox: true,
      completed: false,
      routineId,
      parentId: parent.id,
    });
    usedIds.add(stableId);
    changedChildren = true;
  }

  const removedChildrenIds = existingChildren
    .filter((child) => !usedIds.has(child.id))
    .map((child) => child.id);
  const removedIds = [...duplicateParentIds, ...removedChildrenIds];

  const changed =
    changedChildren ||
    scheduleChanged ||
    removedIds.length > 0 ||
    existingChildren.length !== templateSubtasks.length ||
    existingChildren.some((child, index) => keptChildren[index]?.id !== child.id);

  if (!changed) {
    return { notes: current, removedIds: [], changed: false };
  }

  // Remove TODAS as subtarefas da ocorrência (inclusive as dos pais duplicados
  // descartados); `keptChildren` as reinsere já apontando para o pai oficial.
  const removedIdSet = new Set(removedIds);
  const withoutRoutineChildren = current
    .filter(
      (note) =>
        !removedIdSet.has(note.id) &&
        !(note.routineId === routineId && Boolean(note.parentId)),
    )
    .map((note) => (scheduleChanged && note.id === parent.id ? resolvedParent : note));

  const insertIndex =
    withoutRoutineChildren.findIndex((note) => note.id === parent.id) + 1;

  const nextNotes = [
    ...withoutRoutineChildren.slice(0, insertIndex),
    ...keptChildren,
    ...withoutRoutineChildren.slice(insertIndex),
  ];

  return { notes: nextNotes, removedIds, changed: true };
}

/**
 * Reconciles every routine occurrence of a single day against the templates
 * generated for that day. Templates for routines without an occurrence yet are
 * appended as whole groups; routines already present only get their subtasks
 * reconciled. A single call keeps the work per day in one place.
 */
export function syncRoutineNotesForDate(
  templates: NoteBlock[],
  current: NoteBlock[],
): RoutineTemplateSync {
  const routineIds = Array.from(
    new Set(
      templates
        .filter((note) => note.routineId && !note.parentId)
        .map((note) => note.routineId as string),
    ),
  );

  let notes = current;
  let changed = false;
  const removedIds: string[] = [];

  for (const routineId of routineIds) {
    const result = syncRoutineTemplateNotes(
      templates.filter((note) => note.routineId === routineId),
      notes,
    );
    notes = result.notes;
    changed = changed || result.changed;
    removedIds.push(...result.removedIds);
  }

  return { notes, removedIds, changed };
}

/**
 * Templates de rotina para um dia, a partir da lista de rotinas visíveis.
 * Helper para os providers não repetirem a expansão (e os ids determinísticos).
 */
export function buildRoutineTemplatesForDate(
  routines: Routine[],
  date: string,
  isVisible: (routine: Routine, date: Date) => boolean,
): NoteBlock[] {
  const day = new Date(`${date}T12:00:00`);
  return routines
    .filter((routine) => isVisible(routine, day))
    .flatMap((routine) => buildRoutineNotes(routine, date));
}
