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
    "--panel-art-sea-top",
    "--panel-art-sea-bottom",
    "--panel-art-sand-top",
    "--panel-art-sand-bottom",
    "--panel-art-foam",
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
  assert.match(tsx, /id="panel-greeting-sea-gradient"/);
  assert.match(tsx, /id="panel-greeting-sand-gradient"/);
  assert.match(tsx, /panel-greeting-art-sea/);
  assert.match(tsx, /panel-greeting-art-sand/);
  assert.match(tsx, /panel-greeting-art-wave-row/);
  assert.match(tsx, /panel-greeting-art-wave-band/);
  assert.match(tsx, /panel-greeting-art-wave-line/);
  assert.match(tsx, /panel-greeting-art-glint/);
  assert.match(tsx, /panel-greeting-art-surf/);
  assert.match(tsx, /panel-greeting-art-bubble/);
  assert.match(tsx, /previousWidthRef/);
  assert.match(tsx, /transition:\s*"none"/);
  assert.match(css, /\.panel-greeting-art-moon-lit\s*\{[^}]*fill:\s*url\(#panel-greeting-moon-gradient\)/);
  assert.doesNotMatch(css, /var\(--color-theme-sun\)/);

  assert.match(read("app/routes/painel/PanelGreeting.tsx"), /computeMoonSkyRoute/);
  assert.match(tsx, /resolvePanelSkyState\(hours, skyWidth, moonRoute\)/);
  assert.match(tsx, /panel-greeting-art-reflection--sun/);
  assert.match(tsx, /panel-greeting-art-reflection--moon/);
});

test("céu da arte é próprio de cada período e não segue o tema", () => {
  const css = read("app/styles/painel.css");
  const tsx = read("app/routes/painel/PanelGreetingArt.tsx");

  assert.match(tsx, /id=\{`panel-greeting-sky-\$\{skyPeriod\}`\}/);
  assert.match(tsx, /panel-greeting-art-sky-layer--\$\{skyPeriod\}/);
  assert.match(tsx, /SKY_GRADIENT_STOPS/);
  assert.match(tsx, /ResizeObserver/);
  assert.match(tsx, /viewBox=\{`0 0 \$\{skyWidth\} \$\{VIEWBOX_HEIGHT\}`\}/);
  assert.match(css, /\.panel-greeting-art-sky-layer\s*\{[^}]*opacity:\s*0/);
  for (const period of ["dawn", "morning", "afternoon", "dusk", "night"]) {
    assert.match(
      css,
      new RegExp(
        `\\.panel-greeting-art\\[data-time="${period}"\\] \\.panel-greeting-art-sky-layer--${period}`,
      ),
      `camada de céu ${period} não aparece no período`,
    );
    assert.match(
      css,
      new RegExp(
        `\\.panel-greeting\\[data-time="${period}"\\]\\s*\\{[^}]*--panel-greeting-ink:`,
      ),
      `período ${period} sem cor de texto própria`,
    );
  }
  assert.match(
    css,
    /\.panel-greeting\s*\{[^}]*background-color:\s*var\(--panel-greeting-fallback\)/,
    "cartão da saudação ainda depende do fundo do tema",
  );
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
    "panel-greeting-wave-roll",
    "panel-greeting-glint",
    "panel-greeting-reflection-shimmer",
    "panel-greeting-surf",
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
    ".panel-greeting-art-sky-layer",
    ".panel-greeting-art-astro",
    ".panel-greeting-art-sun-rays",
    ".panel-greeting-art-moon-body",
    ".panel-greeting-art-stars",
    ".panel-greeting-art-shooting-star",
    ".panel-greeting-art-arc-line",
    ".panel-greeting-art-wave-row",
    ".panel-greeting-art-glint",
    ".panel-greeting-art-reflection",
    ".panel-greeting-art-reflection-row",
    ".panel-greeting-art-surf",
    ".panel-greeting-art-bubble",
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

  assert.match(tsx, /className="panel-greeting-art"[\s\S]*?data-time=\{period\}/);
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
