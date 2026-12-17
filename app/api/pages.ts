import { createPersistenceAdapter } from "@api/persistence";
import type { DbInsert, DbRow, DbUpdate } from "@api/database.types";
import type { Page } from "@shared/types";
import { STORAGE_KEYS } from "@shared/utils/localStorageSync";
import { sanitizePage } from "@shared/utils/validation";

export type DbPageRow = DbRow<"pages">;
export type DbPageInsert = DbInsert<"pages">;
export type DbPageUpdate = DbUpdate<"pages">;

export const pagesPersistence = createPersistenceAdapter<Page, DbPageRow>(
  "pages",
  STORAGE_KEYS.PAGES,
  {
    sanitizeLocal: sanitizePage,
  },
);

function mapDbPageRow(row: Partial<DbPageRow>): Page {
  return sanitizePage({
    id: row.id,
    user_id: row.user_id,
    title: row.title,
    content: row.content ?? undefined,
    pinned: row.pinned === true,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  });
}

function asOptionalString(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

export function toPageFromRealtimeRow(pageRow: Record<string, unknown>): Page {
  return sanitizePage({
    id: asOptionalString(pageRow.id),
    title: asOptionalString(pageRow.title),
    content: asOptionalString(pageRow.content),
    pinned: pageRow.pinned === true,
    createdAt: asOptionalString(pageRow.created_at),
    updatedAt: asOptionalString(pageRow.updated_at),
    user_id: asOptionalString(pageRow.user_id),
  });
}

export function toDbPageRow(page: Page, userId: string): DbPageInsert {
  const safe = sanitizePage({
    ...page,
    user_id: userId,
  });

  return {
    id: safe.id,
    user_id: userId,
    title: safe.title,
    content: safe.content,
    pinned: safe.pinned,
    created_at: safe.createdAt,
    updated_at: safe.updatedAt,
  };
}

export function loadLocalPages(): Page[] {
  return pagesPersistence.local.load();
}

export function saveLocalPages(pages: Page[]): void {
  pagesPersistence.local.save(pages);
}

export async function fetchPagesByUser(userId: string) {
  const { data, error } = await pagesPersistence.remote.fetchByUser(userId, {
    orderBy: { column: "updated_at", ascending: false },
  });

  return {
    data: data ? data.map((row) => mapDbPageRow(row)) : null,
    error,
  };
}

export async function insertPage(row: {
  title: string;
  content: string;
  pinned?: boolean;
  user_id: string;
}) {
  const safeTitle = String(row.title ?? "").trim() || "Nova Página";
  const safeContent = String(row.content ?? "");
  const safePinned = row.pinned === true;

  const { data, error } = await pagesPersistence.remote.insertOne(
    {
      title: safeTitle,
      content: safeContent,
      pinned: safePinned,
      user_id: row.user_id,
    },
    { select: "single" },
  );

  return {
    data: data ? mapDbPageRow(data) : null,
    error,
  };
}

type PageDbUpdateFields = "title" | "content" | "pinned" | "updated_at";

export async function updatePageById(
  userId: string,
  pageId: string,
  updates: Pick<DbPageUpdate, PageDbUpdateFields>,
) {
  const safeUpdates: Pick<DbPageUpdate, PageDbUpdateFields> = {};
  if (updates.title !== undefined) safeUpdates.title = String(updates.title);
  if (updates.content !== undefined) safeUpdates.content = String(updates.content);
  if (updates.pinned !== undefined) safeUpdates.pinned = updates.pinned === true;
  if (updates.updated_at !== undefined) safeUpdates.updated_at = String(updates.updated_at);

  return pagesPersistence.remote.updateById(userId, pageId, safeUpdates);
}

export async function deletePageById(userId: string, pageId: string) {
  return pagesPersistence.remote.deleteById(userId, pageId);
}
