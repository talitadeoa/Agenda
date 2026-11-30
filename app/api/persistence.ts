import { supabase } from "@api/client";
import type { DbTableName } from "@api/database.types";
import { getLocalData, setLocalData } from "@shared/utils/localStorageSync";

export interface PersistenceError {
  message: string;
}

export interface PersistenceResult<T> {
  data: T | null;
  error: PersistenceError | null;
}

type FilterValue = string | number | boolean | null | undefined;
type Filters = Record<string, FilterValue>;

interface FilterableQuery {
  eq(column: string, value: unknown): unknown;
  is(column: string, value: null): unknown;
  gte(column: string, value: string): unknown;
  lte(column: string, value: string): unknown;
}

interface OrderableQuery {
  order(column: string, options: { ascending: boolean }): unknown;
}

interface TableQueryRef extends PromiseLike<{ data: unknown; error: unknown }> {
  select(columns: string): TableQueryRef;
  eq(column: string, value: unknown): TableQueryRef;
  gte(column: string, value: string): TableQueryRef;
  lte(column: string, value: string): TableQueryRef;
  order(column: string, options: { ascending: boolean }): TableQueryRef;
  in(column: string, values: unknown[]): TableQueryRef;
  not(column: string, operator: string, value: unknown): TableQueryRef;
  neq(column: string, value: unknown): TableQueryRef;
  is(column: string, value: unknown): TableQueryRef;
}

type QueryResult<TData> = Promise<{
  data: TData | null;
  error: unknown;
}>;

function asFilterableQuery(query: unknown): FilterableQuery {
  return query as FilterableQuery;
}

function asOrderableQuery(query: unknown): OrderableQuery {
  return query as OrderableQuery;
}

function asQueryResult<TData>(query: unknown): QueryResult<TData> {
  return query as QueryResult<TData>;
}

interface FetchByUserOptions {
  filters?: Filters;
  orderBy?: {
    column: string;
    ascending?: boolean;
  };
}

interface InsertOneOptions {
  select?: "none" | "single" | "many";
}

interface UpsertManyOptions {
  /** Colunas do índice único usado no `on conflict` (ex.: "user_id,date"). */
  onConflict?: string;
}

interface CreatePersistenceAdapterOptions<TLocal> {
  userIdColumn?: string;
  idColumn?: string;
  sanitizeLocal?: (item: TLocal) => TLocal;
}

const SUPABASE_NOT_INITIALIZED_ERROR: PersistenceError = {
  message: "Supabase is not initialized",
};

function toPersistenceError(error: unknown): PersistenceError {
  if (typeof error === "object" && error !== null && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message.trim().length > 0) {
      return { message };
    }
  }
  if (typeof error === "string" && error.trim().length > 0) {
    return { message: error };
  }
  return { message: "Unknown persistence error" };
}

function withFilters(
  query: unknown,
  filters?: Filters,
): unknown {
  if (!filters) return query;

  let nextQuery = query;
  for (const [column, value] of Object.entries(filters)) {
    if (value === undefined) continue;
    if (value === null) {
      nextQuery = asFilterableQuery(nextQuery).is(column, null);
    } else {
      nextQuery = asFilterableQuery(nextQuery).eq(column, value);
    }
  }
  return nextQuery;
}

export function createPersistenceAdapter<
  TLocal,
  TDbRow extends Record<string, unknown>,
