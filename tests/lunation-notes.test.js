import test from "node:test";
import assert from "node:assert/strict";

import { isLunationNote, lunationNoteId } from "../app/shared/utils/lunarUtils.ts";

test("lunationNoteId is stable and UUID-shaped", () => {
  const id = lunationNoteId("2026-11-17");

  assert.equal(id, lunationNoteId("2026-11-17"));
  assert.match(
    id,
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-8[0-9a-f]{3}-[0-9a-f]{12}$/,
  );
});

test("lunationNoteId differs per date", () => {
  assert.notEqual(lunationNoteId("2026-11-17"), lunationNoteId("2026-11-18"));
});

test("isLunationNote matches only the note created for that date", () => {
  const id = lunationNoteId("2026-11-17");

  assert.equal(isLunationNote(id, "2026-11-17"), true);
  assert.equal(isLunationNote(id, "2026-11-18"), false);
  assert.equal(isLunationNote("another-id", "2026-11-17"), false);
});

test("mergeLunationTexts keeps edits made while a reload is in flight", async () => {
  const { mergeLunationTexts } = await import("../app/shared/utils/lunarUtils.ts");

  const loaded = { "2026-03-18": "", "2026-04-17": "nota antiga" };
  const current = { "2026-03-18": "nota recém-escrita" };
  const merged = mergeLunationTexts(loaded, current, new Set(["2026-03-18"]));

  assert.equal(merged["2026-03-18"], "nota recém-escrita");
  assert.equal(merged["2026-04-17"], "nota antiga");
});

test("mergeLunationTexts lets persisted values win when there is no pending edit", async () => {
  const { mergeLunationTexts } = await import("../app/shared/utils/lunarUtils.ts");

  const loaded = { "2026-03-18": "vinda do servidor" };
  const current = { "2026-03-18": "cache local antigo" };
  const merged = mergeLunationTexts(loaded, current, new Set());

  assert.equal(merged["2026-03-18"], "vinda do servidor");
});

test("mergeLunationTexts ignores dirty dates that are not cached yet", async () => {
  const { mergeLunationTexts } = await import("../app/shared/utils/lunarUtils.ts");

  const merged = mergeLunationTexts(
    { "2026-03-18": "servidor" },
    {},
    new Set(["2026-03-18"]),
  );

  assert.equal(merged["2026-03-18"], "servidor");
});

