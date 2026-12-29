import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";

function loadCss(relativePath) {
  return readFileSync(path.resolve(process.cwd(), relativePath), "utf8");
}

function compactCss(value) {
  return value.replace(/\s+/g, " ").trim();
}

test("glass dark calendar overrides stay scoped to glass surface", () => {
  const css = compactCss(loadCss("app/styles/glass.css"));

  assert.match(
    css,
    /\[data-surface="glass"]\s*:is\(\[data-theme="dark".*?\)\s*:is\(\.calendar-day-cell\.selected:not\(\.today\)/,
  );

  assert.match(
    css,
    /\[data-surface="glass"]\s*:is\(\[data-theme="dark".*?\)\s*:is\(\.calendar-day-cell\.today/,
  );
});

test("mobile primary surfaces do not depend on .open selectors", () => {
  const css = compactCss(loadCss("app/styles/mobile.css"));
  const disallowedSelectors = [
    ":is(.mobile-menu-overlay, .mobile-fab-overlay, .pages-mobile-sheet-overlay).open",
    ".mobile-menu-drawer.open",
    ":is(.mobile-calendar-sheet, .pages-mobile-sheet).open",
    ".mobile-backlog-sheet.open",
  ];

  for (const selector of disallowedSelectors) {
    assert.equal(
      css.includes(selector),
      false,
      `Selector should not exist: ${selector}`,
    );
  }
});

test("mobile surfaces are controlled via data-mobile-surface attribute", () => {
  const css = compactCss(loadCss("app/styles/mobile.css"));
  const requiredSelectors = [
    '[data-mobile-surface="menu"] .mobile-menu-overlay',
    '[data-mobile-surface="menu"] .mobile-menu-drawer',
    '[data-mobile-surface="week"] .mobile-week-sheet',
    '[data-mobile-surface="calendar"] .mobile-calendar-sheet',
    '[data-mobile-surface="backlog"] .mobile-backlog-sheet',
    '[data-mobile-surface="pages"] .pages-mobile-sheet',
  ];

  for (const selector of requiredSelectors) {
    assert.equal(css.includes(selector), true, `Missing selector: ${selector}`);
  }
});

test("botão de subtarefa aparece ao editar tarefas e pendências", () => {
  const css = compactCss(loadCss("app/styles/components.css"));

  assert.match(
    css,
    /\.note-block:has\(\[contenteditable="true"\]:focus\) \.note-action-btn--subtask, \.backlog-item:has\(\[contenteditable="true"\]:focus\) \.note-action-btn--subtask \{ @apply inline-flex; \}/,
  );
});

test("botão de subtarefa do painel aparece só com a tarefa em edição", () => {
  const css = compactCss(loadCss("app/styles/painel.css"));

  assert.match(
    css,
    /\.panel-task-add-subtask \{ display: none; \} \.panel-task:has\(\[contenteditable="true"\]:focus\) \.panel-task-add-subtask \{ display: inline-flex; \}/,
  );
});

test("setas de mover tarefa ficam horizontais apenas na visão semanal", () => {
  const css = compactCss(loadCss("app/styles/components.css"));

  // Mensal continua com as setas giradas (empilhamento vertical).
  assert.match(
    css,
    /\.layout-desktop \.main-content>\.calendar-view \.note-action-btn--to-backlog svg,.*?transform: rotate\(90deg\);/,
  );

  // Semana desktop mantém as setas no eixo horizontal.
  assert.match(
    css,
    /\.calendar-week-layout \.note-action-btn--to-backlog svg,.*?\.calendar-week-layout \.note-action-btn--to-notes svg \{ transform: none; \}/,
  );
});

test("chip de horário do desktop só aparece com a tarefa em edição", () => {
  const css = compactCss(loadCss("app/styles/components.css"));

  // Em repouso, o chip some nas duas visões do calendário desktop.
  assert.match(
    css,
    /\.layout-desktop \.main-content>\.calendar-view \.note-action-btn--schedule \{ display: none; \}/,
  );

  // A semana em lista no mobile continua sem o chip, como antes.
  assert.match(
    css,
    /\.layout-mobile \.calendar-view \.calendar-week-column \.note-action-btn--schedule \{ display: none; \}/,
  );

  // Ao editar (contenteditable focado), ele reaparece com o mesmo reveal das
  // outras ações da linha.
  assert.match(
    css,
    /\.layout-desktop \.main-content>\.calendar-view \.note-block:has\(\[contenteditable="true"\]:focus\) \.note-action-btn--schedule \{ @apply inline-flex; animation: note-action-reveal 160ms ease-out; \}/,
  );
});

function findRule(css, selectorRegex) {
  const match = css.match(selectorRegex);
  assert.notEqual(match, null, `Regra não encontrada: ${selectorRegex}`);
  return match[0];
}

const NAV_BUTTON_RULE = /\.calendar-nav-btn \{[^}]*cursor-pointer[^}]*\}/;

test("setas de navegação do calendário são quadradas e com ícone centralizado", () => {
  const css = compactCss(loadCss("app/styles/components.css"));
  const base = findRule(css, NAV_BUTTON_RULE);

  // Flex centralizado: sem isso o <svg> (bloco) encosta à esquerda e a seta
  // fica fora do centro do botão.
  assert.match(base, /inline-flex/);
  assert.match(base, /items-center/);
  assert.match(base, /justify-center/);

  // Quadrado: largura e altura iguais (antes era 44x38 = achatado).
  const width = base.match(/width:\s*([\d.]+)rem/);
  const height = base.match(/height:\s*([\d.]+)rem/);
  assert.notEqual(width, null, "calendar-nav-btn precisa de width explícito");
  assert.notEqual(height, null, "calendar-nav-btn precisa de height explícito");
  assert.equal(width[1], height[1]);
});

test("setas de navegação têm o raio definido em um único token", () => {
  const components = compactCss(loadCss("app/styles/components.css"));
  const glass = compactCss(loadCss("app/styles/glass.css"));

  const base = findRule(components, NAV_BUTTON_RULE);
  const token = base.match(/--calendar-nav-radius:\s*([\d.]+rem)/);
  assert.notEqual(token, null, "token --calendar-nav-radius ausente");
  assert.match(base, /border-radius:\s*var\(--calendar-nav-radius\);/);

  // A superfície de vidro reaproveita o token no cartão das setas.
  assert.match(
    glass,
    /\[data-surface="glass"] \.calendar-nav-btn \{ border-radius: var\(--calendar-nav-radius\); \}/,
  );
  // Nenhuma regra própria das setas volta a usar um raio literal.
  const ownRules = [...components.matchAll(/[^}{]*\.calendar-nav-btn\s*\{[^}]*\}/g)].map(
    (item) => item[0],
  );
  const literals = ownRules.flatMap((rule) =>
    [...rule.matchAll(/border-radius:\s*([^;}]+)/g)]
      .map((item) => item[1].trim())
      .filter((value) => !value.startsWith("var(--calendar-nav-radius)")),
  );
  assert.deepEqual(literals, []);
});

