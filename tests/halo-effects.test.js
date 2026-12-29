import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";

function load(relativePath) {
  return readFileSync(path.resolve(process.cwd(), relativePath), "utf8");
}

function compactCss(value) {
  return value.replace(/\s+/g, " ").trim();
}

const DARK_THEMES = [
  "dark",
  "catppuccin",
  "obsidian-forge",
  "midnight",
  "dracula-night",
];

test("halo.css é carregado e cobre todos os temas escuros fora do laboratório", () => {
  const app = compactCss(load("app/app.css"));
  const halo = compactCss(load("app/styles/halo.css"));

  assert.match(app, /@import "\.\/styles\/halo\.css";/);
  assert.equal(halo.includes(':root[data-surface="glass"]:not(:has(.ui-lab))'), true);
  for (const theme of DARK_THEMES) {
    assert.equal(
      halo.includes(`[data-theme="${theme}"]`),
      true,
      `tema escuro ausente: ${theme}`,
    );
  }
});

test("Halo Button: rim em gradiente mascarado e estados do laboratório", () => {
  const halo = compactCss(load("app/styles/halo.css"));

  assert.match(
    halo,
    /--halo-rim: linear-gradient\( 140deg, var\(--glass-border-bright\) 0%, transparent 34%/,
  );
  assert.match(halo, /--halo-surface: var\(--color-theme-glass\)/);
  assert.match(halo, /padding: 1\.5px;/);
  assert.match(halo, /-webkit-mask-composite: xor;/);
  assert.match(halo, /mask-composite: exclude;/);
  assert.match(halo, /opacity: 0\.62;/);
  assert.match(halo, /:hover::before,[\s\S]*?:focus-visible::before \{ opacity: 1; \}/);
  assert.match(halo, /transform: translateY\(-1px\);/);
  assert.match(halo, /transform: translateY\(0\) scale\(0\.98\);/);
  assert.match(halo, /0 0 0 4px var\(--color-theme-accent-primary\)/);

  // Estados selecionados/ativos ficam fora da pele de vidro (mantêm o acento).
  assert.match(halo, /:where\( :not\(\.active\):not\(\.is-active\)/);

  // Primários viram halo e o texto deixa de ser bg-primary.
  assert.match(
    halo,
    /\.btn-primary, \.calendar-classic-today-btn, \.mobile-fab-main, \.halo-btn/,
  );
});

test("Halo Input: borda em gradiente + preenchimento fosco nos campos", () => {
  const halo = compactCss(load("app/styles/halo.css"));

  assert.match(halo, /input:not\(\[type="checkbox"\]\)/);
  assert.match(halo, /textarea:not\(\.lab-input\), select:not\(\.lab-input\)/);
  assert.match(halo, /background-clip: padding-box, padding-box, border-box;/);
  assert.match(
    halo,
    /linear-gradient\( 135deg, color-mix\(in srgb, var\(--halo-border-strong\) 82%, transparent\) 0%, transparent 46%, color-mix\(in srgb, var\(--color-theme-accent-primary\) 34%, transparent\) 100% \)/,
  );
  assert.match(
    halo,
    /\.header-search, \.emoji-picker-search, \.mobile-search-panel, \.time-blocking-time-trigger/,
  );
  assert.match(
    halo,
    /\.header-search, \.emoji-picker-search, \.mobile-search-panel\):focus-within/,
  );
});

test("Border Beam: só o card do painel ativo recebe o efeito, em todos os temas", () => {
  const halo = compactCss(load("app/styles/halo.css"));

  assert.match(
    halo,
    /\[data-panel-card\]\[data-panel-card-active="true"\]::before/,
  );
  assert.match(halo, /background-size: 200% 100%;/);
  assert.match(halo, /animation: panel-card-beam-sweep 9s linear infinite;/);
  assert.match(halo, /@keyframes panel-card-beam-sweep/);
  assert.match(halo, /prefers-reduced-motion: reduce/);

  // O seletor do beam não depende de data-theme: vale para claro e escuro.
  const beamStart = halo.indexOf("[data-panel-card] {");
  assert.notEqual(beamStart, -1, "bloco do card do painel ausente");
  const beamEnd = halo.indexOf("@media (prefers-reduced-motion", beamStart);
  assert.notEqual(beamEnd, -1, "media de reduced-motion do beam ausente");
  assert.equal(
    halo.slice(beamStart, beamEnd).includes("data-theme"),
    false,
    "o beam deve valer em todos os temas",
  );
});

test("cards do painel marcam e o hook ativa/limpa o beam na interação", () => {
  for (const file of [
    "app/routes/painel/PanelSection.tsx",
    "app/routes/painel/PanelPending.tsx",
    "app/routes/painel/PanelDayTasks.tsx",
    "app/routes/painel/PanelRoutines.tsx",
  ]) {
    assert.equal(load(file).includes("data-panel-card"), true, file);
  }

  const view = load("app/routes/painel/PainelView.tsx");
  assert.equal(view.includes("usePanelCardInteraction"), true);

  const hook = load("app/routes/painel/usePanelCardInteraction.ts");
  assert.match(hook, /addEventListener\("pointerdown", handlePointerDown, true\)/);
  assert.match(hook, /addEventListener\("focusin", handleFocusIn, true\)/);
  assert.match(hook, /setAttribute\(ACTIVE_ATTRIBUTE, "true"\)/);
  assert.match(hook, /removeAttribute\(ACTIVE_ATTRIBUTE\)/);
  assert.match(hook, /setActiveCard\(findCard\(event\.target\)\)/);
});
