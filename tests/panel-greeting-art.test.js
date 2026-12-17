import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

function read(relativePath) {
  return readFileSync(resolve(process.cwd(), relativePath), "utf8");
}

test("sol e luzes da arte da saudação usam o amarelo fixo do tema", () => {
  const css = read("app/styles/painel.css");

  for (const className of [
    "panel-greeting-art-sun",
    "panel-greeting-art-halo",
    "panel-greeting-art-halo-soft",
  ]) {
    assert.match(
      css,
      new RegExp(`\\.${className}\\s*\\{[^}]*fill:\\s*var\\(--color-theme-sun\\)`),
      `luz do sol sem amarelo fixo em .${className}`,
    );
  }

  for (const className of [
    "panel-greeting-art-ring",
    "panel-greeting-art-ring--outer",
  ]) {
    assert.match(
      css,
      new RegExp(`\\.${className}\\s*\\{[^}]*stroke:\\s*var\\(--color-theme-sun\\)`),
      `anel de luz sem amarelo fixo em .${className}`,
    );
  }
});

test("arte da saudação anima em movimento suave e desliga com reduced motion", () => {
  const css = read("app/styles/painel.css");

  for (const keyframes of [
    "panel-greeting-breathe",
    "panel-greeting-orbit",
    "panel-greeting-shine",
    "panel-greeting-cloud-drift",
    "panel-greeting-star-twinkle",
    "panel-greeting-bird-glide",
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
});

test("arte da saudação tem variações de CSS para todos os períodos do dia", () => {
  const css = read("app/styles/painel.css");
  const tsx = read("app/routes/painel/PanelGreetingArt.tsx");

  for (const period of ["dawn", "morning", "afternoon", "dusk", "night"]) {
    assert.match(
      tsx,
      new RegExp(`${period}:\\s*"translate`),
      `período ${period} sem transformação do sol/lua`,
    );
    assert.match(
      css,
      new RegExp(`\\.panel-greeting-art\\[data-time="${period}"\\]`),
      `período ${period} sem regra de arte no CSS`,
    );
  }
});
