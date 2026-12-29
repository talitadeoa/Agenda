import type { NoteBlock } from "@shared/types";

/**
 * Diff de persistência de notas do dia.
 *
 * O `upsertMany` do Supabase reescreve todas as colunas enviadas; mandar o dia
 * inteiro com o estado em memória pode sobrescrever `completed`/`completed_at`
 * de uma nota marcada em outra aba/dispositivo. Por isso a sincronização só
 * grava o que realmente mudou:
 *
 * - novas notas entram por inteiro (`creates`, com a posição no dia);
 * - notas existentes alteradas mandam só os campos de conteúdo (`updates`),
 *   nunca `completed`/`completedAt`;
 * - mudanças de posição viram `orderChanges`, um patch só de `order`.
 */
export interface NoteCreateRow {
  note: NoteBlock;
  order: number;
}

export interface NoteUpdateRow {
  id: string;
  fields: Partial<NoteBlock>;
  order: number;
}

export interface NoteOrderChange {
  id: string;
  order: number;
}

export interface NoteSyncPlan {
  creates: NoteCreateRow[];
  updates: NoteUpdateRow[];
  orderChanges: NoteOrderChange[];
}

function changedContentFields(
  previous: NoteBlock,
  next: NoteBlock,
): Partial<NoteBlock> {
  const fields: Partial<NoteBlock> = {};
  if (previous.text !== next.text) fields.text = next.text;
  if (previous.isCheckbox !== next.isCheckbox) {
    fields.isCheckbox = next.isCheckbox;
  }
  if ((previous.parentId ?? null) !== (next.parentId ?? null)) {
    fields.parentId = next.parentId;
  }
  if ((previous.startTime ?? null) !== (next.startTime ?? null)) {
    fields.startTime = next.startTime;
  }
  if ((previous.endTime ?? null) !== (next.endTime ?? null)) {
    fields.endTime = next.endTime;
  }
  if ((previous.routineId ?? null) !== (next.routineId ?? null)) {
    fields.routineId = next.routineId;
  }
  if ((previous.projectId ?? null) !== (next.projectId ?? null)) {
    fields.projectId = next.projectId;
  }
  if ((previous.sourceId ?? null) !== (next.sourceId ?? null)) {
    fields.sourceId = next.sourceId;
  }
  return fields;
}

/**
 * `completed`/`completedAt` ficam de fora de propósito: mudar só a conclusão
 * é caminho exclusivo de `updateNote` (patch parcial), nunca de reconciliação.
 */
export function diffNotesForSync(
  previous: NoteBlock[],
  next: NoteBlock[],
): NoteSyncPlan {
  const previousById = new Map(previous.map((note) => [note.id, note] as const));
  const previousOrderById = new Map(
    previous.map((note, index) => [note.id, index] as const),
  );

  const creates: NoteCreateRow[] = [];
  const updates: NoteUpdateRow[] = [];
  const orderChanges: NoteOrderChange[] = [];

  next.forEach((note, order) => {
    const previousNote = previousById.get(note.id);
    if (!previousNote) {
      creates.push({ note, order });
      return;
    }

    const fields = changedContentFields(previousNote, note);
    if (Object.keys(fields).length > 0) {
      updates.push({ id: note.id, fields, order });
    }

    const previousOrder = previousOrderById.get(note.id);
    if (previousOrder !== undefined && previousOrder !== order) {
      orderChanges.push({ id: note.id, order });
    }
  });

  return { creates, updates, orderChanges };
}
