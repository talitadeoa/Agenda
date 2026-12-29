/**
 * Notes API
 *
 * Centralizes note persistence/query logic (remote + local) behind
 * persistence adapters and typed mapping helpers.
 */

import { createPersistenceAdapter } from "@api/persistence";
import type { DbInsert, DbRow, DbUpdate } from "@api/database.types";
import type { NoteBlock } from "@shared/types";
import { getLocalData, STORAGE_KEYS } from "@shared/utils/localStorageSync";
import { formatDateForURL } from "@shared/utils/dateUtils";
import { devLog, logError } from "@shared/utils/logger";
import { sanitizeNoteBlock } from "@shared/utils/validation";
import { sortPreviewNotesImportantFirst } from "@shared/utils/importance";

export type DbNoteRow = DbRow<"notes">;
export type DbNoteInsert = DbInsert<"notes">;
export type DbNoteUpdate = DbUpdate<"notes">;

export type CalendarPreviewItem = {
  id: string;
  text: string;
  isCheckbox: boolean;
  completed: boolean;
  routineId?: string;
};

export const notesPersistence = createPersistenceAdapter<NoteBlock, DbNoteRow>(
  "notes",
  STORAGE_KEYS.NOTES_PREFIX,
  {
    sanitizeLocal: sanitizeNoteBlock,
  },
);

function storageKeyForDate(date: string) {
  return STORAGE_KEYS.NOTES_PREFIX + date;
}

async function runRemote(
  label: string,
  operation: () => Promise<{ data: unknown; error: { message: string } | null }>,
): Promise<boolean> {
  const { error } = await operation();
  if (error) logError(label, error);
  return !error;
}

export function mapDbNoteToNoteBlock(row: Partial<DbNoteRow>): NoteBlock {
  return sanitizeNoteBlock({
    id: row.id,
    text: row.text ?? "",
    isCheckbox: !!row.is_checkbox,
    completed: !!row.completed,
    completedAt: row.completed_at ?? undefined,
    routineId: row.routine_id ?? undefined,
    parentId: row.parent_id ?? undefined,
    startTime: row.start_time ?? undefined,
    endTime: row.end_time ?? undefined,
    projectId: row.project_id ?? undefined,
    sourceId: row.source_id ?? undefined,
  });
}

export function toDbRow(
  note: NoteBlock,
  index: number,
  userId: string,
  date: string,
): DbNoteInsert {
  const safe = sanitizeNoteBlock(note);

  return {
    id: safe.id,
    user_id: userId,
    date,
    text: safe.text,
    is_checkbox: safe.isCheckbox,
    completed: safe.completed,
    completed_at: safe.completedAt ?? null,
    order: index,
    routine_id: safe.routineId ?? null,
    parent_id: safe.parentId ?? null,
    start_time: safe.startTime ?? null,
    end_time: safe.endTime ?? null,
    project_id: safe.projectId ?? null,
    source_id: safe.sourceId ?? null,
  };
}

export function toDbNoteContentUpdate(fields: Partial<NoteBlock>): DbNoteUpdate {
  const updates: DbNoteUpdate = {};
  if ("text" in fields) updates.text = fields.text ?? "";
  if ("isCheckbox" in fields) updates.is_checkbox = !!fields.isCheckbox;
  if ("parentId" in fields) updates.parent_id = fields.parentId ?? null;
  if ("startTime" in fields) updates.start_time = fields.startTime ?? null;
  if ("endTime" in fields) updates.end_time = fields.endTime ?? null;
  if ("routineId" in fields) updates.routine_id = fields.routineId ?? null;
  if ("projectId" in fields) updates.project_id = fields.projectId ?? null;
  if ("sourceId" in fields) updates.source_id = fields.sourceId ?? null;
  return updates;
}

