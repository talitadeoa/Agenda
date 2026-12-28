import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { PANEL_WAVE_ROWS } from "../app/routes/painel/panelGreetingWaves.ts";
import {
  PALM_LEFT,
  PALM_RIGHT,
  buildPalmFrond,
} from "../app/routes/painel/panelGreetingPalms.ts";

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
    /arc-line|surf--dotted|art-ring|arc-glow/,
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

test("estrelas cadentes aparecem de vez em quando só no entardecer e à noite", () => {
  const css = read("app/styles/painel.css");
  const tsx = read("app/routes/painel/PanelGreetingArt.tsx");
  const artCss = css.slice(
    css.indexOf(".panel-greeting-art {"),
    css.indexOf(".panel-greeting-title,"),
  );

  assert.match(tsx, /panel-greeting-art-shooting-stars/);
  assert.match(tsx, /panel-greeting-art-shooting-star--\$\{star\.name\}/);
  assert.match(artCss, /@keyframes panel-greeting-shooting-star/);
  assert.match(
    artCss,
    /\.panel-greeting-art-shooting-star\s*\{[^}]*opacity:\s*0/,
  );
  assert.match(
    artCss,
    /0%,\s*94%\s*\{[^}]*opacity:\s*0/,
    "estrela cadente precisa ficar escondida na maior parte do ciclo",
  );
  assert.match(
    artCss,
    /\.panel-greeting-art\[data-time="dusk"\] \.panel-greeting-art-shooting-star,\s*\.panel-greeting-art\[data-time="night"\] \.panel-greeting-art-shooting-star\s*\{[^}]*animation:\s*panel-greeting-shooting-star/,
  );
  assert.match(artCss, /animation-duration:\s*21s/);
  assert.match(artCss, /animation-delay:\s*-9s/);
  for (const period of ["dawn", "morning", "afternoon"]) {
    assert.doesNotMatch(
      artCss,
      new RegExp(`data-time="${period}"\\][^{]*shooting-star`),
      `estrela cadente não deve aparecer em ${period}`,
    );
  }
  assert.match(
    artCss,
    /\.panel-greeting-art--paused \.panel-greeting-art-shooting-star/,
  );

  const reducedMotionBlock = css.slice(
    css.indexOf("@media (prefers-reduced-motion: reduce)"),
  );
  assert.match(reducedMotionBlock, /\.panel-greeting-art-shooting-star/);
});