test("setas de navegação medem 38px como no snapshot de temas", () => {
  const css = compactCss(loadCss("app/styles/components.css"));
  const base = findRule(css, NAV_BUTTON_RULE);

  assert.match(base, /width: 2\.375rem;/);
  assert.match(base, /height: 2\.375rem;/);
  assert.match(base, /--calendar-nav-radius: 0\.75rem;/);
});

test("setas de navegação são cartão de vidro plano, não pílula", () => {
  const glass = compactCss(loadCss("app/styles/glass.css"));

  // Fora da pílula genérica (que arredonda em 999px e aplica gradiente).
  const pillRule = findRule(glass, /\[data-surface="glass"] :is\(\.btn,[^{]*\{/);
  assert.equal(
    pillRule.includes(".calendar-nav-btn"),
    false,
    "setas não devem entrar na pílula de vidro genérica",
  );

  // Cartão plano do snapshot: fundo chapado, borda suave e brilho interno.
  assert.match(
    glass,
    /\[data-surface="glass"] :is\(\.calendar-nav-btn, \.checkbox-style-card\) \{ background: var\(--glass-surface-bg-subtle[^}]*border: 1px solid var\(--glass-border-medium\)[^}]*box-shadow: inset 0 1px 0/,
  );
  assert.match(
    glass,
    /\[data-surface="glass"] \.calendar-nav-btn:hover \{ background: var\(--glass-hover-bg\); border-color: var\(--glass-hover-border\); box-shadow: var\(--glass-hover-shadow-sm\); \}/,
  );

  // Nenhum gradiente de accent pode voltar a pintar as setas.
  const gradientRules = [
    ...glass.matchAll(/[^{}]*\.calendar-nav-btn[^{}]*\{[^}]*\}/g),
  ].map((item) => item[0]);
  const withGradient = gradientRules.filter((rule) =>
    /radial-gradient|linear-gradient/.test(rule),
  );
  assert.deepEqual(withGradient, []);
});

test("seletor de checkbox do menu de temas mantém cantos arredondados", () => {
  const components = compactCss(loadCss("app/styles/components.css"));
  const glass = compactCss(loadCss("app/styles/glass.css"));

  const base = findRule(components, /\.checkbox-style-card \{[^}]*\}/);
  assert.match(base, /rounded-lg/);

  // O raio do cartão não pode depender do token das setas: ele só existe
  // dentro de .calendar-nav-btn, então var() ali resolve para vazio e o
  // navegador zera o border-radius (cantos retos).
  const glassRules = [...glass.matchAll(/[^{}]*\.checkbox-style-card[^{}]*\{[^}]*\}/g)].map(
    (item) => item[0],
  );
  assert.notDeepEqual(glassRules, [], "glass.css precisa estilizar o cartão");
  for (const rule of glassRules) {
    assert.equal(
      rule.includes("--calendar-nav-radius"),
      false,
      `O cartão não pode usar o token das setas: ${rule}`,
    );
  }
});

