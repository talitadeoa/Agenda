import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { PANEL_WAVE_ROWS } from "../app/routes/painel/panelGreetingWaves.ts";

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

test("ondas da arte rolam um período completo e balançam na vertical", () => {
  const css = read("app/styles/painel.css");
  const tsx = read("app/routes/painel/PanelGreetingArt.tsx");
  const artCss = css.slice(
    css.indexOf(".panel-greeting-art {"),
    css.indexOf(".panel-greeting-title,"),
  );

  // A arte segue sem pontilhados nem os elementos antigos removidos.
  assert.doesNotMatch(artCss, /stroke-dasharray/);
  assert.doesNotMatch(
    tsx,
    /arc-line|shooting-star|surf--dotted|art-ring|arc-glow/,
  );

  // O loop é real: cada faixa percorre o próprio período (Q/T) e o
  // deslocamento no CSS bate com a geometria gerada.
  assert.match(artCss, /@keyframes panel-greeting-wave-drift/);
  assert.match(artCss, /@keyframes panel-greeting-wave-swell/);
  assert.match(artCss, /@keyframes panel-greeting-shore-swash/);
  assert.match(
    artCss,
    /\.panel-greeting-art-wave-row\s*\{[^}]*animation:\s*panel-greeting-wave-drift/,
  );
  assert.match(
    artCss,
    /\.panel-greeting-art-wave-bob\s*\{[^}]*animation:\s*panel-greeting-wave-swell/,
  );
  assert.match(
    artCss,
    /\.panel-greeting-art-swash\s*\{[^}]*animation:\s*panel-greeting-shore-swash/,
  );
  assert.match(
    artCss,
    /\.panel-greeting-art--paused \.panel-greeting-art-wave-row/,
  );
  assert.match(
    artCss,
    /\.panel-greeting-art--paused \.panel-greeting-art-swash/,
  );
  assert.match(
    tsx,
    /panel-greeting-art-swash[\s\S]*?panel-greeting-art-sand[\s\S]*?panel-greeting-art-surf-group[\s\S]*?panel-greeting-art-bubbles/,
  );

  const expectedPeriods = { far: 80, mid: 60, near: 70 };
  for (const row of PANEL_WAVE_ROWS) {
    assert.equal(row.period, expectedPeriods[row.name]);
    const travel = artCss.match(
      new RegExp(
        `\\.panel-greeting-art-wave-row--${row.name}\\s*\\{[^}]*--panel-wave-travel:\\s*(-?\\d+)px`,
      ),
    );
    assert.ok(travel, `faixa ${row.name} sem deslocamento no CSS`);
    assert.equal(Math.abs(Number(travel[1])), row.period);

    const startX = Number(row.line.match(/^M(-?[\d.]+) /)[1]);
    const tValues = [...row.line.matchAll(/T(-?[\d.]+) /g)].map((m) =>
      Number(m[1]),
    );
    assert.ok(startX <= -row.period, `faixa ${row.name} curta à esquerda`);
    assert.ok(
      tValues.at(-1) >= 420 + row.period,
      `faixa ${row.name} curta à direita`,
    );
    assert.match(row.band, /Z$/);
    assert.ok(row.band.endsWith(`Z`));
  }

  const reducedMotionBlock = css.slice(
    css.indexOf("@media (prefers-reduced-motion: reduce)"),
  );
  for (const selector of [
    ".panel-greeting-art-sky-layer",
    ".panel-greeting-art-astro",
    ".panel-greeting-art-reflection",
    ".panel-greeting-art-cloud",
    ".panel-greeting-art-wave-row",
    ".panel-greeting-art-wave-bob",
    ".panel-greeting-art-swash",
  ]) {
    assert.match(
      reducedMotionBlock,
      new RegExp(selector.replace(".", "\\.")),
      `${selector} sem desligamento no reduced motion`,
    );
  }
  assert.match(reducedMotionBlock, /transition:\s*none/);
  assert.match(reducedMotionBlock, /animation:\s*none/);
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
