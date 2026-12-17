import test from "node:test";
import assert from "node:assert/strict";

import {
  buildCalendarPath,
  buildPagesPath,
  buildProjectsPath,
  getPathForTab,
  normalizePageSelection,
  resolveHomePath,
  shouldReturnToPagesIndexAfterDelete,
  shouldReturnToProjectsIndexAfterDelete,
  shouldSyncPageSelectionFromRoute,
  shouldSyncProjectSelectionFromRoute,
} from "../app/routes/agenda/navigation.ts";

test("buildCalendarPath prefixes date with slash", () => {
  assert.equal(buildCalendarPath("2026-02-25"), "/2026-02-25");
});

test("resolveHomePath usa o painel no desktop e o dia de hoje no mobile", () => {
  assert.equal(resolveHomePath({ isMobile: false, todayStr: "2026-02-25" }), "/painel");
  assert.equal(resolveHomePath({ isMobile: true, todayStr: "2026-02-25" }), "/2026-02-25");
});

test("buildPagesPath returns index route when no page id", () => {
  assert.equal(buildPagesPath(), "/paginas");
  assert.equal(buildPagesPath(null), "/paginas");
});

test("buildPagesPath returns detail route when page id is provided", () => {
  assert.equal(buildPagesPath("5h4e"), "/paginas/5h4e");
});

test("buildProjectsPath devolve índice sem id e detalhe com id", () => {
  assert.equal(buildProjectsPath(), "/projetos");
  assert.equal(buildProjectsPath(null), "/projetos");
  assert.equal(buildProjectsPath("   "), "/projetos");
  assert.equal(buildProjectsPath("p-1"), "/projetos/p-1");
});

test("normalizePageSelection returns null for empty-like values", () => {
  assert.equal(normalizePageSelection(undefined), null);
  assert.equal(normalizePageSelection(null), null);
  assert.equal(normalizePageSelection(""), null);
  assert.equal(normalizePageSelection("   "), null);
});

test("normalizePageSelection keeps non-empty ids", () => {
  assert.equal(normalizePageSelection("abc-123"), "abc-123");
});

test("getPathForTab routes calendar, pages and projects", () => {
  assert.equal(getPathForTab("calendar", "2026-02-25", null), "/2026-02-25");
  assert.equal(getPathForTab("pages", "2026-02-25", null), "/paginas");
  assert.equal(getPathForTab("pages", "2026-02-25", "p-1"), "/paginas/p-1");
  assert.equal(getPathForTab("projects", "2026-12-16", null, null), "/projetos");
  assert.equal(getPathForTab("projects", "2026-12-16", "page-1", "proj-1"), "/projetos/proj-1");
});

test("shouldSyncPageSelectionFromRoute only syncs when pages tab is active and ids differ", () => {
  assert.equal(shouldSyncPageSelectionFromRoute("calendar", null, "p-1"), false);
  assert.equal(shouldSyncPageSelectionFromRoute("pages", "p-1", "p-1"), false);
  assert.equal(shouldSyncPageSelectionFromRoute("pages", null, "p-1"), true);
  assert.equal(shouldSyncPageSelectionFromRoute("pages", "p-2", "p-1"), true);
});

test("shouldSyncProjectSelectionFromRoute só age na aba projects", () => {
  assert.equal(shouldSyncProjectSelectionFromRoute("calendar", null, "p1"), false);
  assert.equal(shouldSyncProjectSelectionFromRoute("pages", null, "p1"), false);
  assert.equal(shouldSyncProjectSelectionFromRoute("projects", "p1", "p1"), false);
  assert.equal(shouldSyncProjectSelectionFromRoute("projects", null, "p1"), true);
  assert.equal(shouldSyncProjectSelectionFromRoute("projects", "p2", "p1"), true);
});

test("shouldReturnToPagesIndexAfterDelete only redirects when deleting selected detail route", () => {
  assert.equal(shouldReturnToPagesIndexAfterDelete("calendar", "p-1", "p-1"), false);
  assert.equal(shouldReturnToPagesIndexAfterDelete("pages", null, "p-1"), false);
  assert.equal(shouldReturnToPagesIndexAfterDelete("pages", "p-2", "p-1"), false);
  assert.equal(shouldReturnToPagesIndexAfterDelete("pages", "p-1", "p-1"), true);
});

test("shouldReturnToProjectsIndexAfterDelete só redireciona no detalhe excluído", () => {
  assert.equal(shouldReturnToProjectsIndexAfterDelete("calendar", "p1", "p1"), false);
  assert.equal(shouldReturnToProjectsIndexAfterDelete("projects", null, "p1"), false);
  assert.equal(shouldReturnToProjectsIndexAfterDelete("projects", "p2", "p1"), false);
  assert.equal(shouldReturnToProjectsIndexAfterDelete("projects", "p1", "p1"), true);
});
