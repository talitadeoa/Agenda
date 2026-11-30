/**
 * Deduplicação por chave natural das notas locais antes de enviá-las ao
 * Supabase.
 *
 * O `upsert` é idempotente apenas pelo `id`. Notas de rotina criadas enquanto
 * o app estava "anônimo" recebem ids novos a cada expansão do template, então
 * reenviá-las duplica as ocorrências que já existem na conta. Aqui descartamos
 * as notas que o servidor já possui:
 *
 *  - mesmo `id` (cópia que veio do servidor);
 *  - ocorrência de rotina cujo `routineId` já tem uma tarefa-pai na data;
 *  - subtarefas cujo pai não será enviado.
 */

export interface RemoteNoteKeyRow {
  id?: string | null;
  routine_id?: string | null;
  parent_id?: string | null;
}

export interface LocalNoteKey {
  id: string;
  routineId?: string;
  parentId?: string;
}

export function selectNotesToSync<T extends LocalNoteKey>(
  localNotes: T[],
  remoteRows: RemoteNoteKeyRow[],
): T[] {
  const remoteIds = new Set(
    remoteRows
      .map((row) => row.id)
      .filter((id): id is string => typeof id === "string" && id.length > 0),
  );
  const remoteRoutineParents = new Set(
    remoteRows
      .filter((row) => !row.parent_id && row.routine_id)
      .map((row) => String(row.routine_id)),
  );

  const selected: T[] = [];
  const selectedIds = new Set<string>();

  // Tarefas-pai primeiro: uma subtarefa só acompanha o pai se ele também for.
  for (const note of localNotes) {
    if (note.parentId) continue;
    if (!note.id || remoteIds.has(note.id) || selectedIds.has(note.id)) continue;
    if (note.routineId && remoteRoutineParents.has(note.routineId)) continue;

    selectedIds.add(note.id);
    selected.push(note);
  }

  for (const note of localNotes) {
    if (!note.parentId) continue;
    if (!note.id || remoteIds.has(note.id) || selectedIds.has(note.id)) continue;
    if (!selectedIds.has(note.parentId)) continue;

    selectedIds.add(note.id);
    selected.push(note);
  }

  return selected;
}