export const remoteAdapter = {
  isAvailable(): boolean {
    return notesPersistence.isRemoteAvailable();
  },

  async load(userId: string, date: string): Promise<NoteBlock[]> {
    const { data, error } = await notesPersistence.remote.fetchByUser(userId, {
      filters: { date },
      orderBy: { column: "order", ascending: true },
    });

    if (error || !data) {
      logError("Error fetching notes:", error);
      return [];
    }

    return data.map((row) => mapDbNoteToNoteBlock(row));
  },

  async upsertMany(
    notes: NoteBlock[],
    userId: string,
    date: string,
  ): Promise<boolean> {
    if (notes.length === 0) return true;

    const rows = notes.map((note, idx) => toDbRow(note, idx, userId, date));
    return runRemote("Error upserting notes:", () =>
      notesPersistence.remote.upsertMany(rows),
    );
  },

  /**
   * Insere/atualiza notas novas com a posição que elas ocupam no dia inteiro
   * (a ordem não pode ser reindexada a partir do índice do subconjunto).
   */
  async upsertManyAt(
    entries: Array<{ note: NoteBlock; order: number }>,
    userId: string,
    date: string,
  ): Promise<boolean> {
    if (entries.length === 0) return true;

    const rows = entries.map(({ note, order }) =>
      toDbRow(note, order, userId, date),
    );
    return runRemote("Error upserting notes:", () =>
      notesPersistence.remote.upsertMany(rows),
    );
  },

  /**
   * Reindexa a ordem sem tocar no restante da linha: o upsert completo
   * reescreveria `completed`/`completed_at` com o estado em memória do cliente
   * e poderia desfazer conclusões feitas em outra aba/dispositivo.
   */
  updateOrders(
    changes: Array<{ id: string; order: number }>,
    userId: string,
    date: string,
  ): Promise<boolean> {
    if (changes.length === 0) return Promise.resolve(true);

    return runRemote("Error updating note orders:", () =>
      notesPersistence.remote.upsertMany(
        changes.map(({ id, order }) => ({
          id,
          user_id: userId,
          date,
          order,
        })),
      ),
    );
  },

  /** Atualiza só os campos de conteúdo da nota (nunca `completed`). */
  updateContent(
    noteId: string,
    userId: string,
    fields: Partial<NoteBlock>,
  ): Promise<boolean> {
    const updates = toDbNoteContentUpdate(fields);
    if (Object.keys(updates).length === 0) return Promise.resolve(true);

    return runRemote("Error updating note content:", () =>
      notesPersistence.remote.updateById(userId, noteId, updates),
    );
  },

  async insertOne(
    note: NoteBlock,
    index: number,
    userId: string,
    date: string,
  ): Promise<boolean> {
    devLog("Inserting note:", { id: note.id, date });
    const saved = await runRemote("Error adding note:", () =>
      notesPersistence.remote.insertOne(toDbRow(note, index, userId, date)),
    );
    if (saved) devLog("Note saved successfully:", note.id);
    return saved;
  },

  updateFields(
    noteId: string,
    userId: string,
    fields: DbNoteUpdate,
  ): Promise<boolean> {
    return runRemote("Error updating note:", () =>
      notesPersistence.remote.updateById(userId, noteId, fields),
    );
  },

  deleteOne(noteId: string, userId: string): Promise<boolean> {
    return runRemote("Error deleting note:", () =>
      notesPersistence.remote.deleteById(userId, noteId),
    );
  },

  /**
   * Agenda um bloco de tempo em qualquer dia (inclusive fora do dia aberto).
   * Mover entre colunas troca também a `date` da nota.
   */
  updateSchedule(
    noteId: string,
    userId: string,
    date: string,
    schedule: { startTime: string | null; endTime: string | null },
  ): Promise<boolean> {
    return runRemote("Error updating note schedule:", () =>
      notesPersistence.remote.updateById(userId, noteId, {
        date,
        start_time: schedule.startTime,
        end_time: schedule.endTime,
      }),
    );
  },

  deleteByRoutineId(routineId: string, userId: string): Promise<boolean> {
    // Apagar a rotina apaga todas as ocorrências dela, inclusive as de dias
    // passados: as estatísticas não devem guardar histórico de rotina inexistente.
    return runRemote("Error deleting notes by routine_id:", () =>
      notesPersistence.remote.deleteWhere({
        user_id: userId,
        routine_id: routineId,
      }),
    );
  },

  updateTextByRoutineId(
    routineId: string,
    userId: string,
    text: string,
    fromDate = formatDateForURL(new Date()),
  ): Promise<boolean> {
    // Só atualiza a partir de hoje (inclusive). O passado preserva o texto
    // original que tinha no dia.
    return runRemote("Error updating notes text by routine_id:", () =>
      notesPersistence.remote.updateWhere(
        {
          user_id: userId,
          routine_id: routineId,
          parent_id: null,
        },
        { text },
        { column: "date", start: fromDate },
      ),
    );
  },
};

