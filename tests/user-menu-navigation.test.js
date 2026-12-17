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

test("menu do usuário mantém a ordem temas, rotinas, estatísticas, metas e lunações", () => {
  const themes = userMenu.indexOf("<span>Temas</span>");
  const routines = userMenu.indexOf("<span>Rotinas</span>");
  const stats = userMenu.indexOf("<span>Estatísticas</span>");
  const metas = userMenu.indexOf("<span>Metas</span>");
  const lunations = userMenu.indexOf("<span>Lunações</span>");

  for (const [label, index] of [
    ["Temas", themes],
    ["Rotinas", routines],
    ["Estatísticas", stats],
    ["Metas", metas],
    ["Lunações", lunations],
  ]) {
    assert.notEqual(index, -1, `${label} ausente do menu`);
  }

  assert.ok(
    themes < routines &&
      routines < stats &&
      stats < metas &&
      metas < lunations,
    "ordem do menu do usuário mudou",
  );
});

test("painel fica no menu mobile junto com projetos, fora do menu do usuário", () => {
  assert.doesNotMatch(userMenu, /<span>Painel<\/span>/);
  assert.doesNotMatch(userMenu, /<strong>Painel<\/strong>/);
  assert.doesNotMatch(userMenu, /onTabChange\("painel"\)/);

  const panelLink = drawer.indexOf('to="/painel"');
  const panelLabel = drawer.indexOf("<strong>Painel</strong>");
  const projectsLink = drawer.indexOf('to="/projetos"');

  assert.notEqual(panelLink, -1, "atalho para o painel ausente do menu mobile");
  assert.notEqual(panelLabel, -1, "rótulo do painel ausente do menu mobile");
  assert.notEqual(projectsLink, -1, "atalho para projetos ausente do menu mobile");
  assert.ok(panelLink < projectsLink, "painel deve ficar junto com projetos");
  assert.doesNotMatch(drawer, /mobile-menu-header/);
  assert.doesNotMatch(drawer, /mobile-menu-close/);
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
  assert.match(controller, /state\?\.openMetas \|\| state\?\.openRoutines/);
});

test("menu do usuário abre o seletor de humor antes de rotinas", () => {
  const mood = userMenu.indexOf('<span className="user-menu-mood-label">');
  const routines = userMenu.indexOf("<span>Rotinas</span>");

  assert.notEqual(mood, -1, "seletor de humor ausente do menu");
  assert.ok(mood < routines, "o humor do dia deve vir antes das rotinas");
  assert.match(userMenu, /handleMood/);
  assert.match(userMenu, /<DayMoodModal/);
});
