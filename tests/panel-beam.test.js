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

test("panel-beam.css é carregado no app", () => {
  const app = compactCss(load("app/app.css"));
  assert.match(app, /@import "\.\/styles\/panel-beam\.css";/);
});

test("Border Beam: só o card do painel ativo recebe o efeito, em todos os temas", () => {
  const css = compactCss(load("app/styles/panel-beam.css"));

  assert.match(
    css,
    /\[data-panel-card\]\[data-panel-card-active="true"\]::before/,
  );
  assert.match(css, /padding: 1\.5px;/);
  assert.match(css, /background-size: 200% 100%;/);
  assert.match(css, /animation: panel-card-beam-sweep 9s linear infinite;/);
  assert.match(css, /@keyframes panel-card-beam-sweep/);
  assert.match(css, /prefers-reduced-motion: reduce/);

  // O seletor do beam não depende de data-theme: vale para claro e escuro.
  const beamStart = css.indexOf("[data-panel-card] {");
  assert.notEqual(beamStart, -1, "bloco do card do painel ausente");
  const beamEnd = css.indexOf("@media (prefers-reduced-motion", beamStart);
  assert.notEqual(beamEnd, -1, "media de reduced-motion do beam ausente");
  assert.equal(
    css.slice(beamStart, beamEnd).includes("data-theme"),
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