export async function fetchNoteIndicatorTextsByRange(
  userId: string,
  startDate: string,
  endDate: string,
): Promise<Record<string, string[]>> {
  const { data, error } = await notesPersistence.remote.selectRange(
    "date, text, routine_id",
    { user_id: userId },
    { column: "date", start: startDate, end: endDate },
  );

  if (error || !data) {
    logError("Error loading note indicators:", error);
    return {};
  }

  const result: Record<string, string[]> = {};

  for (const row of data) {
    if (row.routine_id) continue;
    const text = (row.text ?? "").trim().toLowerCase();
    if (!text) continue;
    if (!result[row.date]) result[row.date] = [];
    result[row.date].push(text);
  }

  return result;
}

export async function fetchNotesByIds(
  userId: string,
  ids: string[],
): Promise<Record<string, NoteBlock>> {
  const uniqueIds = Array.from(new Set(ids));
  if (uniqueIds.length === 0) return {};

  const { data, error } = await notesPersistence.remote.query<DbNoteRow[]>(
    async (tableRef) => {
      const response = await tableRef
        .select("id,date,text,is_checkbox,completed,completed_at,routine_id,parent_id,order,project_id,source_id")
        .eq("user_id", userId)
        .in("id", uniqueIds);

      return {
        data: (response.data ?? null) as DbNoteRow[] | null,
        error: response.error,
      };
    },
  );

  if (error || !data) {
    logError("Error loading notes by id:", error);
    return {};
  }

  const result: Record<string, NoteBlock> = {};
  for (const row of data) {
    if (row.routine_id) continue;
    result[row.id] = mapDbNoteToNoteBlock(row);
  }
  return result;
}

export async function fetchRoutineNotesByRange(
  userId: string,
  startDate: string,
  endDate: string,
): Promise<Record<string, NoteBlock[]>> {
  const { data, error } = await notesPersistence.remote.selectRange(
    "id, date, text, is_checkbox, completed, completed_at, routine_id, parent_id, order, project_id, source_id",
    { user_id: userId },
    { column: "date", start: startDate, end: endDate },
    (query) =>
      query
        .not("routine_id", "is", null)
        .order("order", { ascending: true }),
  );

  if (error || !data) {
    logError("Error loading routine notes:", error);
    return {};
  }

  const result: Record<string, NoteBlock[]> = {};
  for (const row of data) {
    const dateStr = String(row.date || "");
    if (!dateStr) continue;
    if (!result[dateStr]) result[dateStr] = [];
    result[dateStr].push(mapDbNoteToNoteBlock(row));
  }
  return result;
}

export async function fetchLunarNotesByRange(
  userId: string,
  startDate: string,
  endDate: string,
  includeRoutines = false,
): Promise<Record<string, NoteBlock[]>> {
  const { data, error } = await notesPersistence.remote.selectRange(
    "id, date, text, is_checkbox, completed, completed_at, routine_id, parent_id, order, start_time, end_time, project_id, source_id",
    { user_id: userId },
    { column: "date", start: startDate, end: endDate },
    (query) => query.order("order", { ascending: true }),
  );

  if (error || !data) {
    logError("Error loading lunar notes:", error);
    return {};
  }

  const result: Record<string, NoteBlock[]> = {};
  for (const row of data) {
    if (row.routine_id && !includeRoutines) continue;
    const text = (row.text ?? "").trim();
    if (!text) continue;

    const note = mapDbNoteToNoteBlock(row);
    if (!result[row.date]) result[row.date] = [];
    result[row.date].push(note);
  }

  return result;
}

export async function fetchCalendarPreviewByDates(
  userId: string,
  dateStrings: string[],
  includeRoutines = false,
): Promise<Record<string, CalendarPreviewItem[]>> {
  const uniqueDates = Array.from(new Set(dateStrings));
  if (uniqueDates.length === 0) return {};

  const { data, error } = await notesPersistence.remote.query<DbNoteRow[]>(
    async (tableRef) => {
      const base = tableRef
        .select("id,date,text,is_checkbox,completed,order,routine_id,parent_id")
        .eq("user_id", userId)
        .in("date", uniqueDates)
        .not("text", "is", null)
        .neq("text", "");
      const filtered = includeRoutines ? base : base.is("routine_id", null);
      const response = await filtered.order("order", { ascending: true });

      return {
        data: (response.data ?? null) as DbNoteRow[] | null,
        error: response.error,
      };
    },
  );

  if (error || !data) {
    logError("Error loading calendar previews:", error);
    return {};
  }

  const grouped: Record<string, CalendarPreviewItem[]> = {};
  for (const dateStr of uniqueDates) {
    grouped[dateStr] = [];
  }

  for (const row of data) {
    const dateStr = String(row.date || "");
    const text = String(row.text || "").trim();
    if (!dateStr || !text) continue;
    if (row.parent_id) continue;
    if (!grouped[dateStr]) grouped[dateStr] = [];

    grouped[dateStr].push({
      id: String(row.id),
      text,
      isCheckbox: !!row.is_checkbox,
      completed: !!row.completed,
      routineId: row.routine_id ?? undefined,
    });
  }

  for (const dateStr of Object.keys(grouped)) {
    grouped[dateStr] = sortPreviewNotesImportantFirst(grouped[dateStr]);
  }

  return grouped;
}