test("setas do calendário recebem a textura do Pesquisar nos temas claros (desktop)", () => {
  const components = compactCss(loadCss("app/styles/components.css"));
  const layerEnd = components.indexOf('/* Modo vidro: "Páginas" e a lupa do "Pesquisar"');
  assert.notEqual(layerEnd, -1, "âncora do fim do @layer components não encontrada");

  const textureRule = components.match(
    /\[data-surface="glass"]:is\( \[data-theme="golden-hour"], \[data-theme="paper"], \[data-theme="crystal"], \[data-theme="dracula-light"] \) \.layout-desktop \.calendar-nav-btn \{[^}]*\}/,
  );
  assert.notEqual(textureRule, null, "regra de textura das setas ausente");

  // Mesmo gradiente do pill da lupa (`.header .header-search`), para a textura ficar idêntica.
  assert.match(textureRule[0], /var\(--glass-surface-top\)/);
  assert.match(textureRule[0], /var\(--glass-surface-mid\)/);
  assert.match(textureRule[0], /radial-gradient\(/);

  // Precisa ficar fora do @layer, senão o `background` do hover em glass.css
  // apaga o background-image e a textura só apareceria com o mouse fora.
  assert.equal(
    components.indexOf(textureRule[0]) > layerEnd,
    true,
    "a textura das setas precisa ficar fora do @layer components",
  );
});

