import test from "node:test";
import assert from "node:assert/strict";

import { read } from "./helpers/source.js";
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
import { testGroup } from "./helpers/test.js";

testGroup("navigation: buildCalendarPath prefixes date with slash (+2)", [
  ["buildCalendarPath prefixes date with slash", () => {
  assert.equal(buildCalendarPath("2026-02-25"), "/2026-02-25");
}],
  ["resolveHomePath usa o painel como home no desktop e no mobile", () => {
  assert.equal(resolveHomePath({ isMobile: false, todayStr: "2026-02-25" }), "/painel");
  assert.equal(resolveHomePath({ isMobile: true, todayStr: "2026-02-25" }), "/painel");
}],
  ["buildPagesPath returns index route when no page id", () => {
  assert.equal(buildPagesPath(), "/paginas");
  assert.equal(buildPagesPath(null), "/paginas");
}],
]);

testGroup("navigation: buildPagesPath returns detail route when page id is provided (+2)", [
  ["buildPagesPath returns detail route when page id is provided", () => {
  assert.equal(buildPagesPath("5h4e"), "/paginas/5h4e");
}],
  ["buildProjectsPath devolve índice sem id e detalhe com id", () => {
  assert.equal(buildProjectsPath(), "/projetos");
  assert.equal(buildProjectsPath(null), "/projetos");
  assert.equal(buildProjectsPath("   "), "/projetos");
  assert.equal(buildProjectsPath("p-1"), "/projetos/p-1");
}],
  ["normalizePageSelection returns null for empty-like values", () => {
  assert.equal(normalizePageSelection(undefined), null);
  assert.equal(normalizePageSelection(null), null);
  assert.equal(normalizePageSelection(""), null);
  assert.equal(normalizePageSelection("   "), null);
}],
]);

testGroup("navigation: normalizePageSelection keeps non-empty ids (+2)", [
  ["normalizePageSelection keeps non-empty ids", () => {
  assert.equal(normalizePageSelection("abc-123"), "abc-123");
}],
  ["getPathForTab routes calendar, pages and projects", () => {
  assert.equal(getPathForTab("calendar", "2026-02-25", null), "/2026-02-25");
  assert.equal(getPathForTab("pages", "2026-02-25", null), "/paginas");
  assert.equal(getPathForTab("pages", "2026-02-25", "p-1"), "/paginas/p-1");
  assert.equal(getPathForTab("projects", "2026-12-16", null, null), "/projetos");
  assert.equal(getPathForTab("projects", "2026-12-16", "page-1", "proj-1"), "/projetos/proj-1");
}],
  ["shouldSyncPageSelectionFromRoute only syncs when pages tab is active and ids differ", () => {
  assert.equal(shouldSyncPageSelectionFromRoute("calendar", null, "p-1"), false);
  assert.equal(shouldSyncPageSelectionFromRoute("pages", "p-1", "p-1"), false);
  assert.equal(shouldSyncPageSelectionFromRoute("pages", null, "p-1"), true);
  assert.equal(shouldSyncPageSelectionFromRoute("pages", "p-2", "p-1"), true);
}],
]);

testGroup("navigation: shouldSyncProjectSelectionFromRoute só age na aba projects (+2)", [
  ["shouldSyncProjectSelectionFromRoute só age na aba projects", () => {
  assert.equal(shouldSyncProjectSelectionFromRoute("calendar", null, "p1"), false);
  assert.equal(shouldSyncProjectSelectionFromRoute("pages", null, "p1"), false);
  assert.equal(shouldSyncProjectSelectionFromRoute("projects", "p1", "p1"), false);
  assert.equal(shouldSyncProjectSelectionFromRoute("projects", null, "p1"), true);
  assert.equal(shouldSyncProjectSelectionFromRoute("projects", "p2", "p1"), true);
}],
  ["shouldReturnToPagesIndexAfterDelete only redirects when deleting selected detail route", () => {
  assert.equal(shouldReturnToPagesIndexAfterDelete("calendar", "p-1", "p-1"), false);
  assert.equal(shouldReturnToPagesIndexAfterDelete("pages", null, "p-1"), false);
  assert.equal(shouldReturnToPagesIndexAfterDelete("pages", "p-2", "p-1"), false);
  assert.equal(shouldReturnToPagesIndexAfterDelete("pages", "p-1", "p-1"), true);
}],
  ["shouldReturnToProjectsIndexAfterDelete só redireciona no detalhe excluído", () => {
  assert.equal(shouldReturnToProjectsIndexAfterDelete("calendar", "p1", "p1"), false);
  assert.equal(shouldReturnToProjectsIndexAfterDelete("projects", null, "p1"), false);
  assert.equal(shouldReturnToProjectsIndexAfterDelete("projects", "p2", "p1"), false);
  assert.equal(shouldReturnToProjectsIndexAfterDelete("projects", "p1", "p1"), true);
}],
]);


