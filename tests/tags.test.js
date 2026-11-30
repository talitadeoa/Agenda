import test from "node:test";
import assert from "node:assert/strict";

import {
  collectTagUsage,
  extractTags,
  filterBacklogByTag,
  filterNotesByDateByTag,
  filterNotesByTag,
  getActiveTagQuery,
  mergeTagUsage,
  normalizeTag,
  sortTagUsage,
  suggestTags,
  textHasTag,
} from "../app/features/tags/domain/tagCatalog.ts";

test("extractTags finds hashtags, preserves spelling and removes duplicates", () => {
  assert.deepEqual(
    extractTags("Comprar #casa e #Trabalho, depois #casa. #cachorro"),
    ["casa", "Trabalho", "cachorro"],
  );

  assert.deepEqual(extractTags("#ação #café-com-leite #2026"), [
    "ação",
    "café-com-leite",
    "2026",
  ]);

  assert.deepEqual(extractTags("sem tags, apenas # no meio"), []);
  assert.deepEqual(extractTags("# #a #"), ["a"]);
});

test("normalizeTag and textHasTag are case-insensitive and accept a leading #", () => {
  assert.equal(normalizeTag("#Casa"), "casa");
  assert.equal(normalizeTag("  #CASA  "), "casa");
  assert.equal(textHasTag("Levar o #Cão para #casa", "#casa"), true);
  assert.equal(textHasTag("Levar o #Cão para #casa", "casa"), true);
  assert.equal(textHasTag("Levar o #Cão para #casa", "#cachorro"), false);
});

test("collectTagUsage tracks count and most recent usage per tag", () => {
  const usage = collectTagUsage([
    { text: "#casa #trabalho", usedAt: "2026-02-20T10:00:00.000Z" },
    { text: "#Casa #lazer", usedAt: "2026-02-22T09:00:00.000Z" },
    { text: "#casa", usedAt: "2026-02-21T12:00:00.000Z" },
  ]);

  const casa = usage.find((item) => item.tag === "casa");
  assert.equal(casa.label, "Casa");
  assert.equal(casa.count, 3);
  assert.equal(casa.lastUsedAt, Date.parse("2026-02-22T09:00:00.000Z"));
  assert.equal(usage.find((item) => item.tag === "trabalho").count, 1);
});

test("mergeTagUsage combines groups and keeps the newest label/timestamp", () => {
  const historical = collectTagUsage([
    { text: "#casa", usedAt: "2026-02-20T10:00:00.000Z" },
  ]);
  const live = collectTagUsage([
    { text: "#Casa", usedAt: "2026-02-23T10:00:00.000Z" },
  ]);
  const recent = [
    {
      tag: "casa",
      label: "CASA",
      count: 0,
      lastUsedAt: Date.parse("2026-02-24T10:00:00.000Z"),
    },
  ];

  const merged = sortTagUsage(mergeTagUsage(historical, live, recent));

  assert.equal(merged.length, 1);
  assert.equal(merged[0].label, "CASA");
  assert.equal(merged[0].count, 2);
  assert.equal(merged[0].lastUsedAt, Date.parse("2026-02-24T10:00:00.000Z"));
});

test("suggestTags filters by prefix and returns most recent first", () => {
  const usage = sortTagUsage(
    collectTagUsage([
      { text: "#casa", usedAt: "2026-02-20T10:00:00.000Z" },
      { text: "#carro", usedAt: "2026-02-23T10:00:00.000Z" },
      { text: "#trabalho", usedAt: "2026-02-24T10:00:00.000Z" },
      { text: "#cama", usedAt: "2026-02-22T10:00:00.000Z" },
    ]),
  );

  assert.deepEqual(
    suggestTags(usage, "ca").map((item) => item.tag),
    ["carro", "cama", "casa"],
  );
  assert.deepEqual(
    suggestTags(usage, "#tr").map((item) => item.tag),
    ["trabalho"],
  );
  assert.deepEqual(
    suggestTags(usage, "", 2).map((item) => item.tag),
    ["trabalho", "carro"],
  );
  assert.deepEqual(suggestTags(usage, "zzz"), []);
});