test("Dia/Semana/Mês ficam só texto (sem superfície) nos temas escuros", () => {
  const glass = loadCss("app/styles/glass.css");
  const compact = compactCss(glass);
  const layerEnd = compact.indexOf('html[data-surface="glass"] .header .tab');

  // Precedência sobre o vidro genérico do @layer e sobre o switcher claro,
  // por isso a regra mora fora do layer e cita os temas escuros.
  const darkScope =
    /html\[data-surface="glass"]:is\(\s*\[data-theme="catppuccin"],\s*\[data-theme="obsidian-forge"],\s*\[data-theme="midnight"],\s*\[data-theme="dracula-night"]\s*\)\s*\.agenda-view-switcher:not\(\.agenda-view-switcher--nav\)\s*\.agenda-view-switcher-btn/;

  const rest = compact.match(
    new RegExp(`${darkScope.source}:not\\(\\.active\\) \\{([^}]*)\\}`),
  );
  assert.notEqual(rest, null, "regra de repouso dos botões escuros ausente");
  assert.match(rest[1], /background:\s*transparent;/);
  assert.match(rest[1], /background-image:\s*none;/);
  assert.match(rest[1], /box-shadow:\s*none;/);
  assert.match(rest[1], /backdrop-filter:\s*none;/);

  const hover = compact.match(
    new RegExp(`${darkScope.source}:not\\(\\.active\\):hover \\{([^}]*)\\}`),
  );
  assert.notEqual(hover, null, "regra de hover dos botões escuros ausente");
  assert.match(hover[1], /background-image:\s*none;/);
  const hoverBackgrounds = [...hover[1].matchAll(/background-color:\s*([^;]+)/g)].map(
    (item) => item[1].trim(),
  );
  assert.deepEqual(
    hoverBackgrounds.filter((value) => value !== "transparent"),
    [],
    "hover escuro não deve pintar fundo",
  );

  // Botão selecionado continua colorido, sem a textura de vidro por cima.
  const active = compact.match(
    new RegExp(`${darkScope.source}\\.active \\{([^}]*)\\}`),
  );
  assert.notEqual(active, null, "regra do botão ativo escuro ausente");
  assert.match(active[1], /linear-gradient\(/);
  assert.equal(
    active[1].includes("--glass-button-texture"),
    false,
    "o botão ativo escuro não deve carregar a textura de vidro",
  );

  // Fora do @layer, senão o vidro genérico volta a pintar os botões.
  assert.equal(compact.indexOf(rest[0]) > layerEnd, true);
});

test("barra horizontal escura: lupa, tema, rotinas e usuário usam pele fina sem vidro pesado", () => {
  const components = compactCss(loadCss("app/styles/components.css"));
  const themes = compactCss(loadCss("app/styles/themes.css"));
  const layerEnd = components.indexOf('/* Modo vidro: "Páginas" e a lupa do "Pesquisar"');
  assert.notEqual(layerEnd, -1, "âncora do fim do @layer components não encontrada");

  const darkScope = /\[data-surface="glass"]:is\( \[data-theme="dark"], \[data-theme="catppuccin"], \[data-theme="obsidian-forge"], \[data-theme="midnight"], \[data-theme="dracula-night"] \) \.header :is\(/;
  const texture = components.match(
    new RegExp(`${darkScope.source}\\.header-search,[^)]*\\.icon-btn[^{]*\\{([^}]*)\\}`),
  );
  assert.notEqual(texture, null, "regra da barra horizontal escura ausente");

  const body = texture[1];
  // Agora o botão escuro é idêntico ao card de tarefa de pendências:
  // fundo e borda do mesmo tom, sem gradiente denso de vidro.
  assert.match(body, /background:\s*var\(--glass-surface-bg-subtle/);
  assert.match(body, /border:\s*1px solid var\(--glass-border-medium\)/);
  assert.match(body, /border-radius:\s*0\.75rem/);
  assert.match(body, /box-shadow:\s*inset 0 1px 0 rgba\(255, 255, 255, 0\.35\)/);
  assert.equal(body.includes("var(--glass-surface-top)"), false, "não deve carregar gradiente de vidro pesado");

  // Precisa ficar fora do @layer, senão o vidro genérico dos .icon-btn volta
  // a pintar por cima e a textura some.
  assert.equal(components.indexOf(texture[0]) > layerEnd, true);

  // O token da linha existe nos dois tons, com a versão escura clara.
  assert.match(themes, /--glass-edge-line: rgba\(15, 23, 42, [\d.]+\);/);
  assert.match(
    themes,
    /\[data-surface="glass"]\[data-theme="dracula-night"] \{ [^}]*--glass-edge-line: rgba\(226, 232, 240, [\d.]+\);/,
  );
});

test("menu do usuário no escuro vira superfície chapada, sem luz/blur/sombra", () => {
  const components = compactCss(loadCss("app/styles/components.css"));
  const layerEnd = components.indexOf(
    '/* Modo vidro: "Páginas" e a lupa do "Pesquisar"',
  );
  assert.notEqual(layerEnd, -1, "âncora do fim do @layer components não encontrada");

  const darkScope =
    /\[data-surface="glass"]:is\( \[data-theme="dark"], \[data-theme="catppuccin"], \[data-theme="obsidian-forge"], \[data-theme="midnight"], \[data-theme="dracula-night"] \) \.user-menu-panel/;
  const rule = components.match(
    new RegExp(`${darkScope.source} \\{([^}]*)\\}`),
  );
  assert.notEqual(rule, null, "regra escura do painel do menu ausente");

  const body = rule[1];
  assert.match(body, /background:\s*var\(--color-theme-bg-secondary\);/);
  assert.match(body, /background-image:\s*none;/);
  assert.match(body, /box-shadow:\s*none;/);
  assert.match(body, /backdrop-filter:\s*none;/);
  assert.equal(
    body.includes("--glass"),
    false,
    "o painel escuro não deve carregar tokens de vidro",
  );

  // Fora do @layer para vencer o glass.css (unlayered).
  assert.equal(components.indexOf(rule[0]) > layerEnd, true);
});

test("botões do menu lateral mobile no escuro viram azulejos chapados", () => {
  const mobile = compactCss(loadCss("app/styles/mobile.css"));
  const layerEnd = mobile.indexOf(
    "Fica fora do @layer de propósito: o fundo de `.notes-container` em glass.css",
  );
  assert.notEqual(layerEnd, -1, "âncora do fim do @layer components não encontrada");

  const darkScope =
    /\[data-surface="glass"]:is\( \[data-theme="dark"], \[data-theme="catppuccin"], \[data-theme="obsidian-forge"], \[data-theme="midnight"], \[data-theme="dracula-night"] \) \.mobile-menu-item/;
  const rule = mobile.match(
    new RegExp(`${darkScope.source} \\{([^}]*)\\}`),
  );
  assert.notEqual(rule, null, "regra escura dos botões do menu lateral ausente");

  const body = rule[1];
  assert.match(body, /background-color:\s*var\(--color-theme-bg-primary\);/);
  assert.match(body, /background-image:\s*none;/);
  assert.match(body, /box-shadow:\s*none;/);
  assert.match(body, /backdrop-filter:\s*none;/);
  assert.equal(
    body.includes("--glass"),
    false,
    "o botão escuro não deve carregar tokens de vidro",
  );

  // Estados reaparecem na mesma camada (hover, ativo e foco não podem sumir).
  assert.match(
    mobile,
    new RegExp(`${darkScope.source}:hover \\{[^}]*border-color:\\s*var\\(--color-theme-accent-primary\\);`),
  );
  assert.match(
    mobile,
    new RegExp(`${darkScope.source}:active \\{[^}]*background-color:\\s*var\\(--color-theme-surface-muted\\);`),
  );
  assert.match(
    mobile,
    new RegExp(`${darkScope.source}:focus-visible \\{[^}]*box-shadow:`),
  );
  assert.match(
    mobile,
    new RegExp(`${darkScope.source}-search\\.active \\{[^}]*background-color:\\s*var\\(--color-theme-surface-muted\\);`),
  );

  // Fora do @layer para vencer a textura de vidro em camada do mobile.css.
  assert.equal(mobile.indexOf(rule[0]) > layerEnd, true);
});

test("pílula de data e botões Páginas/Painel adotam o Liquid Button em todos os temas", () => {
  const mobile = compactCss(loadCss("app/styles/mobile.css"));
  const layerEnd = mobile.indexOf(
    "Fica fora do @layer de propósito: o fundo de `.notes-container` em glass.css",
  );
  assert.notEqual(layerEnd, -1, "âncora do fim do @layer components não encontrada");

  const selector =
    /\[data-surface="glass"] :is\(\.mobile-date-pill, \.mobile-topbar-icon:not\(\.mobile-avatar-button\)\)/;
  const rule = mobile.match(
    new RegExp(`${selector.source} \\{([^}]*)\\}`),
  );
  assert.notEqual(rule, null, "regra do Liquid Button na topbar mobile ausente");

  const body = rule[1];
  assert.match(body, /background-color:\s*var\(--color-theme-bg-primary\);/);
  assert.match(body, /background-image:\s*linear-gradient\(/);
  assert.match(body, /background-size:\s*100% 0%;/);
  assert.match(body, /box-shadow:\s*none;/);
  assert.match(body, /backdrop-filter:\s*none;/);
  assert.equal(
    body.includes("--glass"),
    false,
    "a topbar com Liquid Button não deve carregar tokens de vidro",
  );
  assert.equal(
    rule[0].includes("data-theme"),
    false,
    "a regra do Liquid Button vale para todos os temas, não só escuros",
  );

  const active = mobile.match(
    new RegExp(
      `${selector.source}:is\\( :hover, :focus-visible, :active \\) \\{([^}]*)\\}`,
    ),
  );
  assert.notEqual(active, null, "estado de hover/foco/active do liquid ausente");
  assert.match(active[1], /background-size:\s*100% 100%;/);

  // Fora do @layer para vencer a textura de vidro em camada do mobile.css.
  assert.equal(mobile.indexOf(rule[0]) > layerEnd, true);
});

test("topbar mobile ganha a moldura arredondada do laboratório atrás dos controles", () => {
  const mobile = compactCss(loadCss("app/styles/mobile.css"));
  const rule = mobile.match(/\.mobile-topbar::before \{([^}]*)\}/);
  assert.notEqual(rule, null, "moldura arredondada da topbar ausente");

  const body = rule[1];
  assert.match(body, /position:\s*absolute;/);
  assert.match(body, /z-index:\s*-1;/);
  assert.match(body, /border-radius:\s*var\(--radius-glass-card\);/);
  assert.match(body, /border:\s*1px solid var\(--glass-border-soft\);/);
  assert.match(body, /radial-gradient\(/);
  assert.match(body, /var\(--color-theme-bg-secondary\)/);
  assert.match(body, /pointer-events:\s*none;/);
});