const userMenu = read("app/components/UserMenu/UserMenu.tsx");
const verticalNav = read("app/components/VerticalNav/VerticalNav.tsx");
const agendaViewSwitcher = read(
  "app/components/AgendaViewSwitcher/AgendaViewSwitcher.tsx",
);
const drawer = read("app/layouts/mobile/MobileDrawer.tsx");
const controller = read("app/routes/agenda/useAgendaController.ts");

testGroup("navigation: menu do usuário mantém a ordem temas, rotinas, estatísticas e lunações (+2)", [
  ["menu do usuário mantém a ordem temas, rotinas, estatísticas e lunações", () => {
  const themes = userMenu.indexOf("<span>Temas</span>");
  const routines = userMenu.indexOf("<span>Rotinas</span>");
  const stats = userMenu.indexOf("<span>Estatísticas</span>");
  const lunations = userMenu.indexOf("<span>Lunações</span>");

  for (const [label, index] of [
    ["Temas", themes],
    ["Rotinas", routines],
    ["Estatísticas", stats],
    ["Lunações", lunations],
  ]) {
    assert.notEqual(index, -1, `${label} ausente do menu`);
  }

  assert.ok(
    themes < routines &&
      routines < stats &&
      stats < lunations,
    "ordem do menu do usuário mudou",
  );
  assert.doesNotMatch(userMenu, /Metas/);
}],
  ["menu mobile mantém só a pesquisa e oculta painéis, projetos e páginas", () => {
  assert.doesNotMatch(userMenu, /<span>Painel<\/span>/);
  assert.doesNotMatch(userMenu, /onTabChange\("painel"\)/);

  const search = drawer.indexOf("mobile-menu-search-accordion");

  assert.notEqual(search, -1, "pesquisa ausente do menu mobile");
  assert.doesNotMatch(drawer, /to="\/painel"/, "atalho para o painel não deve ficar no menu mobile");
  assert.doesNotMatch(drawer, /to="\/painel-v1"/, "atalho para o painel v1 não deve ficar no menu mobile");
  assert.doesNotMatch(drawer, /to="\/projetos"/, "atalho para projetos não deve ficar no menu mobile");
  assert.doesNotMatch(drawer, /to="\/paginas"/, "atalho para páginas não deve ficar no menu mobile");
  assert.doesNotMatch(drawer, /<strong>(Painel|Painel v1|Projetos|Páginas)<\/strong>/);
  assert.match(drawer, /<strong>Pesquisar<\/strong>/);

  const themes = userMenu.indexOf("<strong>Temas</strong>");
  const slot = userMenu.indexOf("{mobileAfterThemes}");
  assert.ok(themes >= 0 && slot > themes, "pesquisa deve ficar abaixo de temas");
  assert.doesNotMatch(drawer, /mobile-menu-header/);
  assert.doesNotMatch(drawer, /mobile-menu-close/);
}],
  ["painel v2 é o principal e mantém o v1 acessível", () => {
  const painel = read("app/routes/painel.tsx");
  const painelV1 = read("app/routes/painel-v1.tsx");
  const routes = read("app/routes.ts");

  assert.match(painel, /variant="v2"/, "a rota principal deve renderizar o painel v2");
  assert.match(painelV1, /variant="v1"/, "a rota /painel-v1 deve renderizar o painel v1");
  assert.match(routes, /route\("painel-v1", "routes\/painel-v1\.tsx"\)/);
  assert.doesNotMatch(verticalNav, /to="\/painel-v1"/, "painel v1 não deve ocupar a barra vertical do desktop");
  assert.match(verticalNav, /to="\/painel"[\s\S]*?<rect x="3" y="3"/, "painel principal mantém o ícone de grade do v1");
}],
]);