export interface ProjectScheduledNote extends NoteBlock {
  date: string;
}

const PROJECT_NOTE_COLUMNS =
  "id,date,text,is_checkbox,completed,completed_at,routine_id,parent_id,order,project_id,source_id";

function mapProjectNoteRow(row: Partial<DbNoteRow>): ProjectScheduledNote {
  return {
    ...mapDbNoteToNoteBlock(row),
    date: String(row.date ?? ""),
  };
}

/** Notas agendadas de um projeto (pais com `sourceId` + subtarefas filhas). */
export async function fetchProjectScheduledNotes(
  userId: string,
  projectId: string,
): Promise<ProjectScheduledNote[]> {
  const { data, error } = await notesPersistence.remote.query<DbNoteRow[]>(
    async (tableRef) => {
      const response = await tableRef
        .select(PROJECT_NOTE_COLUMNS)
        .eq("user_id", userId)
        .eq("project_id", projectId);
      return {
        data: (response.data ?? null) as DbNoteRow[] | null,
        error: response.error,
      };
    },
  );

  if (error || !data) {
    logError("Error loading project notes:", error);
    return [];
  }

  const notes = data
    .map((row) => mapProjectNoteRow(row))
    .filter((note) => note.date.length > 0);
  const parentIds = notes
    .filter((note) => note.sourceId && !note.parentId)
    .map((note) => note.id);

  if (parentIds.length === 0) return notes;

  const { data: children, error: childrenError } =
    await notesPersistence.remote.query<DbNoteRow[]>(async (tableRef) => {
      const response = await tableRef
        .select(PROJECT_NOTE_COLUMNS)
        .eq("user_id", userId)
        .in("parent_id", parentIds);
      return {
        data: (response.data ?? null) as DbNoteRow[] | null,
        error: response.error,
      };
    });

  if (!childrenError && children) {
    const seen = new Set(notes.map((note) => note.id));
    for (const row of children) {
      const child = mapProjectNoteRow(row);
      if (!child.date || seen.has(child.id)) continue;
      notes.push(child);
      seen.add(child.id);
    }
  }

  return notes;
}

export function loadLocalProjectScheduledNotes(
  projectId: string,
): ProjectScheduledNote[] {
  const all: ProjectScheduledNote[] = [];
  forAllLocalNoteKeys((dateStr, key) => {
    for (const note of notesPersistence.local.load(key)) {
      all.push({ ...note, date: dateStr });
    }
  });

  const parents = all.filter(
    (note) =>
      note.projectId === projectId && note.sourceId && !note.parentId,
  );
  const parentIds = new Set(parents.map((note) => note.id));
  const children = all.filter(
    (note) => note.parentId && parentIds.has(note.parentId),
  );
  return [...parents, ...children];
}

export async function insertScheduledProjectNote(
  userId: string | null | undefined,
  date: string,
  note: NoteBlock,
): Promise<boolean> {
  const safe = sanitizeNoteBlock(note);

  if (userId && notesPersistence.isRemoteAvailable()) {
    const existing = await notesPersistence.remote.fetchByUser(userId, {
      filters: { date },
      orderBy: { column: "order", ascending: true },
    });
    const index = existing.data?.length ?? 0;
    const { error } = await notesPersistence.remote.insertOne(
      toDbRow(safe, index, userId, date),
    );
    if (error) {
      logError("Error scheduling project note:", error);
      return false;
    }
    return true;
  }

  localAdapter.save(date, [...localAdapter.load(date), safe]);
  return true;
}

export async function moveScheduledProjectNote(
  userId: string | null | undefined,
  noteId: string,
  fromDate: string,
  toDate: string,
): Promise<boolean> {
  if (fromDate === toDate) return true;

  if (userId && notesPersistence.isRemoteAvailable()) {
    return runRemote("Error moving scheduled project note:", () =>
      notesPersistence.remote.updateById(userId, noteId, { date: toDate }),
    );
  }

  const from = localAdapter.load(fromDate);
  const note = from.find((item) => item.id === noteId);
  if (!note) return false;
  localAdapter.save(
    fromDate,
    from.filter((item) => item.id !== noteId),
  );
  localAdapter.save(toDate, [...localAdapter.load(toDate), note]);
  return true;
}

