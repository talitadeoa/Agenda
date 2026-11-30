/**
 * Política de quando uma rotina vira tarefa no calendário.
 *
 * A ocorrência é materializada quando o dia é aberto, mas só no dia corrente:
 * dias passados nunca recebem tarefas retroativas (inflavam as estatísticas) e
 * dias futuros não são pré-gerados (ficavam centenas de notas vazias na base).
 */
export interface RoutineDayPolicyParams {
  /** Dia aberto no calendário (YYYY-MM-DD). */
  currentDate: string;
  /** Hoje em America/Sao_Paulo (YYYY-MM-DD). */
  today: string;
}

/** Só o dia corrente cria as ocorrências das rotinas. */
export function isRoutineMaterializationDay({
  currentDate,
  today,
}: RoutineDayPolicyParams): boolean {
  return currentDate === today;
}

/** Só o dia corrente é reconciliado com o template atual da rotina. */
export function isRoutineSyncDay({
  currentDate,
  today,
}: RoutineDayPolicyParams): boolean {
  return currentDate === today;
}

/**
 * Ids das notas de rotina em dias futuros. Serve para limpar ocorrências
 * pré-geradas que não devem mais existir (a rotina nasce no dia corrente).
 */
export function selectFutureRoutineNoteIds(
  notes: Array<{
    id: string;
    date: string;
    routineId?: string | null;
    parentId?: string | null;
  }>,
  today: string,
): string[] {
  return notes
    .filter((note) => Boolean(note.routineId) && note.date > today)
    .map((note) => note.id);
}

/**
 * Remove das notas carregadas as ocorrências de rotina em dias futuros. Dias
 * futuros podem ainda ter lixo de quando o app pré-gerava ocorrências; tarefas
 * do usuário nesses dias são preservadas.
 */
export function dropFutureRoutineNotes<T extends {
  id: string;
  date: string;
  routineId?: string | null;
}>(notes: T[], today: string): T[] {
  return notes.filter((note) => !note.routineId || note.date <= today);
}

/**
 * Acrescenta ao dia apenas os grupos de rotina que ainda não têm ocorrência.
 *
 * Usado na carga do dia (qualquer dia): materializa a rotina do dia sem
 * reconciliar subtarefas de ocorrências já existentes — quem já existe manda, e
 * o usuário pode ter editado o texto no dia. O grupo entra inteiro, com os ids
 * determinísticos do template, então uma segunda carga reusa as mesmas linhas.
 */
export function appendMissingRoutineOccurrences<T extends {
  id: string;
  routineId?: string | null;
  parentId?: string | null;
}>(current: T[], generated: T[]): T[] {
  if (generated.length === 0) return current;

  const presentRoutineIds = new Set(
    current
      .filter((note) => note.routineId && !note.parentId)
      .map((note) => note.routineId as string),
  );
  const ids = new Set(current.map((note) => note.id));
  const additions: T[] = [];

  for (const note of generated) {
    const routineId = note.routineId ? String(note.routineId) : null;
    if (routineId) {
      // Sem pai no dia: o grupo inteiro entra (pai primeiro, depois filhas).
      if (presentRoutineIds.has(routineId)) continue;
    }
    if (ids.has(note.id)) continue;

    ids.add(note.id);
    additions.push(note);
  }

  return additions.length > 0 ? [...current, ...additions] : current;
}