testGroup("navigation: ícone de Projetos do desktop mantém o formato do menu (+2)", [
  ["ícone de Projetos do desktop mantém o formato do menu", () => {
  const projectsPath =
    "M3 7.5A2.5 2.5 0 0 1 5.5 5h3.2a2 2 0 0 1 1.5.7L11.6 7h6.9A2.5 2.5 0 0 1 21 9.5v7A2.5 2.5 0 0 1 18.5 19h-13A2.5 2.5 0 0 1 3 16.5z";
  assert.ok(
    verticalNav.includes(projectsPath),
    "ícone de Projetos do desktop mudou",
  );

  const calendarFrame = '<rect x="3" y="4" width="18" height="17" rx="3" />';
  const dayDot = '<circle cx="12" cy="14.7" r="2.2" fill="currentColor" stroke="none" />';
  assert.ok(agendaViewSwitcher.includes(calendarFrame), "ícone Dia do desktop mudou");
  assert.ok(agendaViewSwitcher.includes(dayDot), "ponto do Dia do desktop mudou");
  assert.doesNotMatch(drawer, /<strong>Hoje<\/strong>/, "Hoje não deve ficar no menu lateral mobile");
}],
  ["login mobile fica junto do avatar, sem item Entrar repetido na lista", () => {
  assert.match(userMenu, /mobile-menu-profile--guest/);
  assert.match(userMenu, /className="mobile-login-btn"/);
  const listStart = userMenu.indexOf('className="mobile-menu-list"');
  assert.notEqual(listStart, -1);
  const listEnd = userMenu.indexOf("</div>", listStart);
  assert.doesNotMatch(
    userMenu.slice(listStart, listEnd),
    /mobile-login-btn|handleLogin/,
    "o botão Entrar deve ficar apenas ao lado do avatar",
  );
}],
  ["sair fica escondido no perfil mobile e só aparece ao tocar no nome", () => {
  assert.match(userMenu, /onClick=\{\(\) => setAccountOpen/);
  assert.match(userMenu, /accountOpen && !forceClosed/);
  assert.match(userMenu, /className="user-menu-item danger"/);
  assert.doesNotMatch(userMenu, /className="mobile-menu-item danger"/);
}],
]);

testGroup("navigation: menu mobile não mostra o email do usuário (+2)", [
  ["menu mobile não mostra o email do usuário", () => {
  const mobileName = userMenu.slice(
    userMenu.indexOf("const mobileUserName"),
    userMenu.indexOf("return (", userMenu.indexOf("const mobileUserName")),
  );
  assert.doesNotMatch(mobileName, /email/);
  assert.doesNotMatch(userMenu, /mobile-user-subtitle/);
}],
  ["rotinas nunca somem do menu: fora da agenda caem na rota com state", () => {
  // O item de rotinas não pode depender do callback do controller da agenda.
  assert.doesNotMatch(userMenu, /\{onOpenRoutines && \(/);

  const handler = userMenu.slice(
    userMenu.indexOf("const handleRoutines"),
    userMenu.indexOf("const handleLogin"),
  );
  assert.match(handler, /onOpenRoutines\(\)/);
  assert.match(handler, /state: \{ openRoutines: true \}/);
}],
  ["controller da agenda abre o modal quando chega com openRoutines", () => {
  assert.match(controller, /openRoutines\?: boolean/);
  assert.match(controller, /showRoutinesModal[\s\S]{0,120}openRoutines/);
  assert.match(controller, /state\?\.openRoutines/);
}],
]);

test("menu do usuário abre o seletor de humor antes de rotinas", () => {
  const mood = userMenu.indexOf('<span className="user-menu-mood-label">');
  const routines = userMenu.indexOf("<span>Rotinas</span>");

  assert.notEqual(mood, -1, "seletor de humor ausente do menu");
  assert.ok(mood < routines, "o humor do dia deve vir antes das rotinas");
  assert.match(userMenu, /handleMood/);
  assert.doesNotMatch(userMenu, /<strong>Humor do dia<\/strong>/, "humor do dia não deve ficar no menu mobile");
  assert.doesNotMatch(userMenu, /mobile-menu-emoji/);
});
