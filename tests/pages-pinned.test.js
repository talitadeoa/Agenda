import test from "node:test";
import assert from "node:assert/strict";

import {
  filterPages,
  sortPagesPinnedFirst,
} from "../app/features/pages/domain/filterPages.ts";
import { toPageFromRealtimeRow } from "../app/features/pages/store/pageSyncService.ts";
import { toDbPageRow } from "../app/api/pages.ts";
import { sanitizePage } from "../app/shared/utils/validation.ts";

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

test("sortPagesPinnedFirst keeps pinned pages first preserving relative order", () => {
  const sorted = sortPagesPinnedFirst([
    page({ id: PAGE_A_ID, title: "A", pinned: false }),
    page({ id: PAGE_B_ID, title: "B", pinned: true }),
    page({ id: PAGE_C_ID, title: "C", pinned: true }),
  ]);

  assert.deepEqual(
    sorted.map((item) => item.id),
    [PAGE_B_ID, PAGE_C_ID, PAGE_A_ID],
  );
});

test("filterPages applies search before pinned-first ordering", () => {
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
});

test("sanitizePage defaults pinned to false and preserves a boolean flag", () => {
  assert.equal(sanitizePage(page()).pinned, false);
  assert.equal(sanitizePage(page({ pinned: true })).pinned, true);
  assert.equal(sanitizePage(page({ pinned: "true" })).pinned, false);
});

test("toPageFromRealtimeRow maps the pinned column from the database", () => {
  assert.equal(
    toPageFromRealtimeRow({ id: PAGE_A_ID, pinned: true }).pinned,
    true,
  );
  assert.equal(
    toPageFromRealtimeRow({ id: PAGE_A_ID, pinned: false }).pinned,
    false,
  );
});

test("toDbPageRow persists the pinned flag", () => {
  const db = toDbPageRow(page({ pinned: true }), "user-1");
  assert.equal(db.pinned, true);
});