test("palmeiras na areia balançam com paleta própria e pausam juntas", () => {
  const css = read("app/styles/painel.css");
  const tsx = read("app/routes/painel/PanelGreetingArt.tsx");
  const artCss = css.slice(
    css.indexOf(".panel-greeting-art {"),
    css.indexOf(".panel-greeting-title,"),
  );
  const paletteBlock = css.slice(
    css.indexOf(".panel-greeting-art {"),
    css.indexOf(".panel-greeting-art svg"),
  );

  for (const token of [
    "--panel-art-palm-trunk-dark",
    "--panel-art-palm-trunk",
    "--panel-art-palm-trunk-light",
    "--panel-art-palm-leaf-dark",
    "--panel-art-palm-leaf",
    "--panel-art-palm-leaf-light",
  ]) {
    assert.match(paletteBlock, new RegExp(`${token}:\\s*#`), `token ${token} sem cor fixa`);
  }

  assert.match(tsx, /panel-greeting-art-palms/);
  assert.match(tsx, /PALMS\.map/);
  assert.match(tsx, /panel-greeting-art-palm--\$\{palm\.name\}/);
  assert.match(tsx, /panel-greeting-art-palm-trunk/);
  assert.match(tsx, /panel-greeting-palm-trunk-gradient/);
  assert.match(tsx, /panel-greeting-art-palm-rings/);
  assert.match(tsx, /panel-greeting-art-palm-trunk-highlight/);
  assert.match(tsx, /panel-greeting-art-palm-spine/);
  assert.match(tsx, /panel-greeting-art-palm-frond--\$\{frond\.tone\}/);
  assert.match(tsx, /panel-greeting-art-palm-fronds--\$\{palm\.name\}/);
  assert.match(tsx, /panel-greeting-art-palm-frond-group/);
  assert.match(tsx, /panel-greeting-art-palm-nuts/);
  assert.match(tsx, /geometry\.fronds\.map/);
  assert.match(tsx, /geometry\.nuts\.map/);
  assert.match(tsx, /PALM_LEFT/);
  assert.match(tsx, /PALM_RIGHT/);

  // Palmeiras próximas da câmera: bases abaixo da borda inferior, escalas
  // grandes e posições/tamanhos diferentes entre as duas.
  assert.match(tsx, /x:\s*4,\s*y:\s*220,\s*scale:\s*1\.52/);
  assert.match(tsx, /x:\s*410,\s*y:\s*224,\s*scale:\s*1\.42/);
  assert.doesNotMatch(tsx, /mirror/);

  assert.match(artCss, /@keyframes panel-greeting-palm-sway/);
  assert.match(artCss, /@keyframes panel-greeting-palm-frond-sway/);
  assert.match(artCss, /@keyframes panel-greeting-palm-leaf-flex/);
  assert.match(
    artCss,
    /\.panel-greeting-art-palm\s*\{[^}]*transform-origin:\s*0 0;[^}]*animation:\s*panel-greeting-palm-sway/,
    "palmeira precisa girar a partir da base",
  );
  assert.match(
    artCss,
    /\.panel-greeting-art-palm-fronds\s*\{[^}]*transform-origin:\s*0 0;[^}]*animation:\s*panel-greeting-palm-frond-sway/,
    "folhas precisam girar a partir da copa",
  );
  assert.match(
    artCss,
    /\.panel-greeting-art-palm-frond-group\s*\{[^}]*transform-origin:\s*0 0;[^}]*animation:\s*panel-greeting-palm-leaf-flex/,
    "cada folha precisa flexar a partir da própria raiz",
  );
  assert.match(artCss, /\.panel-greeting-art-palm\s*\{[^}]*animation:\s*panel-greeting-palm-sway 8\.6s/);
  assert.match(artCss, /\.panel-greeting-art-palm--right\s*\{[^}]*animation-duration:\s*6\.8s/);
  assert.match(artCss, /\.panel-greeting-art-palm-fronds--right\s*\{[^}]*animation-duration:\s*4\.3s/);
  assert.match(artCss, /\.panel-greeting-art-palm-frond-group:nth-child\(8\)/);
  assert.match(artCss, /\.panel-greeting-art-palm-frond-group:nth-child\(11\)/);
  assert.match(
    artCss,
    /\.panel-greeting-art--paused \.panel-greeting-art-palm,/,
  );
  assert.match(
    artCss,
    /\.panel-greeting-art--paused \.panel-greeting-art-palm-fronds/,
  );
  assert.match(
    artCss,
    /\.panel-greeting-art--paused \.panel-greeting-art-palm-frond-group/,
  );
  assert.match(
    artCss,
    /\.panel-greeting-art\[data-time="night"\] \.panel-greeting-art-palms\s*\{[^}]*opacity:/,
    "palmeiras devem escurecer à noite",
  );
  assert.match(
    artCss,
    /\.panel-greeting-art-palm-trunk\s*\{[^}]*fill:\s*url\(#panel-greeting-palm-trunk-gradient\)/,
  );
  assert.match(artCss, /\.panel-greeting-art-palm-rings\s*\{[^}]*stroke:\s*var\(--panel-art-palm-trunk-dark\)/);
  assert.match(artCss, /\.panel-greeting-art-palm-trunk-highlight\s*\{[^}]*stroke:\s*var\(--panel-art-palm-trunk-light\)/);
  assert.match(artCss, /\.panel-greeting-art-palm-frond\s*\{[^}]*var\(--panel-art-palm-leaf\)/);
  assert.match(
    artCss,
    /\.panel-greeting-art-palm-frond--back\s*\{[^}]*var\(--panel-art-palm-leaf-dark\)/,
  );
  assert.match(artCss, /\.panel-greeting-art-palm-spine\s*\{[^}]*var\(--panel-art-palm-leaf-dark\)/);
  assert.match(
    artCss,
    /\.panel-greeting-art-palm-frond--light\s*\{[^}]*var\(--panel-art-palm-leaf-light\)/,
  );

  // Geometria realista: tronco com anéis e folhas com folíolos gerados.
  assert.ok(PALM_LEFT.rings.length >= 5);
  assert.ok(PALM_RIGHT.rings.length >= 5);
  assert.equal(PALM_LEFT.fronds.length, 11);
  assert.equal(PALM_RIGHT.fronds.length, 9);
  assert.equal(PALM_LEFT.nuts.length, 3);
  assert.equal(PALM_RIGHT.nuts.length, 4);

  // As duas palmeiras precisam ser desenhos distintos, não cópias espelhadas.
  assert.notEqual(PALM_LEFT.trunkPath, PALM_RIGHT.trunkPath);
  assert.notEqual(PALM_LEFT.crown.x, PALM_RIGHT.crown.x);
  assert.notEqual(PALM_LEFT.crown.y, PALM_RIGHT.crown.y);
  assert.notDeepEqual(PALM_LEFT.rings, PALM_RIGHT.rings);
  assert.notDeepEqual(
    PALM_LEFT.fronds.map((frond) => frond.spine),
    PALM_RIGHT.fronds.map((frond) => frond.spine),
  );
  assert.deepEqual(
    new Set(PALM_LEFT.fronds.map((frond) => frond.tone)),
    new Set(["back", "mid", "light"]),
  );

  for (const palm of [PALM_LEFT, PALM_RIGHT]) {
    for (const frond of palm.fronds) {
      assert.ok(frond.spine.startsWith("M0 0Q"), "nervura sai da copa");
      const leaflets = frond.d.match(/M/g) ?? [];
      assert.ok(
        leaflets.length >= 28,
        "folha deve ter folíolos dos dois lados",
      );
      assert.ok(frond.d.endsWith("Z"));
    }
  }
  const sample = buildPalmFrond({
    angle: 0,
    length: 40,
    droop: 0.2,
    width: 8,
    leaflets: 4,
    tone: "mid",
  });
  assert.equal(sample.d.match(/M/g).length, 8);

  const reducedMotionBlock = css.slice(
    css.indexOf("@media (prefers-reduced-motion: reduce)"),
  );
  for (const selector of [
    ".panel-greeting-art-palm",
    ".panel-greeting-art-palm-fronds",
    ".panel-greeting-art-palm-frond-group",
  ]) {
    assert.match(
      reducedMotionBlock,
      new RegExp(selector.replace(".", "\\.")),
      `${selector} sem desligamento no reduced motion`,
    );
  }
});

test("citação fica logo abaixo da saudação, sobre o céu", () => {
  const css = read("app/styles/painel.css");
  const quoteBlock = css.slice(
    css.indexOf(".panel-quote {"),
    css.indexOf(".panel-quote-body {"),
  );
  assert.match(quoteBlock, /margin:\s*10px 0 0;/);
  assert.doesNotMatch(css, /margin:\s*auto 0 0;/);

  const compactBlock = css.slice(
    css.indexOf("@media (max-width: 1024px)"),
    css.indexOf("@media (max-width: 560px)"),
  );
  const compactQuote = compactBlock.slice(
    compactBlock.indexOf(".panel-quote {"),
    compactBlock.indexOf(".panel-quote-text {"),
  );
  assert.match(compactQuote, /margin-top:\s*8px;/);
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