test("getActiveTagQuery detects the hashtag token under the caret", () => {
  assert.deepEqual(getActiveTagQuery("Comprar #ca", 11), {
    query: "ca",
    start: 8,
    end: 11,
  });
  assert.deepEqual(getActiveTagQuery("#", 1), { query: "", start: 0, end: 1 });
  assert.equal(getActiveTagQuery("Comprar #casa ", 14), null);
  assert.equal(getActiveTagQuery("abc#ca", 6), null);
  assert.deepEqual(getActiveTagQuery("texto (#café)", 12), {
    query: "café",
    start: 7,
    end: 12,
  });
});

test("filterNotesByTag keeps matching notes and their ancestors", () => {
  const notes = [
    { id: "root", text: "Sem tag", isCheckbox: true, completed: false },
    {
      id: "child",
      text: "Comprar #casa",
      isCheckbox: true,
      completed: false,
      parentId: "root",
    },
    { id: "other", text: "#trabalho", isCheckbox: true, completed: false },
  ];

  assert.deepEqual(
    filterNotesByTag(notes, "#casa").map((note) => note.id),
    ["root", "child"],
  );
  assert.deepEqual(
    filterNotesByTag(notes, null).map((note) => note.id),
    ["root", "child", "other"],
  );
});

test("filterBacklogByTag matches item text and subtasks", () => {
  const items = [
    {
      id: "b1",
      text: "Sem tag",
      completed: false,
      subtasks: [{ text: "Sub #casa", completed: false }],
    },
    { id: "b2", text: "#trabalho", completed: false },
    { id: "b3", text: "nada", completed: false },
  ];

  assert.deepEqual(
    filterBacklogByTag(items, "#casa").map((item) => item.id),
    ["b1"],
  );
  assert.deepEqual(
    filterBacklogByTag(items, "#trabalho").map((item) => item.id),
    ["b2"],
  );
});

test("filterNotesByDateByTag filters each day and keeps empty days", () => {
  const notesByDate = {
    "2026-02-20": [{ id: "n1", text: "#casa", isCheckbox: true, completed: false }],
    "2026-02-21": [{ id: "n2", text: "#trabalho", isCheckbox: true, completed: false }],
  };

  assert.deepEqual(filterNotesByDateByTag(notesByDate, "#casa"), {
    "2026-02-20": [notesByDate["2026-02-20"][0]],
    "2026-02-21": [],
  });
});

test("tags reducer stores historical/recent usage and toggles the active tag", async () => {
  const { tagsReducer } = await import("../app/features/tags/store/reducer.ts");
  const { tagsActions } = await import("../app/features/tags/store/actions.ts");
  const { initialTagsState } = await import("../app/features/tags/store/state.ts");
  const { collectTagUsage } = await import("../app/features/tags/domain/tagCatalog.ts");

  let state = tagsReducer(
    initialTagsState,
    tagsActions.setHistoricalUsage(
      collectTagUsage([{ text: "#casa", usedAt: "2026-02-20T10:00:00.000Z" }]),
    ),
  );

  state = tagsReducer(
    state,
    tagsActions.recordRecentUsage(["#Casa", "#Trabalho"], Date.parse("2026-02-24T10:00:00.000Z")),
  );

  assert.equal(state.historicalUsage.length, 1);
  assert.equal(state.recentUsage.find((item) => item.tag === "casa").label, "Casa");
  assert.equal(state.recentUsage.find((item) => item.tag === "casa").lastUsedAt, Date.parse("2026-02-24T10:00:00.000Z"));

  state = tagsReducer(state, tagsActions.setActiveTag("#Casa"));
  assert.equal(state.activeTag, "casa");

  state = tagsReducer(state, tagsActions.setActiveTag("casa"));
  assert.equal(state.activeTag, null);
});

test("tokenizeTags splits text into plain segments and tag chips", async () => {
  const { tokenizeTags } = await import("../app/features/tags/domain/tagCatalog.ts");

  assert.deepEqual(tokenizeTags("Comprar #casa hoje #mercado!"), [
    { type: "text", text: "Comprar " },
    { type: "tag", tag: "casa", label: "casa", raw: "#casa" },
    { type: "text", text: " hoje " },
    { type: "tag", tag: "mercado", label: "mercado", raw: "#mercado" },
    { type: "text", text: "!" },
  ]);

  assert.deepEqual(tokenizeTags("sem tags"), [
    { type: "text", text: "sem tags" },
  ]);

  assert.deepEqual(tokenizeTags("#Casa"), [
    { type: "tag", tag: "casa", label: "Casa", raw: "#Casa" },
  ]);
});

