import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import {
  AUTO_HIDE_BAR_DEFAULT,
  resolveAutoHideBarPreference,
} from "../app/shared/hooks/useAutoHideBar.ts";

function read(relativePath) {
  return readFileSync(resolve(process.cwd(), relativePath), "utf8");
}

test("resolveAutoHideBarPreference understands stored flags and falls back to the default", () => {
  assert.equal(resolveAutoHideBarPreference("1"), true);
  assert.equal(resolveAutoHideBarPreference("true"), true);
  assert.equal(resolveAutoHideBarPreference("0"), false);
  assert.equal(resolveAutoHideBarPreference("false"), false);
  assert.equal(resolveAutoHideBarPreference(null), AUTO_HIDE_BAR_DEFAULT);
  assert.equal(resolveAutoHideBarPreference("qualquer-coisa"), AUTO_HIDE_BAR_DEFAULT);
  assert.equal(AUTO_HIDE_BAR_DEFAULT, false);
});

test("a barra só é ocultada depois da montagem (SSR e hidratação iguais)", () => {
  const source = read("app/shared/hooks/useAutoHideBar.ts");

  assert.match(source, /setMounted\(true\)/);
  assert.match(source, /const isEnabled = autoHideEnabled && mounted;/);
  assert.match(source, /const isHidden = isEnabled && !isRevealed;/);
});

test("a borda que revela a barra depende da orientação escolhida", () => {
  const source = read("app/shared/hooks/useAutoHideBar.ts");

  assert.match(source, /event\.clientY <= EDGE_ZONE_PX/);
  assert.match(source, /event\.clientX <= EDGE_ZONE_PX/);
  assert.match(source, /pointermove/);
});

test("a barra recolhida é revelada pelo teclado e pelo ponteiro na borda", () => {
  const source = read("app/shared/hooks/useAutoHideBar.ts");
  const css = read("app/styles/components.css");

  assert.match(source, /slot\.contains\(document\.activeElement\)/);
  assert.match(css, /\.auto-hide-bar-slot--horizontal\.is-hidden > \.auto-hide-bar-content/);
  assert.match(css, /\.auto-hide-bar-slot--vertical\.is-hidden > \.auto-hide-bar-content/);
});

test("com a preferência ligada a barra recolhe animando o espaço ocupado", () => {
  const css = read("app/styles/components.css");

  // O slot anima altura/largura até 0 e recorta o conteúdo que sai de cena.
  assert.match(
    css,
    /\.auto-hide-bar-slot \{[^}]*position: relative;[^}]*transition:[^}]*height 240ms ease,[^}]*width 240ms ease;/,
  );
  assert.match(css, /\.auto-hide-bar-slot\.is-hidden \{[^}]*overflow: hidden;/);

  // Nada de barra flutuante: sem position: fixed no slot.
  assert.match(css, /\.auto-hide-bar-slot--horizontal\.is-hidden > \.auto-hide-bar-content/);
  assert.doesNotMatch(css, /\.auto-hide-bar-slot--horizontal\.is-enabled/);
  assert.doesNotMatch(css, /\.auto-hide-bar-slot--vertical\.is-enabled/);
});

test("o hook mede o tamanho natural da barra para animar o espaço", () => {
  const source = read("app/shared/hooks/useAutoHideBar.ts");

  assert.match(source, /new ResizeObserver\(measure\)/);
  assert.match(source, /const size = isHidden \? 0 : \(naturalSize \?\? undefined\);/);
  assert.match(source, /slotStyle,/);
});

test("shells desktop usam somente a barra vertical auto-oculta", () => {
  const desktopShell = read("app/layouts/desktop/DesktopShell.tsx");
  const agendaContent = read("app/routes/agenda/AgendaContent.tsx");
  const standaloneShell = read("app/routes/StandaloneShell.tsx");

  assert.doesNotMatch(desktopShell, /orientation="horizontal"/);
  assert.doesNotMatch(desktopShell, /<Header/);
  assert.match(agendaContent, /<AutoHideBar orientation="vertical" enabled=\{controller\.autoHideBar\}>/);

  // Estatísticas, Lunações e Painel dividem a mesma casca standalone.
  assert.match(standaloneShell, /<AutoHideBar orientation="vertical" enabled=\{autoHideBar\}>/);
  assert.doesNotMatch(standaloneShell, /orientation="horizontal"/);
  assert.doesNotMatch(standaloneShell, /<Header/);

  for (const page of ["app/routes/estatisticas.tsx", "app/routes/lunacoes.tsx", "app/routes/painel.tsx"]) {
    const source = read(page);
    assert.match(source, /StandaloneShell/);
  }
});
