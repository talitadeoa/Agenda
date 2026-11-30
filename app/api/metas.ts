import { createPersistenceAdapter } from "@api/persistence";
import type { DbInsert, DbRow } from "@api/database.types";
import type { Meta, MetaPeriod } from "@shared/types";
import { STORAGE_KEYS } from "@shared/utils/localStorageSync";
import { sanitizeMeta } from "@shared/utils/validation";

export type DbMetaRow = DbRow<"metas">;
export type DbMetaInsert = DbInsert<"metas">;

export const metasPersistence = createPersistenceAdapter<Meta, DbMetaRow>(
  "metas",
  STORAGE_KEYS.METAS,
  {
    sanitizeLocal: sanitizeMeta,
  },
);

export function mapDbMetaRow(row: Partial<DbMetaRow>): Meta {
  const rawPeriod = row.period;
  const period = rawPeriod as MetaPeriod | undefined;
  const createdAt = row.created_at
    ? String(row.created_at).slice(0, 10)
    : undefined;
  // Metas antigas de período fixo não têm início gravado; created_at é o
  // ponto de partida fiel da janela.
  const startsWindow =
    period !== "custom" &&
    period !== "forever" &&
    rawPeriod !== "quarter" &&
    rawPeriod !== "semester";

  const rawMonths = (row as Record<string, unknown>).months;
  const months = Array.isArray(rawMonths)
    ? rawMonths.filter((month): month is number => typeof month === "number")
    : undefined;

  return sanitizeMeta({
    id: row.id,
    text: row.text,
    period,
    startDate: row.start_date ?? (startsWindow ? createdAt : undefined),
    endDate: row.end_date ?? undefined,
    months,
    texture: row.texture ?? undefined,
    active: row.active ?? undefined,
    order: typeof row.order === "number" ? row.order : undefined,
  });
}

export function toDbMetaRow(
  meta: Meta,
  userId: string,
  fallbackOrder: number = meta.order ?? 0,
): DbMetaInsert {
  const safe = sanitizeMeta(meta);
  return {
    id: safe.id,
    user_id: userId,
    text: safe.text,
    period: safe.period,
    start_date: safe.startDate ?? null,
    end_date: safe.endDate ?? null,
    months: safe.months ?? null,
    texture: safe.texture,
    active: safe.active,
    order: safe.order ?? fallbackOrder,
  };
}

export function loadLocalMetas(): Meta[] {
  return metasPersistence.local.load();
}

export async function fetchMetasByUser(userId: string) {
  const { data, error } = await metasPersistence.remote.fetchByUser(userId, {
    orderBy: { column: "created_at", ascending: true },
  });

  return {
    data: data ? data.map((row) => mapDbMetaRow(row)) : null,
    error,
  };
}

export async function insertMeta(row: {
  user_id: string;
  text: string;
  period: MetaPeriod;
  start_date?: string | null;
  end_date?: string | null;
  months?: number[];
  texture: string;
  active: boolean;
  order?: number;
}) {
  const parsedMeta = sanitizeMeta({
    text: row.text,
    period: row.period,
    startDate: row.start_date ?? undefined,
    endDate: row.end_date ?? undefined,
    months: row.months,
    texture: row.texture,
    active: row.active,
  });

  const baseRow: Partial<DbMetaRow> = {
    user_id: row.user_id,
    text: parsedMeta.text,
    period: parsedMeta.period,
    start_date: parsedMeta.startDate ?? null,
    end_date: parsedMeta.endDate ?? null,
    months: parsedMeta.months ?? null,
    texture: parsedMeta.texture,
    active: parsedMeta.active,
  };

  let { data, error } = await metasPersistence.remote.insertOne(
    { ...baseRow, order: row.order ?? 0 },
    { select: "single" },
  );

  // Fallback while the metas "months" migration has not been applied.
  if (error && /\bmonths\b/i.test(error.message)) {
    const { months: _months, ...legacyRow } = baseRow as Partial<DbMetaRow> & { months?: unknown };
    const retry = await metasPersistence.remote.insertOne(
      { ...legacyRow, order: row.order ?? 0 },
      { select: "single" },
    );
    data = retry.data;
    error = retry.error;
  }

  return {
    data: data ? mapDbMetaRow(data) : null,
    error,
  };
}

export async function updateMetaById(
  userId: string,
  metaId: string,
  meta: Meta,
) {
  const safe = sanitizeMeta(meta);
  const payload = {
    text: safe.text,
    period: safe.period,
    start_date: safe.startDate ?? null,
    end_date: safe.endDate ?? null,
    months: safe.months ?? null,
    texture: safe.texture,
    active: safe.active,
  };

  const { error } = await metasPersistence.remote.updateById(userId, metaId, payload);
  if (error && /\bmonths\b/i.test(error.message)) {
    const { months: _months, ...legacyPayload } = payload;
    return metasPersistence.remote.updateById(userId, metaId, legacyPayload);
  }
  return { error };
}

export async function deleteMetaById(userId: string, metaId: string) {
  return metasPersistence.remote.deleteById(userId, metaId);
}

export async function updateMetaOrders(
  userId: string,
  orders: { id: string; order: number }[],
) {
  return metasPersistence.remote.upsertMany(
    orders.map(({ id, order }) => ({ id, user_id: userId, order })),
  );
}
