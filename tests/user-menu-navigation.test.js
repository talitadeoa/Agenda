import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

function read(relativePath) {
  return readFileSync(resolve(process.cwd(), relativePath), "utf8");
}

const userMenu = read("app/components/UserMenu/UserMenu.tsx");
const verticalNav = read("app/components/VerticalNav/VerticalNav.tsx");
const agendaViewSwitcher = read(
  "app/components/AgendaViewSwitcher/AgendaViewSwitcher.tsx",
);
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
  const panelV1Link = drawer.indexOf('to="/painel-v1"');
  const panelV1Label = drawer.indexOf("<strong>Painel v1</strong>");
  const projectsLink = drawer.indexOf('to="/projetos"');
  const pagesLink = drawer.indexOf('to="/paginas"');

  assert.notEqual(search, -1, "pesquisa ausente do menu mobile");
  assert.notEqual(panelLink, -1, "atalho para o painel ausente do menu mobile");
  assert.notEqual(panelLabel, -1, "rótulo do painel ausente do menu mobile");
  assert.notEqual(panelV1Link, -1, "atalho para o painel v1 ausente do menu mobile");
  assert.notEqual(panelV1Label, -1, "rótulo do painel v1 ausente do menu mobile");
  assert.notEqual(projectsLink, -1, "atalho para projetos ausente do menu mobile");
  assert.notEqual(pagesLink, -1, "atalho para páginas ausente do menu mobile");
  assert.match(drawer, /<strong>Páginas<\/strong>/);
  assert.ok(search < panelLink, "pesquisa deve ficar acima do painel");
  assert.ok(panelLink < panelV1Link && panelV1Link < projectsLink, "painel principal e v1 devem ficar juntos, antes de projetos");

  const themes = userMenu.indexOf("<strong>Temas</strong>");
  const slot = userMenu.indexOf("{mobileAfterThemes}");
  assert.ok(themes >= 0 && slot > themes, "painel e projetos devem ficar abaixo de temas");
  assert.doesNotMatch(drawer, /mobile-menu-header/);
  assert.doesNotMatch(drawer, /mobile-menu-close/);
});

test("painel v2 é o principal e mantém o v1 acessível", () => {
  const painel = read("app/routes/painel.tsx");
  const painelV1 = read("app/routes/painel-v1.tsx");
  const routes = read("app/routes.ts");

  assert.match(painel, /variant="v2"/, "a rota principal deve renderizar o painel v2");
  assert.match(painelV1, /variant="v1"/, "a rota /painel-v1 deve renderizar o painel v1");
  assert.match(routes, /route\("painel-v1", "routes\/painel-v1\.tsx"\)/);
  assert.match(verticalNav, /to="\/painel-v1"/, "painel v1 deve ficar acessível na barra vertical");
  assert.match(drawer, /to="\/painel-v1"/, "painel v1 deve ficar acessível no menu mobile");
  assert.match(verticalNav, /to="\/painel"[\s\S]*?<rect x="3" y="3"/, "painel principal mantém o ícone de grade do v1");
});

test("ícone de Projetos do menu mobile segue o do desktop", () => {
  const projectsPath =
    "M3 7.5A2.5 2.5 0 0 1 5.5 5h3.2a2 2 0 0 1 1.5.7L11.6 7h6.9A2.5 2.5 0 0 1 21 9.5v7A2.5 2.5 0 0 1 18.5 19h-13A2.5 2.5 0 0 1 3 16.5z";
  assert.ok(
    verticalNav.includes(projectsPath),
    "ícone de Projetos do desktop mudou",
  );
  assert.ok(drawer.includes(projectsPath), "Projetos mobile deve usar o mesmo ícone");

  const calendarFrame = '<rect x="3" y="4" width="18" height="17" rx="3" />';
  const dayDot = '<circle cx="12" cy="14.7" r="2.2" fill="currentColor" stroke="none" />';
  assert.ok(agendaViewSwitcher.includes(calendarFrame), "ícone Dia do desktop mudou");
  assert.ok(agendaViewSwitcher.includes(dayDot), "ponto do Dia do desktop mudou");
  assert.doesNotMatch(drawer, /<strong>Hoje<\/strong>/, "Hoje não deve ficar no menu lateral mobile");
});

test("login mobile fica junto do avatar, sem item Entrar repetido na lista", () => {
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
