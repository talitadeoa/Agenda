import test from "node:test";
import assert from "node:assert/strict";

import {
  filterPages,
  sortPagesPinnedFirst,
} from "../app/features/pages/domain/filterPages.ts";
import {
  applyRealtimePageEvent,
  sanitizePagesCollection,
} from "../app/features/pages/store/pageSyncService.ts";
import { toDbPageRow, toPageFromRealtimeRow } from "../app/api/pages.ts";
import { sanitizePage } from "../app/shared/utils/validation.ts";
import { testGroup } from "./helpers/test.js";

const PAGE_A_ID = "11111111-1111-4111-8111-111111111111";
const PAGE_B_ID = "22222222-2222-4222-8222-222222222222";
const PAGE_C_ID = "33333333-3333-4333-8333-333333333333";

function page(overrides = {}) {
  return {
    id: PAGE_A_ID,
    title: "Página A",
    content: "",
    createdAt: "2026-02-26T10:00:00.000Z",
    updatedAt: "2026-02-26T10:05:00.000Z",
    pinned: false,
    ...overrides,
  };
}

testGroup("pages: sortPagesPinnedFirst keeps pinned pages first preserving relative order (+2)", [
  ["sortPagesPinnedFirst keeps pinned pages first preserving relative order", () => {
  const sorted = sortPagesPinnedFirst([
    page({ id: PAGE_A_ID, title: "A", pinned: false }),
    page({ id: PAGE_B_ID, title: "B", pinned: true }),
    page({ id: PAGE_C_ID, title: "C", pinned: true }),
  ]);

  assert.deepEqual(
    sorted.map((item) => item.id),
    [PAGE_B_ID, PAGE_C_ID, PAGE_A_ID],
  );
}],
  ["filterPages applies search before pinned-first ordering", () => {
  const filtered = filterPages(
    [
      page({ id: PAGE_A_ID, title: "Compras", pinned: false }),
      page({ id: PAGE_B_ID, title: "Compras fixas", pinned: true }),
      page({ id: PAGE_C_ID, title: "Ideias", pinned: true }),
    ],
    "compras",
  );

  assert.deepEqual(
    filtered.map((item) => item.id),
    [PAGE_B_ID, PAGE_A_ID],
  );
}],
  ["sanitizePage defaults pinned to false and preserves a boolean flag", () => {
  assert.equal(sanitizePage(page()).pinned, false);
  assert.equal(sanitizePage(page({ pinned: true })).pinned, true);
  assert.equal(sanitizePage(page({ pinned: "true" })).pinned, false);
}],
]);

test("toDbPageRow persists the pinned flag", () => {
  const db = toDbPageRow(page({ pinned: true }), "user-1");
  assert.equal(db.pinned, true);
});

function realtimeRow(overrides = {}) {
  return {
    id: PAGE_A_ID,
    title: "<strong>Página A</strong>",
    content: "Conteúdo",
    created_at: "2026-02-26T10:00:00.000Z",
    updated_at: "2026-02-26T10:05:00.000Z",
    user_id: "user-1",
    ...overrides,
  };
}

testGroup("pages: toPageFromRealtimeRow maps snake_case realtime row fields to domain page (+2)", [
  ["toPageFromRealtimeRow maps snake_case realtime row fields to domain page", () => {
  const page = toPageFromRealtimeRow(realtimeRow());

  assert.equal(page.id, PAGE_A_ID);
  assert.equal(page.title, "Página A");
  assert.equal(page.content, "Conteúdo");
  assert.equal(page.createdAt, "2026-02-26T10:00:00.000Z");
  assert.equal(page.updatedAt, "2026-02-26T10:05:00.000Z");
  assert.equal(page.user_id, "user-1");
  assert.equal(page.pinned, false);
  assert.equal(toPageFromRealtimeRow(realtimeRow({ pinned: true })).pinned, true);
}],
  ["sanitizePagesCollection sanitizes rows from list-based sources", () => {
  const pages = sanitizePagesCollection([
    { ...realtimeRow(), createdAt: "2026-02-26T10:00:00.000Z", updatedAt: "2026-02-26T10:05:00.000Z" },
    {
      id: PAGE_B_ID,
      title: "Página B",
      content: "",
      createdAt: "2026-02-26T11:00:00.000Z",
      updatedAt: "2026-02-26T11:05:00.000Z",
    },
  ]);

  assert.equal(pages.length, 2);
  assert.equal(pages[0].id, PAGE_A_ID);
  assert.equal(pages[1].id, PAGE_B_ID);
}],
  ["applyRealtimePageEvent handles INSERT, UPDATE and DELETE deterministically", () => {
  const base = [
    toPageFromRealtimeRow(realtimeRow()),
  ];

  const inserted = applyRealtimePageEvent(base, {
    eventType: "INSERT",
    new: realtimeRow({
      id: PAGE_B_ID,
      title: "Página B",
      created_at: "2026-02-26T11:00:00.000Z",
      updated_at: "2026-02-26T11:05:00.000Z",
    }),
  });
  assert.deepEqual(
    inserted.map((page) => page.id),
    [PAGE_B_ID, PAGE_A_ID],
  );

  const deduped = applyRealtimePageEvent(inserted, {
    eventType: "INSERT",
    new: realtimeRow({
      id: PAGE_B_ID,
      title: "Página B duplicada",
      created_at: "2026-02-26T11:00:00.000Z",
      updated_at: "2026-02-26T11:05:00.000Z",
    }),
  });
  assert.deepEqual(
    deduped.map((page) => page.id),
    [PAGE_B_ID, PAGE_A_ID],
  );

  const updated = applyRealtimePageEvent(deduped, {
    eventType: "UPDATE",
    new: realtimeRow({
      id: PAGE_A_ID,
      title: "Página A atualizada",
      created_at: "2026-02-26T10:00:00.000Z",
      updated_at: "2026-02-26T12:00:00.000Z",
    }),
  });
  assert.equal(
    updated.find((page) => page.id === PAGE_A_ID)?.title,
    "Página A atualizada",
  );

  const removed = applyRealtimePageEvent(updated, {
    eventType: "DELETE",
    old: { id: PAGE_A_ID },
  });
  assert.deepEqual(
    removed.map((page) => page.id),
    [PAGE_B_ID],
  );
}],
]);

test("applyRealtimePageEvent ignores unknown events and malformed payloads", () => {
  const base = [toPageFromRealtimeRow(realtimeRow())];

  assert.equal(
    applyRealtimePageEvent(base, { eventType: "TRUNCATE" }),
    base,
  );
  assert.equal(
    applyRealtimePageEvent(base, { eventType: "DELETE", old: {} }),
    base,
  );
});
