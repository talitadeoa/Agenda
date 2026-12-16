import test from "node:test";
import assert from "node:assert/strict";

import {
  buildProjectsPath,
  getPathForTab,
  shouldReturnToProjectsIndexAfterDelete,
  shouldSyncProjectSelectionFromRoute,
} from "../app/routes/agenda/navigation.ts";

test("buildProjectsPath devolve índice sem id e detalhe com id", () => {
  assert.equal(buildProjectsPath(), "/projetos");
  assert.equal(buildProjectsPath(null), "/projetos");
  assert.equal(buildProjectsPath("   "), "/projetos");
  assert.equal(buildProjectsPath("p-1"), "/projetos/p-1");
});

test("getPathForTab manda projects para /projetos, nunca para /paginas", () => {
  assert.equal(getPathForTab("projects", "2026-12-16", null, null), "/projetos");
  assert.equal(
    getPathForTab("projects", "2026-12-16", "page-1", "proj-1"),
    "/projetos/proj-1",
  );
  assert.equal(getPathForTab("pages", "2026-12-16", "page-1"), "/paginas/page-1");
  assert.equal(getPathForTab("calendar", "2026-12-16", null), "/2026-12-16");
});

test("shouldSyncProjectSelectionFromRoute só age na aba projects", () => {
  assert.equal(shouldSyncProjectSelectionFromRoute("calendar", null, "p1"), false);
  assert.equal(shouldSyncProjectSelectionFromRoute("pages", null, "p1"), false);
  assert.equal(shouldSyncProjectSelectionFromRoute("projects", "p1", "p1"), false);
  assert.equal(shouldSyncProjectSelectionFromRoute("projects", null, "p1"), true);
  assert.equal(shouldSyncProjectSelectionFromRoute("projects", "p2", "p1"), true);
});

test("shouldReturnToProjectsIndexAfterDelete só redireciona no detalhe excluído", () => {
  assert.equal(shouldReturnToProjectsIndexAfterDelete("calendar", "p1", "p1"), false);
  assert.equal(shouldReturnToProjectsIndexAfterDelete("projects", null, "p1"), false);
  assert.equal(shouldReturnToProjectsIndexAfterDelete("projects", "p2", "p1"), false);
  assert.equal(shouldReturnToProjectsIndexAfterDelete("projects", "p1", "p1"), true);
});