>(
  table: DbTableName,
  localKey: string,
  options: CreatePersistenceAdapterOptions<TLocal> = {},
) {
  const userIdColumn = options.userIdColumn ?? "user_id";
  const idColumn = options.idColumn ?? "id";
  const sanitizeLocal = options.sanitizeLocal;

  function notInitialized<T>(): PersistenceResult<T> {
    return {
      data: null,
      error: SUPABASE_NOT_INITIALIZED_ERROR,
    };
  }

  return {
    isRemoteAvailable() {
      return !!supabase;
    },

    remote: {
      async query<TResult>(
        run: (tableRef: TableQueryRef) => Promise<{ data: TResult | null; error: unknown }>,
      ): Promise<PersistenceResult<TResult>> {
        if (!supabase) return notInitialized<TResult>();

        try {
          const { data, error } = await run(
            supabase.from(table) as unknown as TableQueryRef,
          );
          if (error) {
            return { data: null, error: toPersistenceError(error) };
          }
          return { data: (data ?? null) as TResult | null, error: null };
        } catch (error) {
          return { data: null, error: toPersistenceError(error) };
        }
      },

      async fetchByUser(
        userId: string,
        fetchOptions: FetchByUserOptions = {},
      ): Promise<PersistenceResult<TDbRow[]>> {
        if (!supabase) return notInitialized<TDbRow[]>();

        let query: unknown = supabase.from(table).select("*");
        query = asFilterableQuery(query).eq(userIdColumn, userId);

        query = withFilters(query, fetchOptions.filters);

        if (fetchOptions.orderBy) {
          query = asOrderableQuery(query).order(fetchOptions.orderBy.column, {
            ascending: fetchOptions.orderBy.ascending ?? true,
          });
        }

        const { data, error } = await asQueryResult<TDbRow[]>(query);
        if (error) {
          return { data: null, error: toPersistenceError(error) };
        }

        return {
          data: ((data ?? []) as unknown) as TDbRow[],
          error: null,
        };
      },

      async selectRange(
        columns: string,
        filters: Filters,
        range: { column: string; start: string; end: string },
        extra?: (query: TableQueryRef) => TableQueryRef,
      ): Promise<PersistenceResult<TDbRow[]>> {
        if (!supabase) return notInitialized<TDbRow[]>();

        let query: unknown = supabase.from(table).select(columns);
        query = withFilters(query, filters);
        query = asFilterableQuery(query).gte(range.column, range.start);
        query = asFilterableQuery(query).lte(range.column, range.end);
        if (extra) query = extra(query as unknown as TableQueryRef);

        const { data, error } = await asQueryResult<TDbRow[]>(query);
        if (error) {
          return { data: null, error: toPersistenceError(error) };
        }
        return {
          data: ((data ?? []) as unknown) as TDbRow[],
          error: null,
        };
      },

      async insertOne(
        row: Partial<TDbRow>,
        insertOptions: InsertOneOptions = {},
      ): Promise<PersistenceResult<TDbRow>> {
        if (!supabase) return notInitialized<TDbRow>();

        const selectMode = insertOptions.select ?? "none";
        const query = supabase.from(table).insert([row] as unknown as never[]);

        if (selectMode === "single") {
          const selectQuery = (
            query as unknown as {
              select: () => {
                single: () => Promise<{ data: TDbRow | null; error: unknown }>;
              };
            }
          ).select();

          const { data, error } = await selectQuery.single();
          if (error) {
            return { data: null, error: toPersistenceError(error) };
          }
          return { data: (data as TDbRow) ?? null, error: null };
        }

        if (selectMode === "many") {
          const { data, error } = await (
            query as unknown as {
              select: () => Promise<{ data: TDbRow[] | null; error: unknown }>;
            }
          ).select();

          if (error) {
            return { data: null, error: toPersistenceError(error) };
          }
          const first = Array.isArray(data) && data.length > 0 ? data[0] : null;
          return {
            data: (first as TDbRow | null) ?? null,
            error: null,
          };
        }

        const { error } = await asQueryResult<null>(query);
        if (error) {
          return { data: null, error: toPersistenceError(error) };
        }
        return { data: null, error: null };
      },

      async upsertMany(
        rows: Partial<TDbRow>[],
        options: UpsertManyOptions = {},
      ): Promise<PersistenceResult<null>> {
        if (!supabase) return notInitialized<null>();

        const conflict = options.onConflict;
        const { error } = await (
          (conflict
            ? supabase.from(table).upsert(rows as unknown as never[], {
                onConflict: conflict,
              })
            : supabase.from(table).upsert(rows as unknown as never[])) as unknown as Promise<{
            error: unknown;
          }>
        );
        if (error) {
          return { data: null, error: toPersistenceError(error) };
        }

        return { data: null, error: null };
      },

      async updateById(
        userId: string,
        id: string,
        updates: Partial<TDbRow>,
      ): Promise<PersistenceResult<null>> {
        if (!supabase) return notInitialized<null>();

        let query: unknown = supabase
          .from(table)
          .update(updates as unknown as never);
        query = asFilterableQuery(query).eq(idColumn, id);
        query = asFilterableQuery(query).eq(userIdColumn, userId);
        const { error } = await asQueryResult<null>(query);

        if (error) {
          return { data: null, error: toPersistenceError(error) };
        }

        return { data: null, error: null };
      },

      async deleteById(
        userId: string,
        id: string,
      ): Promise<PersistenceResult<null>> {
        if (!supabase) return notInitialized<null>();

        let query: unknown = supabase.from(table).delete();
        query = asFilterableQuery(query).eq(idColumn, id);
        query = asFilterableQuery(query).eq(userIdColumn, userId);
        const { error } = await asQueryResult<null>(query);

        if (error) {
          return { data: null, error: toPersistenceError(error) };
        }

        return { data: null, error: null };
      },

      async updateWhere(
        filters: Filters,
        updates: Partial<TDbRow>,
        range?: { column: string; start?: string; end?: string },
      ): Promise<PersistenceResult<null>> {
        if (!supabase) return notInitialized<null>();

        let query: unknown = supabase
          .from(table)
          .update(updates as unknown as never);
        query = withFilters(query, filters);
        if (range?.start) {
          query = asFilterableQuery(query).gte(range.column, range.start);
        }
        if (range?.end) {
          query = asFilterableQuery(query).lte(range.column, range.end);
        }
        const { error } = await asQueryResult<null>(query);

        if (error) {
          return { data: null, error: toPersistenceError(error) };
        }

        return { data: null, error: null };
      },

      async deleteWhere(
        filters: Filters,
        range?: { column: string; start?: string; end?: string },
      ): Promise<PersistenceResult<null>> {
        if (!supabase) return notInitialized<null>();

        let query: unknown = supabase.from(table).delete();
        query = withFilters(query, filters);
        if (range?.start) {
          query = asFilterableQuery(query).gte(range.column, range.start);
        }
        if (range?.end) {
          query = asFilterableQuery(query).lte(range.column, range.end);
        }
        const { error } = await asQueryResult<null>(query);

        if (error) {
          return { data: null, error: toPersistenceError(error) };
        }

        return { data: null, error: null };
      },
    },

    local: {
      load(key: string = localKey): TLocal[] {
        const items = getLocalData<TLocal>(key);
        if (!sanitizeLocal) return items;
        return items.map((item) => sanitizeLocal(item));
      },

      save(items: TLocal[], key: string = localKey): void {
        const safeItems = sanitizeLocal
          ? items.map((item) => sanitizeLocal(item))
          : items;
        setLocalData(key, safeItems);
      },
    },
  };
}