export async function deleteScheduledProjectNote(
  userId: string | null | undefined,
  date: string,
  noteId: string,
): Promise<boolean> {
  if (userId && notesPersistence.isRemoteAvailable()) {
    return remoteAdapter.deleteOne(noteId, userId);
  }
  localAdapter.save(
    date,
    localAdapter.load(date).filter((note) => note.id !== noteId),
  );
  return true;
}

export async function updateScheduledProjectNote(
  userId: string | null | undefined,
  date: string,
  noteId: string,
  updates: { text?: string; completed?: boolean; completedAt?: string },
): Promise<boolean> {
  if (userId && notesPersistence.isRemoteAvailable()) {
    const fields: DbNoteUpdate = {};
    if (updates.text !== undefined) fields.text = updates.text;
    if (updates.completed !== undefined) {
      fields.completed = updates.completed;
      fields.completed_at = updates.completed
        ? (updates.completedAt ?? new Date().toISOString())
        : null;
    }
    return runRemote("Error updating scheduled project note:", () =>
      notesPersistence.remote.updateById(userId, noteId, fields),
    );
  }

  const notes = localAdapter.load(date);
  let found = false;
  const next = notes.map((note) => {
    if (note.id !== noteId) return note;
    found = true;
    const { completedAt: previousCompletedAt, ...rest } = note;
    const completed =
      updates.completed !== undefined ? updates.completed : note.completed;
    return sanitizeNoteBlock({
      ...rest,
      ...(updates.text !== undefined ? { text: updates.text } : {}),
      completed,
      ...(completed
        ? { completedAt: updates.completedAt ?? previousCompletedAt }
        : {}),
    });
  });
  if (found) localAdapter.save(date, next);
  return found;
}

export const localAdapter = {
  load(date: string): NoteBlock[] {
    return notesPersistence.local.load(storageKeyForDate(date));
  },

  save(date: string, notes: NoteBlock[]): void {
    notesPersistence.local.save(notes, storageKeyForDate(date));
  },

  deleteByRoutineId(routineId: string): void {
    if (typeof window === "undefined") return;

    forAllLocalNoteKeys((_dateStr, key) => {
      const notes = notesPersistence.local.load(key);
      const filtered = notes.filter((note) => note.routineId !== routineId);
      if (filtered.length !== notes.length) {
        notesPersistence.local.save(filtered, key);
      }
    });
  },

  updateTextByRoutineId(
    routineId: string,
    text: string,
    fromDate = formatDateForURL(new Date()),
  ): void {
    if (typeof window === "undefined") return;

    forLocalNoteKeys(fromDate, (_dateStr, key) => {
      const notes = getLocalData<NoteBlock>(key).map((note) =>
        sanitizeNoteBlock(note),
      );
      let changed = false;

      const updated = notes.map((note) => {
        if (note.routineId === routineId && !note.parentId) {
          changed = true;
          return { ...note, text };
        }
        return note;
      });

      if (changed) {
        notesPersistence.local.save(updated, key);
      }
    });
  },
};

/**
 * Só afeta chaves cuja data (sufixo após o prefixo) seja >= fromDate. Dias
 * passados mantêm as ocorrências já geradas, sem alteração.
 */
function forLocalNoteKeys(
  fromDate: string,
  visit: (dateStr: string, key: string) => void,
): void {
  forAllLocalNoteKeys((dateStr, key) => {
    if (dateStr < fromDate) return;
    visit(dateStr, key);
  });
}

function forAllLocalNoteKeys(
  visit: (dateStr: string, key: string) => void,
): void {
  if (typeof window === "undefined") return;
  for (const key of Object.keys(localStorage)) {
    if (!key.startsWith(STORAGE_KEYS.NOTES_PREFIX)) continue;
    visit(key.slice(STORAGE_KEYS.NOTES_PREFIX.length), key);
  }
}

export function getLocalVisibleNotesByDate(
  date: string,
  includeRoutines = false,
): NoteBlock[] {
  return localAdapter
    .load(date)
    .filter(
      (note) =>
        (includeRoutines || !note.routineId) && note.text.trim().length > 0,
    );
}