test("removeTags hides hashtags and cleans leftover spacing", async () => {
  const { removeTags } = await import("../app/features/tags/domain/tagCatalog.ts");

  assert.equal(removeTags("Comprar #casa hoje"), "Comprar hoje");
  assert.equal(removeTags("Comprar #casa, depois #mercado!"), "Comprar, depois!");
  assert.equal(removeTags("#casa #mercado"), "");
  assert.equal(removeTags("sem tags"), "sem tags");
  assert.equal(removeTags("  #casa   comprar   pão  "), "comprar pão");
});

test("hasImportantTag detects the importante tag case-insensitively", async () => {
  const { hasImportantTag, IMPORTANT_TAG } = await import("../app/features/tags/domain/tagCatalog.ts");

  assert.equal(IMPORTANT_TAG, "importante");
  assert.equal(hasImportantTag("Pagar contas #importante"), true);
  assert.equal(hasImportantTag("Estudar #IMPORTANTE amanhã"), true);
  assert.equal(hasImportantTag("Tarefa #importante2"), false);
  assert.equal(hasImportantTag("Tarefa normal"), false);
});

test("tag detection ignores URL fragments and other non-tag hashes", async () => {
  const { extractTags, hasImportantTag, textHasTag, tokenizeTags } = await import("../app/features/tags/domain/tagCatalog.ts");

  assert.deepEqual(
    extractTags("Planilha: https://docs.google.com/spreadsheets/d/abc/edit#gid=0"),
    [],
  );
  assert.deepEqual(
    extractTags("Link https://example.com/page#section e tarefa #casa"),
    ["casa"],
  );
  assert.equal(textHasTag("https://example.com/#gid=0", "gid"), false);
  assert.equal(hasImportantTag("https://example.com/#importante"), false);
  assert.deepEqual(
    tokenizeTags("https://example.com/#gid=0 #casa"),
    [
      { type: "text", text: "https://example.com/#gid=0 " },
      { type: "tag", tag: "casa", label: "casa", raw: "#casa" },
    ],
  );
});

test("removeTag removes only the requested tag and preserves the rest", async () => {
  const { removeTag } = await import("../app/features/tags/domain/tagCatalog.ts");

  assert.equal(removeTag("Comprar #casa hoje #casa", "#casa"), "Comprar hoje");
  assert.equal(removeTag("Comprar #casa e #mercado", "#casa"), "Comprar e #mercado");
  assert.equal(removeTag("#Casa e #casa", "casa"), "e");
  assert.equal(removeTag("Sem tag", "#casa"), "Sem tag");
  assert.equal(
    removeTag("https://example.com/#gid=0 #casa", "#gid"),
    "https://example.com/#gid=0 #casa",
  );
});

test("filterTagUsageByTexts keeps only tags present in the given texts", async () => {
  const { collectTagUsage, filterTagUsageByTexts, sortTagUsage } = await import("../app/features/tags/domain/tagCatalog.ts");

  const usage = sortTagUsage(
    collectTagUsage([
      { text: "#casa", usedAt: "2026-02-20T10:00:00.000Z" },
      { text: "#trabalho", usedAt: "2026-02-21T10:00:00.000Z" },
      { text: "#mercado", usedAt: "2026-02-22T10:00:00.000Z" },
    ]),
  );

  assert.deepEqual(
    filterTagUsageByTexts(usage, ["Comprar #casa", "Sem tag"]).map((item) => item.tag),
    ["casa"],
  );
  assert.deepEqual(
    filterTagUsageByTexts(usage, ["#Casa e #mercado"]).map((item) => item.tag),
    ["mercado", "casa"],
  );
  assert.deepEqual(filterTagUsageByTexts(usage, []), []);
});

test("appendTag adds the tag only when saving text without it", async () => {
  const { appendTag } = await import("../app/features/tags/domain/tagCatalog.ts");

  assert.equal(appendTag("Comprar pão", "#casa"), "Comprar pão #casa");
  assert.equal(appendTag("Comprar pão   ", "casa"), "Comprar pão #casa");
  assert.equal(appendTag("Já tem #casa", "#casa"), "Já tem #casa");
  assert.equal(appendTag("Já tem #Casa", "casa"), "Já tem #Casa");
  assert.equal(appendTag("", "#casa"), "#casa");
  assert.equal(appendTag("Comprar #mercado", "#casa"), "Comprar #mercado #casa");
});
