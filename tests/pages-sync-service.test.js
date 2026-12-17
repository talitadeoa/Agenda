import test from "node:test";
import assert from "node:assert/strict";

import {
  applyRealtimePageEvent,
  sanitizePagesCollection,
} from "../app/features/pages/store/pageSyncService.ts";
import { toPageFromRealtimeRow } from "../app/api/pages.ts";

const PAGE_A_ID = "11111111-1111-4111-8111-111111111111";
const PAGE_B_ID = "22222222-2222-4222-8222-222222222222";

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

test("toPageFromRealtimeRow maps snake_case realtime row fields to domain page", () => {
  const page = toPageFromRealtimeRow(realtimeRow());

  assert.equal(page.id, PAGE_A_ID);
  assert.equal(page.title, "Página A");
  assert.equal(page.content, "Conteúdo");
  assert.equal(page.createdAt, "2026-02-26T10:00:00.000Z");
  assert.equal(page.updatedAt, "2026-02-26T10:05:00.000Z");
  assert.equal(page.user_id, "user-1");
  assert.equal(page.pinned, false);
  assert.equal(toPageFromRealtimeRow(realtimeRow({ pinned: true })).pinned, true);
});

test("sanitizePagesCollection sanitizes rows from list-based sources", () => {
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
});

test("applyRealtimePageEvent handles INSERT, UPDATE and DELETE deterministically", () => {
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
});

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

