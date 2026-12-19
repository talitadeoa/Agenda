import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

function read(relativePath) {
  return readFileSync(resolve(process.cwd(), relativePath), "utf8");
}

test("arte da saudação usa paleta própria fixa, independente do tema", () => {
  const css = read("app/styles/painel.css");
  const tsx = read("app/routes/painel/PanelGreetingArt.tsx");

  const paletteBlock = css.slice(
    css.indexOf(".panel-greeting-art {"),
    css.indexOf(".panel-greeting-art svg"),
  );
  for (const token of [
    "--panel-art-sun",
    "--panel-art-sun-soft",
    "--panel-art-moon",
    "--panel-art-moon-cool",
    "--panel-art-star",
    "--panel-art-cloud",
    "--panel-art-hill-far",
  ]) {
    assert.match(paletteBlock, new RegExp(`${token}:\\s*#`), `token ${token} sem cor fixa`);
  }

  for (const className of [
    "panel-greeting-art-halo",
    "panel-greeting-art-halo-soft",
    "panel-greeting-art-ring",
  ]) {
    assert.match(
      css,
      new RegExp(`\\.${className}\\s*\\{[^}]*var\\(--panel-art-(?:sun|sun-soft)\\)`),
      `.${className} não usa a paleta própria`,
    );
  }

  assert.match(tsx, /id="panel-greeting-sun-gradient"/);
  assert.match(tsx, /id="panel-greeting-moon-gradient"/);
  assert.match(css, /\.panel-greeting-art-moon-lit\s*\{[^}]*fill:\s*url\(#panel-greeting-moon-gradient\)/);
  assert.doesNotMatch(css, /var\(--color-theme-sun\)/);
});

test("arte da saudação anima em movimento suave e desliga com reduced motion", () => {
  const css = read("app/styles/painel.css");

  for (const keyframes of [
    "panel-greeting-breathe",
    "panel-greeting-orbit",
    "panel-greeting-shine",
    "panel-greeting-cloud-drift",
    "panel-greeting-star-twinkle",
    "panel-greeting-star-drift",
    "panel-greeting-bird-glide",
    "panel-greeting-float",
    "panel-greeting-arc-flow",
    "panel-greeting-shooting-star",
  ]) {
    assert.match(
      css,
      new RegExp(`@keyframes ${keyframes}\\b`),
      `keyframes ${keyframes} ausentes`,
    );
  }

  const reducedMotionBlock = css.slice(
    css.indexOf("@media (prefers-reduced-motion: reduce)"),
  );
  assert.match(
    reducedMotionBlock,
    /\.panel-greeting-art-star[\s\S]*?animation:\s*none/,
    "arte da saudação continua animando com reduced motion",
  );
  for (const selector of [
    ".panel-greeting-art-astro",
    ".panel-greeting-art-sun-rays",
    ".panel-greeting-art-moon-body",
    ".panel-greeting-art-stars",
    ".panel-greeting-art-shooting-star",
    ".panel-greeting-art-arc-line",
  ]) {
    assert.match(
      reducedMotionBlock,
      new RegExp(selector.replace(".", "\\.")),
      `${selector} sem desligamento no reduced motion`,
    );
  }
});

test("arte da saudação tem variações de CSS para todos os períodos do dia", () => {
  const css = read("app/styles/painel.css");
  const tsx = read("app/routes/painel/PanelGreetingArt.tsx");

  assert.match(tsx, /className="panel-greeting-art" data-time=\{period\}/);
  assert.match(tsx, /panel-greeting-art-astro--sun/);
  assert.match(tsx, /panel-greeting-art-astro--moon/);

  for (const period of ["dawn", "morning", "afternoon", "dusk", "night"]) {
    assert.match(
      css,
      new RegExp(`\\.panel-greeting-art\\[data-time="${period}"\\]`),
      `período ${period} sem regra de arte no CSS`,
    );
  }
});
