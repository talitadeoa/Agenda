import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

function read(relativePath) {
  return readFileSync(resolve(process.cwd(), relativePath), "utf8");
}

const userMenu = read("app/components/UserMenu/UserMenu.tsx");
const drawer = read("app/layouts/mobile/MobileDrawer.tsx");
const controller = read("app/routes/agenda/useAgendaController.ts");

test("menu do usuário mantém a ordem temas, rotinas, estatísticas e lunações", () => {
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
});

test("painel e projetos ficam no menu mobile abaixo de temas, abaixo da pesquisa", () => {
  assert.doesNotMatch(userMenu, /<span>Painel<\/span>/);
  assert.doesNotMatch(userMenu, /onTabChange\("painel"\)/);

  const search = drawer.indexOf("mobile-menu-search-accordion");
  const panelLink = drawer.indexOf('to="/painel"');
  const panelLabel = drawer.indexOf("<strong>Painel</strong>");
  const projectsLink = drawer.indexOf('to="/projetos"');
  const pagesLink = drawer.indexOf('to="/paginas"');

  assert.notEqual(search, -1, "pesquisa ausente do menu mobile");
  assert.notEqual(panelLink, -1, "atalho para o painel ausente do menu mobile");
  assert.notEqual(panelLabel, -1, "rótulo do painel ausente do menu mobile");
  assert.notEqual(projectsLink, -1, "atalho para projetos ausente do menu mobile");
  assert.notEqual(pagesLink, -1, "atalho para páginas ausente do menu mobile");
  assert.match(drawer, /<strong>Páginas<\/strong>/);
  assert.ok(search < panelLink, "pesquisa deve ficar acima do painel");
  assert.ok(panelLink < projectsLink, "painel deve ficar junto com projetos");

  const themes = userMenu.indexOf("<strong>Temas</strong>");
  const slot = userMenu.indexOf("{mobileAfterThemes}");
  assert.ok(themes >= 0 && slot > themes, "painel e projetos devem ficar abaixo de temas");
  assert.doesNotMatch(drawer, /mobile-menu-header/);
  assert.doesNotMatch(drawer, /mobile-menu-close/);
});

test("sair fica escondido no perfil mobile e só aparece ao tocar no nome", () => {
  assert.match(userMenu, /onClick=\{\(\) => setAccountOpen/);
  assert.match(userMenu, /accountOpen && !forceClosed/);
  assert.match(userMenu, /className="user-menu-item danger"/);
  assert.doesNotMatch(userMenu, /className="mobile-menu-item danger"/);
});

test("menu mobile não mostra o email do usuário", () => {
  const mobileName = userMenu.slice(
    userMenu.indexOf("const mobileUserName"),
    userMenu.indexOf("return (", userMenu.indexOf("const mobileUserName")),
  );
  assert.doesNotMatch(mobileName, /email/);
  assert.doesNotMatch(userMenu, /mobile-user-subtitle/);
});

test("rotinas nunca somem do menu: fora da agenda caem na rota com state", () => {
  // O item de rotinas não pode depender do callback do controller da agenda.
  assert.doesNotMatch(userMenu, /\{onOpenRoutines && \(/);

  const handler = userMenu.slice(
    userMenu.indexOf("const handleRoutines"),
    userMenu.indexOf("const handleLogin"),
  );
  assert.match(handler, /onOpenRoutines\(\)/);
  assert.match(handler, /state: \{ openRoutines: true \}/);
});

test("controller da agenda abre o modal quando chega com openRoutines", () => {
  assert.match(controller, /openRoutines\?: boolean/);
  assert.match(controller, /showRoutinesModal[\s\S]{0,120}openRoutines/);
  assert.match(controller, /state\?\.openRoutines/);
});

test("menu do usuário abre o seletor de humor antes de rotinas", () => {
  const mood = userMenu.indexOf('<span className="user-menu-mood-label">');
  const routines = userMenu.indexOf("<span>Rotinas</span>");

  assert.notEqual(mood, -1, "seletor de humor ausente do menu");
  assert.ok(mood < routines, "o humor do dia deve vir antes das rotinas");
  assert.match(userMenu, /handleMood/);
  assert.match(userMenu, /<DayMoodModal/);
});
