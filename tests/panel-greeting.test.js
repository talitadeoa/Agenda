import test from "node:test";
import assert from "node:assert/strict";

import { read } from "./helpers/source.js";
import { PANEL_WAVE_ROWS } from "../app/routes/painel/panelGreetingWaves.ts";
import {
  PALM_LEFT,
  PALM_RIGHT,
  buildPalmFrond,
} from "../app/routes/painel/panelGreetingPalms.ts";
import {
  NEUTRAL_WIND_KMH,
  fetchPanelWeather,
  resolvePanelWeatherKind,
} from "../app/api/weather.ts";
import { computeMoonSkyRoute } from "../app/api/lunar.ts";
import {
  normalizePanelClock,
  pointOnPanelSkyArc,
  resolvePanelMoonPath,
  resolvePanelSkyArcPath,
  resolvePanelSkyState,
} from "../app/routes/painel/panelGreetingSky.ts";
import { resolvePanelWindVisual } from "../app/routes/painel/panelGreetingWind.ts";
import {
  PANEL_OBSERVER_LATITUDE,
  PANEL_OBSERVER_LONGITUDE,
  computePanelConstellationSky,
} from "../app/api/constellations.ts";
import {
  PANEL_CATALOG_CONSTELLATIONS,
  PANEL_CATALOG_FIELD_STAR_COUNT,
  PANEL_CATALOG_STARS,
} from "../app/api/constellationCatalog.ts";
import {
  PANEL_CONSTELLATION_WINDOW,
  projectPanelConstellationSky,
  wrapPanelAzimuth,
} from "../app/routes/painel/panelGreetingConstellations.ts";
import { testGroup } from "./helpers/test.js";

function cubicAt(p0, p1, p2, p3, t) {
  const inv = 1 - t;
  return {
    x:
      inv ** 3 * p0.x +
      3 * inv ** 2 * t * p1.x +
      3 * inv * t ** 2 * p2.x +
      t ** 3 * p3.x,
    y:
      inv ** 3 * p0.y +
      3 * inv ** 2 * t * p1.y +
      3 * inv * t ** 2 * p2.y +
      t ** 3 * p3.y,
  };
}

function quadraticAt(p0, p1, p2, t) {
  const inv = 1 - t;
  return {
    x: inv ** 2 * p0.x + 2 * inv * t * p1.x + t ** 2 * p2.x,
    y: inv ** 2 * p0.y + 2 * inv * t * p1.y + t ** 2 * p2.y,
  };
}

function trunkPolygon(trunkPath) {
  const n = trunkPath.match(/-?\d+(?:\.\d+)?/g).map(Number);
  assert.equal(n.length, 16, "formato do tronco mudou");
  const left = [
    { x: n[0], y: n[1] },
    { x: n[2], y: n[3] },
    { x: n[4], y: n[5] },
    { x: n[6], y: n[7] },
  ];
  const right = [
    { x: n[8], y: n[9] },
    { x: n[10], y: n[11] },
    { x: n[12], y: n[13] },
    { x: n[14], y: n[15] },
  ];
  const polygon = [];
  for (let i = 0; i <= 80; i += 1) {
    polygon.push(cubicAt(...left, i / 80));
  }
  for (let i = 0; i <= 80; i += 1) {
    polygon.push(cubicAt(...right, i / 80));
  }
  return polygon;
}

function pointInPolygon(x, y, polygon) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i, i += 1) {
    const a = polygon[i];
    const b = polygon[j];
    const crosses =
      a.y > y !== b.y > y &&
      x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y || 1e-9) + a.x;
    if (crosses) inside = !inside;
  }
  return inside;
}

function distanceToPolygon(x, y, polygon) {
  let best = Infinity;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i, i += 1) {
    const a = polygon[j];
    const b = polygon[i];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / len));
    const px = a.x + t * dx;
    const py = a.y + t * dy;
    best = Math.min(best, Math.hypot(x - px, y - py));
  }
  return best;
}

function assertClose(actual, expected, epsilon = 0.001) {
  assert.ok(
    Math.abs(actual - expected) <= epsilon,
    `esperado ${expected}, recebido ${actual}`,
  );
}

function makeSky(stars, constellations, fieldStarIndices = []) {
  return { stars, constellations, fieldStarIndices };
}

function artCssFrom(css) {
  return css.slice(
    css.indexOf(".panel-greeting-art {"),
    css.indexOf(".panel-greeting-title,"),
  );
}

function paletteBlockFrom(css) {
  return css.slice(
    css.indexOf(".panel-greeting-art {"),
    css.indexOf(".panel-greeting-art svg"),
  );
}

function reducedMotionBlockFrom(css) {
  return css.slice(
    css.indexOf("@media (prefers-reduced-motion: reduce)"),
  );
}

function assertPaletteTokens(paletteBlock, tokens, suffix) {
  for (const token of tokens) {
    assert.match(
      paletteBlock,
      new RegExp(`${token}:\\s*#`),
      `token ${token} ${suffix}`,
    );
  }
}

function assertGradientIds(source, gradientIds) {
  for (const gradientId of gradientIds) {
    assert.match(source, new RegExp(`id="${gradientId}"`));
  }
}

function assertSelectorsPresent(source, selectors, describe) {
  for (const selector of selectors) {
    assert.match(
      source,
      new RegExp(selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")),
      typeof describe === "function" ? describe(selector) : undefined,
    );
  }
}

function assertReducedMotionSelectors(block, selectors) {
  for (const selector of selectors) {
    assert.match(
      block,
      new RegExp(selector.replace(".", "\\.")),
      `${selector} sem desligamento no reduced motion`,
    );
  }
}

function panelArtFixture() {
  const css = read("app/styles/painel.css");
  const tsx = read("app/routes/painel/PanelGreetingArt.tsx");
  return {
    css,
    tsx,
    artCss: artCssFrom(css),
    paletteBlock: paletteBlockFrom(css),
  };
}

testGroup("panel-greeting: arte da saudação usa paleta própria fixa, independente do tema (+2)", [
  ["arte da saudação usa paleta própria fixa, independente do tema", () => {
  const { css, tsx } = panelArtFixture();

  const paletteBlock = paletteBlockFrom(css);
  assertPaletteTokens(paletteBlock, [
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
  ], "sem cor fixa");

  for (const [className, gradientId, token] of [
    [
      "panel-greeting-art-halo",
      "panel-greeting-sun-halo-gradient",
      "sun",
    ],
    [
      "panel-greeting-art-halo-soft",
      "panel-greeting-sun-halo-soft-gradient",
      "sun-soft",
    ],
  ]) {
    assertGradientIds(tsx, [gradientId]);
    assert.match(
      css,
      new RegExp(
        `\\.${className}\\s*\\{[^}]*fill:\\s*url\\(#${gradientId}\\)`,
      ),
      `.${className} não usa o gradiente próprio`,
    );
    assert.match(
      css,
      new RegExp(
        `\\.${className}-stop-core\\s*\\{[^}]*var\\(--panel-art-${token}\\)`,
      ),
      `.${className} não usa a paleta própria`,
    );
  }
  assert.match(tsx, /id="panel-greeting-moon-glow-gradient"/);
  assert.match(
    css,
    /\.panel-greeting-art-moon-glow\s*\{[^}]*fill:\s*url\(#panel-greeting-moon-glow-gradient\)/,
  );
  assert.match(
    css,
    /\.panel-greeting-art-moon-glow-stop-core\s*\{[^}]*var\(--panel-art-moon-cool\)/,
  );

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
}],
  ["céu da arte é próprio de cada período e não segue o tema", () => {
  const { css, tsx } = panelArtFixture();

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
}],
  ["ondas da arte rolam um período completo e balançam na vertical", () => {
  const { css, tsx, artCss } = panelArtFixture();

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

  const reducedMotionBlock = reducedMotionBlockFrom(css);
  assertReducedMotionSelectors(reducedMotionBlock, [
    ".panel-greeting-art-sky-layer",
    ".panel-greeting-art-astro",
    ".panel-greeting-art-reflection",
    ".panel-greeting-art-cloud",
    ".panel-greeting-art-wave-row",
    ".panel-greeting-art-wave-bob",
    ".panel-greeting-art-swash",
  ]);
  assert.match(reducedMotionBlock, /transition:\s*none/);
  assert.match(reducedMotionBlock, /animation:\s*none/);
}],
]);

testGroup("panel-greeting: estrelas cadentes aparecem de vez em quando só no entardecer e à noite (+2)", [
  ["estrelas cadentes aparecem de vez em quando só no entardecer e à noite", () => {
  const { css, tsx, artCss } = panelArtFixture();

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

  const reducedMotionBlock = reducedMotionBlockFrom(css);
  assert.match(reducedMotionBlock, /\.panel-greeting-art-shooting-star/);
}],
  ["palmeiras na areia balançam com paleta própria e pausam juntas", () => {
  const { css, tsx, artCss, paletteBlock } = panelArtFixture();

  assertPaletteTokens(paletteBlock, [
    "--panel-art-palm-trunk-dark",
    "--panel-art-palm-trunk",
    "--panel-art-palm-trunk-light",
    "--panel-art-palm-nut-pore",
    "--panel-art-palm-nut-shine",
    "--panel-art-palm-leaf-dark",
    "--panel-art-palm-leaf",
    "--panel-art-palm-leaf-light",
    "--panel-art-palm-leaf-shadow",
    "--panel-art-palm-leaf-spot",
    "--panel-art-palm-leaf-spot-light",
  ], "sem cor fixa");

  assert.match(tsx, /panel-greeting-art-palms/);
  assert.match(tsx, /PALMS\.map/);
  assert.match(tsx, /panel-greeting-art-palm--\$\{palm\.name\}/);
  assert.match(tsx, /panel-greeting-art-palm-trunk/);
  assert.match(tsx, /panel-greeting-palm-trunk-gradient/);
  assert.match(tsx, /panel-greeting-art-palm-rings/);
  assert.match(tsx, /panel-greeting-art-palm-trunk-highlight/);
  assert.match(tsx, /panel-greeting-art-palm-spine/);
  assert.match(tsx, /panel-greeting-art-palm-frond-shade/);
  assert.match(tsx, /d=\{frond\.shade\}/);
  assert.match(tsx, /panel-greeting-art-palm-frond-spot/);
  assert.match(tsx, /d=\{frond\.spots\}/);
  assert.match(tsx, /panel-greeting-art-palm-frond-spot--light/);
  assert.match(tsx, /d=\{frond\.spotsLight\}/);
  assert.match(tsx, /panel-greeting-art-palm-frond--\$\{frond\.tone\}/);
  assert.match(tsx, /panel-greeting-art-palm-fronds--\$\{palm\.name\}/);
  assert.match(tsx, /panel-greeting-art-palm-frond-group/);
  assert.match(tsx, /panel-greeting-art-palm-nuts/);
  assert.match(tsx, /geometry\.fronds\.map/);
  assert.match(tsx, /geometry\.nuts\.map/);
  assert.match(tsx, /panel-greeting-palm-nut-gradient/);
  assert.match(tsx, /panel-greeting-art-palm-nut-skin/);
  assert.match(tsx, /nut\.dots\.map/);
  assert.match(tsx, /panel-greeting-art-palm-nut-dot--\$\{dot\.tone\}/);
  assert.match(tsx, /PALM_LEFT/);
  assert.match(tsx, /PALM_RIGHT/);

  // Cada tronco tem clipPath próprio aplicado aos anéis e ao brilho, então
  // nenhum traço consegue escapar do contorno do tronco.
  assert.match(
    tsx,
    /id=\{`panel-greeting-palm-trunk-clip-\$\{palm\.name\}`\}[\s\S]*?palm\.geometry\.trunkPath/,
    "clipPath do tronco precisa reutilizar o contorno real",
  );
  assert.match(
    tsx,
    /className="panel-greeting-art-palm-rings"[\s\S]*?clipPath=\{`url\(#panel-greeting-palm-trunk-clip-\$\{palm\.name\}\)`\}/,
    "anéis do tronco precisam ser recortados pelo tronco",
  );
  assert.match(
    tsx,
    /className="panel-greeting-art-palm-trunk-highlight"[\s\S]*?clipPath=\{`url\(#panel-greeting-palm-trunk-clip-\$\{palm\.name\}\)`\}/,
    "brilho do tronco precisa ser recortado pelo tronco",
  );

  // Palmeiras em primeiro plano com metade do tamanho anterior: bases um
  // pouco abaixo da borda inferior e tamanhos diferentes entre as duas.
  assert.match(tsx, /x:\s*4,\s*y:\s*208,\s*scale:\s*0\.76/);
  assert.match(tsx, /x:\s*410,\s*y:\s*210,\s*scale:\s*0\.71/);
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
  assert.match(artCss, /\.panel-greeting-art-palm\s*\{[^}]*will-change:\s*transform/);
  assert.match(artCss, /\.panel-greeting-art-palm-fronds\s*\{[^}]*will-change:\s*transform/);

  // Rajadas assimétricas com amplitudes próprias por folha: os keyframes não
  // são só um "from/to" espelhado.
  const palmSway = artCss.slice(
    artCss.indexOf("@keyframes panel-greeting-palm-sway"),
    artCss.indexOf("@keyframes panel-greeting-palm-frond-sway"),
  );
  assert.match(palmSway, /38%\s*\{/);
  assert.match(palmSway, /72%\s*\{/);
  const frondSway = artCss.slice(
    artCss.indexOf("@keyframes panel-greeting-palm-frond-sway"),
    artCss.indexOf("@keyframes panel-greeting-palm-leaf-flex"),
  );
  assert.match(frondSway, /34%\s*\{/);
  assert.match(frondSway, /68%\s*\{/);
  const leafFlex = artCss.slice(
    artCss.indexOf("@keyframes panel-greeting-palm-leaf-flex"),
    artCss.indexOf('.panel-greeting-art[data-time="night"] .panel-greeting-art-palms'),
  );
  assert.match(leafFlex, /var\(--frond-flex-a[,)]/);
  assert.match(leafFlex, /var\(--frond-flex-b[,)]/);
  assert.match(
    artCss,
    /\.panel-greeting-art-palm-frond-group:nth-child\(2\)\s*\{[^}]*--frond-flex-b:/,
    "cada folha precisa de amplitude própria no balanço",
  );
  assert.match(
    artCss,
    /\.panel-greeting-art--paused \.panel-greeting-art-palm-frond-group\s*\{[^}]*will-change:\s*auto/,
    "pausa fora da tela deve liberar as camadas de composição",
  );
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
  assert.match(
    artCss,
    /\.panel-greeting-art-palm-frond-shade\s*\{[^}]*fill:\s*var\(--panel-art-palm-leaf-shadow\)/,
  );
  assert.match(
    artCss,
    /\.panel-greeting-art-palm-frond-spot\s*\{[^}]*fill:\s*var\(--panel-art-palm-leaf-spot\)/,
  );
  assert.match(
    artCss,
    /\.panel-greeting-art-palm-frond-spot--light\s*\{[^}]*fill:\s*var\(--panel-art-palm-leaf-spot-light\)/,
  );
  assert.match(
    artCss,
    /\.panel-greeting-art-palm-nut-stop-light\s*\{[^}]*stop-color:\s*var\(--panel-art-palm-trunk-light\)/,
  );
  assert.match(
    artCss,
    /\.panel-greeting-art-palm-nut-stop-mid\s*\{[^}]*stop-color:\s*var\(--panel-art-palm-trunk\)/,
  );
  assert.match(
    artCss,
    /\.panel-greeting-art-palm-nut-stop-dark\s*\{[^}]*stop-color:\s*var\(--panel-art-palm-trunk-dark\)/,
  );
  assert.match(
    artCss,
    /\.panel-greeting-art-palm-nut-skin\s*\{[^}]*fill:\s*url\(#panel-greeting-palm-nut-gradient\)/,
  );
  assert.match(
    artCss,
    /\.panel-greeting-art-palm-nut-dot\s*\{[^}]*fill:\s*var\(--panel-art-palm-nut-pore\)/,
  );
  assert.match(
    artCss,
    /\.panel-greeting-art-palm-nut-dot--light\s*\{[^}]*fill:\s*var\(--panel-art-palm-nut-shine\)/,
  );
  assert.doesNotMatch(
    artCss,
    /\.panel-greeting-art-palm-nuts circle\s*\{/,
    "regra antiga de fill chapado nos cocos precisa sair",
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
    // Cocos redondos: cada um tem bolinhas (brilho e poros) contidas no círculo.
    for (const nut of palm.nuts) {
      assert.ok(nut.r > 0);
      assert.ok(nut.dots.length >= 3, "coco precisa ter bolinhas");
      assert.ok(nut.dots.some((dot) => dot.tone === "light"));
      assert.ok(nut.dots.some((dot) => dot.tone === "dark"));
      for (const dot of nut.dots) {
        assert.ok(dot.r > 0);
        assert.ok(
          Math.hypot(dot.cx - nut.cx, dot.cy - nut.cy) + dot.r <= nut.r + 0.01,
          "bolinha do coco não pode escapar do coco",
        );
      }
    }

    // Tronco em Bézier cúbica e anéis em arco que começam e terminam
    // exatamente sobre as bordas do tronco, sem vazar para fora.
    assert.match(palm.trunkPath, /^M.*C.*L.*C.*Z$/);
    const polygon = trunkPolygon(palm.trunkPath);
    for (const ring of palm.rings) {
      assert.match(ring, /^M.*Q.*$/);
      const n = ring.match(/-?\d+(?:\.\d+)?/g).map(Number);
      assert.equal(n.length, 6, "anel precisa ser um arco simples");
      const start = { x: n[0], y: n[1] };
      const control = { x: n[2], y: n[3] };
      const end = { x: n[4], y: n[5] };
      assert.ok(
        distanceToPolygon(start.x, start.y, polygon) <= 0.2,
        "início do anel precisa encostar na borda do tronco",
      );
      assert.ok(
        distanceToPolygon(end.x, end.y, polygon) <= 0.2,
        "fim do anel precisa encostar na borda do tronco",
      );
      for (let step = 1; step < 10; step += 1) {
        const pt = quadraticAt(start, control, end, step / 10);
        assert.ok(
          pointInPolygon(pt.x, pt.y, polygon),
          "arco do anel escapou do tronco",
        );
      }
    }

    for (const frond of palm.fronds) {
      assert.ok(frond.spine.startsWith("M0 0Q"), "nervura sai da copa");
      for (const path of [
        frond.d,
        frond.spine,
        frond.shade,
        frond.spots,
        frond.spotsLight,
      ]) {
        assert.doesNotMatch(path, /NaN|undefined|Infinity/);
      }
      const leaflets = frond.d.match(/M/g) ?? [];
      assert.ok(
        leaflets.length >= 28,
        "folha deve ter folíolos dos dois lados",
      );
      assert.equal(
        frond.d.match(/Q/g).length,
        leaflets.length * 2,
        "cada folíolo precisa de duas curvas (lâmina curva)",
      );
      assert.ok(frond.d.endsWith("Z"));
      // Cada folíolo é uma lâmina curva (duas quadráticas), não uma agulha.
      for (const blade of frond.d.match(/M[^M]+/g)) {
        assert.match(
          blade,
          /^M[^Q]+Q[^Q]+Q[^Z]+Z$/,
          "folíolo precisa ser uma lâmina curva fechada",
        );
      }
      // Sombra: um crescente por folíolo, também fechado e curvo.
      assert.equal(
        frond.shade.match(/M/g)?.length,
        leaflets.length,
        "cada folíolo precisa da própria sombra",
      );
      assert.equal(frond.shade.match(/Q/g)?.length, leaflets.length * 2);
      for (const shade of frond.shade.match(/M[^M]+/g)) {
        assert.match(shade, /^M[^Q]+Q[^Q]+Q[^Z]+Z$/);
      }
      // Manchas: blobs fechados de 4 quadráticas.
      for (const spotsPath of [frond.spots, frond.spotsLight]) {
        const blobs = spotsPath.match(/M/g) ?? [];
        assert.equal(
          spotsPath.match(/Q/g)?.length ?? 0,
          blobs.length * 4,
          "mancha precisa ser um blob de quatro curvas",
        );
        if (blobs.length > 0) {
          assert.ok(spotsPath.endsWith("Z"));
          for (const blob of spotsPath.match(/M[^M]+/g)) {
            assert.match(blob, /^M[^Q]+Q[^Q]+Q[^Q]+Q[^Q]+Q[^Z]+Z$/);
          }
        }
      }
    }
  }

  // As duas palmeiras têm manchas escuras e claras espalhadas pelas folhas.
  const allFronds = [...PALM_LEFT.fronds, ...PALM_RIGHT.fronds];
  assert.ok(
    allFronds.reduce((sum, frond) => sum + (frond.spots.match(/M/g)?.length ?? 0), 0) >
      20,
    "palmeiras precisam de manchas escuras suficientes",
  );
  assert.ok(
    allFronds.reduce(
      (sum, frond) => sum + (frond.spotsLight.match(/M/g)?.length ?? 0),
      0,
    ) > 8,
    "palmeiras precisam de manchas claras de luz",
  );
  const sampleSpec = {
    angle: 0,
    length: 40,
    droop: 0.2,
    width: 8,
    leaflets: 4,
    tone: "mid",
  };
  const sample = buildPalmFrond(sampleSpec);
  assert.equal(sample.d.match(/M/g).length, 8);
  assert.equal(sample.shade.match(/M/g).length, 8);
  assert.equal(typeof sample.spots, "string");
  assert.equal(typeof sample.spotsLight, "string");
  assert.deepEqual(
    buildPalmFrond(sampleSpec),
    sample,
    "manchas e sombras precisam ser determinísticas",
  );

  const reducedMotionBlock = reducedMotionBlockFrom(css);
  assertReducedMotionSelectors(reducedMotionBlock, [
    ".panel-greeting-art-palm",
    ".panel-greeting-art-palm-fronds",
    ".panel-greeting-art-palm-frond-group",
  ]);
  assert.match(
    reducedMotionBlock,
    /\.panel-greeting-art-palm-frond-group\s*\{[^}]*will-change:\s*auto/,
    "reduced motion deve liberar as camadas de composição",
  );
}],
  ["caranguejos aparecem de vez em quando nos dois lados da areia", () => {
  const { css, tsx, artCss, paletteBlock } = panelArtFixture();

  assertPaletteTokens(paletteBlock, [
    "--panel-art-crab-shell",
    "--panel-art-crab-shell-light",
    "--panel-art-crab-shell-dark",
    "--panel-art-crab-eye",
    "--panel-art-crab-eye-shine",
    "--panel-art-crab-shadow",
  ], "sem cor fixa");

  assert.match(tsx, /const CRABS = \[/);
  assert.match(tsx, /side:\s*"left"/);
  assert.match(tsx, /side:\s*"right"/);
  assert.match(tsx, /CRABS\.map/);
  assert.match(tsx, /panel-greeting-art-crabs/);
  assert.match(tsx, /panel-greeting-art-crab--\$\{crab\.side\}/);
  assert.match(
    tsx,
    /keepShellShape\(crab\.x, crab\.y, horizonScale\)/,
    "caranguejo não pode esticar com a largura do cartão",
  );
  assert.match(tsx, /crab\.side === "right" \? "scale\(-1 1\)"/);
  assertSelectorsPresent(tsx, [
    "panel-greeting-art-crab-shell",
    "panel-greeting-art-crab-shell-light",
    "panel-greeting-art-crab-shell-dark",
    "panel-greeting-art-crab-leg",
    "panel-greeting-art-crab-claw",
    "panel-greeting-art-crab-eye",
    "panel-greeting-art-crab-eye-shine",
    "panel-greeting-art-crab-shadow",
  ], (className) => `caranguejo sem ${className}`);

  // Escondido na maior parte do ciclo, entra de lado, dá uma espiada e sai.
  const crabKeyframes = artCss.slice(
    artCss.indexOf("@keyframes panel-greeting-crab-peek"),
    artCss.indexOf("@keyframes panel-greeting-crab-claws"),
  );
  assert.match(crabKeyframes, /0%,\s*78%\s*\{[^}]*opacity:\s*0/);
  assert.match(crabKeyframes, /96%,\s*100%\s*\{[^}]*opacity:\s*0/);
  assert.match(crabKeyframes, /opacity:\s*1/);
  assert.match(crabKeyframes, /translateX\(var\(--crab-enter-x/);
  assert.match(crabKeyframes, /rotate\(/);
  assert.match(artCss, /@keyframes panel-greeting-crab-claws/);

  assert.match(
    artCss,
    /\.panel-greeting-art-crab\s*\{[^}]*--crab-cycle:\s*27s;[^}]*--crab-enter-x:\s*-24px;[^}]*opacity:\s*0;[^}]*animation:\s*panel-greeting-crab-peek\s+var\(--crab-cycle\)/,
    "caranguejo esquerdo precisa entrar da esquerda e começar escondido",
  );
  assert.match(
    artCss,
    /\.panel-greeting-art-crab--right\s*\{[^}]*--crab-cycle:\s*34s;[^}]*--crab-delay:\s*-20s;[^}]*--crab-enter-x:\s*24px;/,
    "caranguejo direito precisa ter ciclo e lado próprios",
  );
  assert.doesNotMatch(
    artCss,
    /\.panel-greeting-art-crab--right\s*\{[^}]*--crab-cycle:\s*27s/,
    "os dois lados não podem aparecer sempre juntos",
  );
  assert.match(
    artCss,
    /\.panel-greeting-art-crab-claws\s*\{[^}]*animation:\s*panel-greeting-crab-claws\s+var\(--crab-cycle/,
  );

  for (const [className, token] of [
    ["panel-greeting-art-crab-shell", "--panel-art-crab-shell"],
    ["panel-greeting-art-crab-shell-light", "--panel-art-crab-shell-light"],
    ["panel-greeting-art-crab-shell-dark", "--panel-art-crab-shell-dark"],
    ["panel-greeting-art-crab-eye", "--panel-art-crab-eye"],
    ["panel-greeting-art-crab-eye-shine", "--panel-art-crab-eye-shine"],
    ["panel-greeting-art-crab-shadow", "--panel-art-crab-shadow"],
  ]) {
    assert.match(
      artCss,
      new RegExp(
        `\\.${className}\\s*\\{[^}]*var\\(${token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\)`,
      ),
      `.${className} não usa a paleta própria`,
    );
  }

  assert.match(
    artCss,
    /\.panel-greeting-art--paused \.panel-greeting-art-crab,/,
  );
  assert.match(
    artCss,
    /\.panel-greeting-art--paused \.panel-greeting-art-crab-claws/,
  );

  const reducedMotionBlock = reducedMotionBlockFrom(css);
  assertReducedMotionSelectors(reducedMotionBlock, [
    ".panel-greeting-art-crab",
    ".panel-greeting-art-crab-claws",
  ]);
  assert.match(
    reducedMotionBlock,
    /\.panel-greeting-art-crab,/,
    "reduced motion deve esconder o caranguejo (opacidade base 0)",
  );
}],
]);

testGroup("panel-greeting: farol tem feixe oscilante, reflexo e luz própria por período (+2)", [
  ["farol tem feixe oscilante, reflexo e luz própria por período", () => {
  const { css, tsx, artCss, paletteBlock } = panelArtFixture();

  assertPaletteTokens(paletteBlock, [
    "--panel-art-tower",
    "--panel-art-tower-light",
    "--panel-art-tower-shade",
    "--panel-art-lantern",
  ], "sem cor fixa");

  assertGradientIds(tsx, [
    "panel-greeting-tower-gradient",
    "panel-greeting-beacon-beam-left-gradient",
    "panel-greeting-beacon-beam-right-gradient",
    "panel-greeting-beacon-halo-gradient",
  ]);
  assert.match(tsx, /panel-greeting-art-beacon-beam--left/);
  assert.match(tsx, /panel-greeting-art-beacon-beam--right/);
  assert.match(tsx, /panel-greeting-art-beacon-beams/);
  assert.match(tsx, /panel-greeting-art-beacon-halo/);
  assert.match(tsx, /panel-greeting-art-beacon-reflections/);
  assert.match(tsx, /panel-greeting-art-beacon-reflection--a/);
  assert.match(tsx, /panel-greeting-art-beacon-reflection--b/);
  assert.match(tsx, /panel-greeting-art-beacon-reflection--c/);
  assertSelectorsPresent(tsx, [
    "panel-greeting-art-lighthouse-door",
    "panel-greeting-art-lighthouse-window",
    "panel-greeting-art-lighthouse-mullions",
    "panel-greeting-art-lighthouse-finial",
  ]);

  assert.match(
    artCss,
    /\.panel-greeting-art-tower-stop-light\s*\{[^}]*var\(--panel-art-tower-light\)/,
  );
  assert.match(
    artCss,
    /\.panel-greeting-art-tower-stop-mid\s*\{[^}]*var\(--panel-art-tower\)/,
  );
  assert.match(
    artCss,
    /\.panel-greeting-art-tower-stop-shade\s*\{[^}]*var\(--panel-art-tower-shade\)/,
  );
  assert.match(
    artCss,
    /\.panel-greeting-art-lighthouse-tower\s*\{[^}]*fill:\s*url\(#panel-greeting-tower-gradient\)/,
  );
  for (const stop of ["near", "mid", "far"]) {
    assert.match(
      artCss,
      new RegExp(
        `\\.panel-greeting-art-beacon-stop-${stop}\\s*\\{[^}]*var\\(--panel-art-lantern\\)`,
      ),
    );
  }
  assert.match(
    artCss,
    /\.panel-greeting-art-lighthouse\s*\{[^}]*--panel-beacon-beam-peak:\s*0\.1/s,
  );
  assert.match(
    artCss,
    /\.panel-greeting-art\[data-time="dawn"\] \.panel-greeting-art-lighthouse,\s*\.panel-greeting-art\[data-time="dusk"\] \.panel-greeting-art-lighthouse\s*\{[^}]*--panel-beacon-beam-peak:\s*0\.22/,
  );
  assert.match(
    artCss,
    /\.panel-greeting-art\[data-time="night"\] \.panel-greeting-art-lighthouse\s*\{[^}]*--panel-beacon-beam-peak:\s*0\.36/,
  );
  assert.match(
    artCss,
    /\.panel-greeting-art-beacon-beams\s*\{[^}]*opacity:\s*var\(--panel-beacon-beam-peak/,
  );
  assert.match(
    artCss,
    /\.panel-greeting-art-beacon-glow\s*\{[^}]*opacity:\s*var\(--panel-beacon-glow-peak/,
  );
  assert.match(
    artCss,
    /\.panel-greeting-art-beacon-reflections\s*\{[^}]*opacity:\s*var\(--panel-beacon-reflection-peak/,
  );

  // Feixe esquerdo e direito varrem em oposição, com escala e inclinação.
  for (const name of ["left", "right"]) {
    const keyframes = artCss.slice(
      artCss.indexOf(`@keyframes panel-greeting-beacon-sweep-${name}`),
      artCss.indexOf(
        name === "left"
          ? "@keyframes panel-greeting-beacon-sweep-right"
          : "@keyframes panel-greeting-beacon-glow",
      ),
    );
    assert.match(keyframes, /25%\s*\{/);
    assert.match(keyframes, /50%\s*\{/);
    assert.match(keyframes, /75%\s*\{/);
    assert.match(keyframes, /scaleX\(/);
    assert.match(keyframes, /rotate\(/);
  }
  assert.match(
    artCss,
    /\.panel-greeting-art-beacon-beam\s*\{[^}]*transform-origin:\s*100% 50%;[^}]*animation:\s*panel-greeting-beacon-sweep-left/,
    "feixe esquerdo precisa girar a partir do farol",
  );
  assert.match(
    artCss,
    /\.panel-greeting-art-beacon-beam--right\s*\{[^}]*transform-origin:\s*0% 50%;[^}]*animation-name:\s*panel-greeting-beacon-sweep-right/,
    "feixe direito precisa girar a partir do farol",
  );
  assert.match(
    artCss,
    /\.panel-greeting-art-beacon-halo\s*\{[^}]*animation:\s*panel-greeting-beacon-glow/,
  );
  assert.match(
    artCss,
    /\.panel-greeting-art-beacon-reflection\s*\{[^}]*animation:\s*panel-greeting-beacon-reflection/,
  );
  assert.match(
    artCss,
    /\.panel-greeting-art-beacon\s*\{[^}]*animation:\s*panel-greeting-beacon-pulse\s+var\(--panel-beacon-pulse-duration,\s*7\.2s\)/,
  );
  assert.match(
    artCss,
    /@keyframes panel-greeting-beacon-pulse[\s\S]*?var\(--panel-beacon-pulse-min/,
  );
  assert.match(
    artCss,
    /@keyframes panel-greeting-beacon-sweep-left[\s\S]*?var\(--panel-beacon-sweep-expand/,
  );
  assert.match(
    artCss,
    /@keyframes panel-greeting-beacon-glow[\s\S]*?var\(--panel-beacon-glow-min/,
  );
  assert.match(
    artCss,
    /@keyframes panel-greeting-beacon-reflection[\s\S]*?var\(--panel-beacon-reflection-min/,
  );
  assert.match(
    artCss,
    /\.panel-greeting-art-beacon\s*\{[^}]*filter:\s*brightness\(var\(--panel-beacon-intensity/,
  );

  assertSelectorsPresent(artCss, [
    ".panel-greeting-art--paused .panel-greeting-art-beacon-beam",
    ".panel-greeting-art--paused .panel-greeting-art-beacon-halo",
    ".panel-greeting-art--paused .panel-greeting-art-beacon-reflection",
  ]);
  const reducedMotionBlock = reducedMotionBlockFrom(css);
  assertReducedMotionSelectors(reducedMotionBlock, [
    ".panel-greeting-art-beacon-beam",
    ".panel-greeting-art-beacon-halo",
    ".panel-greeting-art-beacon-reflection",
  ]);
}],
  ["cenário ganha detalhes mais realistas sem perder a paleta fixa", () => {
  const { css, tsx, artCss } = panelArtFixture();

  // Sol/lua com halo radial suave (sem disco de borda dura).
  assert.match(tsx, /panel-greeting-sun-halo-gradient/);
  assert.match(tsx, /panel-greeting-sun-halo-soft-gradient/);
  assert.match(tsx, /panel-greeting-moon-glow-gradient/);

  // Movimentos sutis: raios, nuvens, estrelas à noite, pássaros, brilhos e reflexo.
  for (const name of [
    "panel-greeting-sun-rays-turn",
    "panel-greeting-cloud-drift",
    "panel-greeting-star-twinkle",
    "panel-greeting-bird-flap",
    "panel-greeting-glint-shimmer",
    "panel-greeting-reflection-shimmer",
  ]) {
    assert.match(artCss, new RegExp(`@keyframes ${name}`), `falta ${name}`);
  }
  assert.match(
    artCss,
    /\.panel-greeting-art-sun-rays\s*\{[^}]*animation:\s*panel-greeting-sun-rays-turn/,
  );
  assert.match(
    artCss,
    /\.panel-greeting-art-cloud\s*\{[^}]*animation:\s*panel-greeting-cloud-drift/,
  );
  assert.match(
    artCss,
    /\.panel-greeting-art\[data-time="dusk"\] \.panel-greeting-art-star,\s*\.panel-greeting-art\[data-time="night"\] \.panel-greeting-art-star\s*\{[^}]*animation:\s*panel-greeting-star-twinkle/,
  );
  assert.match(
    artCss,
    /\.panel-greeting-art-bird\s*\{[^}]*animation:\s*panel-greeting-bird-flap/,
  );
  assert.match(
    artCss,
    /\.panel-greeting-art-glint\s*\{[^}]*animation:\s*panel-greeting-glint-shimmer/,
  );
  assert.match(
    artCss,
    /\.panel-greeting-art-reflection-row\s*\{[^}]*animation:\s*panel-greeting-reflection-shimmer/,
  );
  assert.match(
    artCss,
    /@keyframes panel-greeting-reflection-shimmer[\s\S]*?var\(--reflection-row-opacity/,
  );

  // Areia molhada, marcas de areia, pedrinhas e rastro do barco.
  assert.match(tsx, /panel-greeting-art-wet-sand/);
  assert.match(tsx, /panel-greeting-art-sand-detail/);
  assert.match(tsx, /panel-greeting-art-sand-ripple/);
  assert.match(tsx, /panel-greeting-art-pebble/);
  assert.match(tsx, /panel-greeting-art-boat-wake/);
  assert.match(
    artCss,
    /\.panel-greeting-art-wet-sand\s*\{[^}]*var\(--panel-art-sea-bottom\)/,
  );
  assert.match(
    artCss,
    /\.panel-greeting-art-sand-detail\s*\{[^}]*var\(--panel-art-sand-bottom\)/,
  );
  assert.match(
    artCss,
    /\.panel-greeting-art-boat-wake\s*\{[^}]*var\(--panel-art-foam\)/,
  );

  assertSelectorsPresent(artCss, [
    ".panel-greeting-art--paused .panel-greeting-art-sun-rays",
    ".panel-greeting-art--paused .panel-greeting-art-cloud",
    ".panel-greeting-art--paused .panel-greeting-art-star",
    ".panel-greeting-art--paused .panel-greeting-art-bird",
    ".panel-greeting-art--paused .panel-greeting-art-glint",
    ".panel-greeting-art--paused .panel-greeting-art-reflection-row",
  ]);
  const reducedMotionBlock = reducedMotionBlockFrom(css);
  assertReducedMotionSelectors(reducedMotionBlock, [
    ".panel-greeting-art-sun-rays",
    ".panel-greeting-art-cloud",
    ".panel-greeting-art-star",
    ".panel-greeting-art-bird",
    ".panel-greeting-art-glint",
    ".panel-greeting-art-reflection-row",
  ]);
}],
  ["citação fica logo abaixo da saudação, sobre o céu", () => {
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
}],
]);

testGroup("panel-greeting: arte da saudação tem variações de CSS para todos os períodos do dia (+2)", [
  ["arte da saudação tem variações de CSS para todos os períodos do dia", () => {
  const { css, tsx } = panelArtFixture();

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
}],
  ["céu da saudação: sol de dia, lua à noite e troca no horizonte", () => {
  const noon = resolvePanelSkyState(12);
  assert.equal(noon.sun.opacity, 1);
  assertClose(noon.sun.progress, 0.5);
  assert.equal(noon.moon.opacity, 0);

  const midnight = resolvePanelSkyState(0);
  assert.equal(midnight.sun.opacity, 0);
  assert.equal(midnight.moon.opacity, 1);
  assertClose(midnight.moon.progress, 0.5);

  const morning = resolvePanelSkyState(9);
  assertClose(morning.sun.progress, 0.25);
  assert.equal(morning.moon.opacity, 0);

  const night = resolvePanelSkyState(21);
  assert.equal(night.sun.opacity, 0);
  assertClose(night.moon.progress, 0.25);

  const sunrise = resolvePanelSkyState(6);
  assertClose(sunrise.sun.progress, 0);
  assertClose(sunrise.moon.progress, 1);
  assert.equal(sunrise.sun.opacity, 1);
  assert.equal(sunrise.moon.opacity, 1);

  const sunset = resolvePanelSkyState(18);
  assertClose(sunset.sun.progress, 1);
  assertClose(sunset.moon.progress, 0);
}],
  ["céu da saudação: arco mais alto no meio e hora normalizada", () => {
  const start = pointOnPanelSkyArc(0);
  const middle = pointOnPanelSkyArc(0.5);
  const end = pointOnPanelSkyArc(1);

  assert.ok(start.y > middle.y, "meio do arco deve ficar mais alto");
  assert.ok(end.y > middle.y, "fim do arco deve descer ao horizonte");
  assert.ok(start.x < middle.x && middle.x < end.x, "arco da esquerda para a direita");
  assertClose(start.x, 28);
  assertClose(end.x, 392);
  assertClose(middle.x, 210);
  assertClose(middle.y, 30);
  assert.equal(resolvePanelSkyArcPath(), "M 28 130 Q 210 -70 392 130");
  assert.equal(resolvePanelSkyArcPath(840), "M 28 130 Q 420 -70 812 130");

  // Em painel largo o arco acompanha a largura real do viewBox.
  const wideMiddle = pointOnPanelSkyArc(0.5, 840);
  assertClose(wideMiddle.x, 420);
  assertClose(wideMiddle.y, 30);
  const wideNoon = resolvePanelSkyState(12, 840);
  assertClose(wideNoon.sun.point.x, 420);
  assert.equal(resolvePanelSkyArcPath(0), "M 28 130 Q 210 -70 392 130");

  assert.equal(normalizePanelClock(24), 0);
  assert.equal(normalizePanelClock(-6), 18);
  assert.equal(normalizePanelClock(Number.NaN), 0);
  assert.equal(resolvePanelSkyState(30).sun.progress, resolvePanelSkyState(6).sun.progress);
}],
]);

testGroup("panel-greeting: céu da saudação: lua segue a rota real de nascer/pôr (+2)", [
  ["céu da saudação: lua segue a rota real de nascer/pôr", () => {
  const fullMoonRoute = [{ rise: 18, set: 30 }];
  const evening = resolvePanelSkyState(21, undefined, fullMoonRoute);
  assert.equal(evening.sun.opacity, 0);
  assert.equal(evening.moon.opacity, 1);
  assertClose(evening.moon.progress, 0.25);

  const midnight = resolvePanelSkyState(0, undefined, fullMoonRoute);
  assertClose(midnight.moon.progress, 0.5);
  const beforeDawn = resolvePanelSkyState(3, undefined, fullMoonRoute);
  assertClose(beforeDawn.moon.progress, 0.75);
  assert.equal(resolvePanelSkyState(12, undefined, fullMoonRoute).moon.opacity, 0);

  // Crescente: nasce de manhã, se põe à noite. De dia aparece mais discreta.
  const crescentRoute = [{ rise: 9, set: 21 }];
  const afternoon = resolvePanelSkyState(15, undefined, crescentRoute);
  assertClose(afternoon.moon.progress, 0.5);
  assert.ok(
    afternoon.moon.opacity > 0.3 && afternoon.moon.opacity < 0.45,
    `lua diurna deveria ficar discreta, recebeu ${afternoon.moon.opacity}`,
  );
  const atNight = resolvePanelSkyState(20, undefined, crescentRoute);
  assertClose(atNight.moon.opacity, 1);
  assert.equal(resolvePanelSkyState(23, undefined, crescentRoute).moon.opacity, 0);

  // Arco que cruza a meia-noite aceita hora + 24.
  const crossing = resolvePanelSkyState(1, undefined, [{ rise: 22, set: 34 }]);
  assertClose(crossing.moon.progress, 0.25);
  assertClose(crossing.moon.opacity, 1);
}],
  ["rota lunar real muda de horário conforme o dia e a fase", () => {
  const full = computeMoonSkyRoute("2026-12-24");
  const fresh = computeMoonSkyRoute("2027-01-07");
  assert.ok(full.length > 0, "lua cheia sem janela acima do horizonte");
  assert.ok(fresh.length > 0, "lua nova sem janela acima do horizonte");

  const fullNight = full.find(
    (window) => window.rise > 15 && window.rise < 24 && window.set > 24,
  );
  assert.ok(fullNight, "lua cheia deveria nascer à noite e se pôr na manhã seguinte");
  const fullAt23 = resolvePanelSkyState(23, 420, full);
  assert.ok(
    fullAt23.moon.opacity > 0.5 &&
      fullAt23.moon.progress > 0.15 &&
      fullAt23.moon.progress < 0.6,
    "lua cheia deveria estar no céu às 23h",
  );

  const freshDay = fresh.find(
    (window) => window.rise > 0 && window.rise < 12 && window.set > 12 && window.set < 24,
  );
  assert.ok(freshDay, "lua nova deveria nascer de manhã e se pôr no fim da tarde");
  assert.equal(
    resolvePanelSkyState(23, 420, fresh).moon.opacity,
    0,
    "lua nova não aparece à noite",
  );

  const nextDay = computeMoonSkyRoute("2026-12-25");
  const fullNightNext = nextDay.find(
    (window) => window.rise > 15 && window.rise < 24 && window.set > 24,
  );
  assert.ok(fullNightNext, "dia seguinte sem janela noturna da lua");
  assert.ok(
    fullNightNext.rise - fullNight.rise > 0.5,
    "a lua deve nascer mais tarde (~50 min) de um dia para o outro",
  );
}],
  ["fase da lua: desenha crescente, cheia e quarto nos lados certos", () => {
  const waxingQuarter = resolvePanelMoonPath(20, 0.5, true);
  assert.match(waxingQuarter, /^M 0 -20 A 20 20 0 0 1 0 20 A 0\.01 20 0 0 0 0 -20 Z$/);

  const waningQuarter = resolvePanelMoonPath(20, 0.5, false);
  assert.match(waningQuarter, /^M 0 -20 A 20 20 0 0 0 0 20 A 0\.01 20 0 0 1 0 -20 Z$/);

  const waxingGibbous = resolvePanelMoonPath(20, 0.9, true);
  assert.match(waxingGibbous, /A 20 20 0 0 1 0 20 A 16\.00 20 0 0 1 0 -20 Z$/);

  const waningCrescent = resolvePanelMoonPath(20, 0.1, false);
  assert.match(waningCrescent, /A 20 20 0 0 0 0 20 A 16\.00 20 0 0 1 0 -20 Z$/);

  const full = resolvePanelMoonPath(20, 1, true);
  assert.match(full, /A 20 20 0 0 1 0 20 A 20\.00 20 0 0 1 0 -20 Z$/);

  const fallback = resolvePanelMoonPath(0, Number.NaN, true);
  assert.match(fallback, /^M 0 -1 /);
}],
]);

testGroup("panel-greeting: catálogo de constelações tem os signos, estrelas válidas e índices no limite (+2)", [
  ["catálogo de constelações tem os signos, estrelas válidas e índices no limite", () => {
  const ids = PANEL_CATALOG_CONSTELLATIONS.map((item) => item.id);
  assert.equal(new Set(ids).size, ids.length, "ids de constelação repetidos");
  for (const zodiac of [
    "Ari",
    "Tau",
    "Gem",
    "Cnc",
    "Leo",
    "Vir",
    "Lib",
    "Sco",
    "Sgr",
    "Cap",
    "Aqr",
    "Psc",
  ]) {
    assert.ok(ids.includes(zodiac), `signo ${zodiac} ausente do catálogo`);
  }
  for (const id of ["Cru", "Ori", "CMa", "Cen", "Leo", "Vir"]) {
    assert.ok(ids.includes(id), `constelação ${id} ausente do catálogo`);
  }

  assert.ok(PANEL_CATALOG_FIELD_STAR_COUNT > 0);
  assert.ok(PANEL_CATALOG_FIELD_STAR_COUNT < PANEL_CATALOG_STARS.length);
  for (const [ra, dec, mag] of PANEL_CATALOG_STARS) {
    assert.ok(ra >= 0 && ra < 360, `ascensão reta fora do intervalo: ${ra}`);
    assert.ok(dec >= -90 && dec <= 90, `declinação fora do intervalo: ${dec}`);
    assert.ok(Number.isFinite(mag) && mag < 7, `magnitude inválida: ${mag}`);
  }
  for (const constellation of PANEL_CATALOG_CONSTELLATIONS) {
    assert.ok(constellation.chains.length > 0, `${constellation.id} sem linhas`);
    for (const chain of constellation.chains) {
      assert.ok(chain.length >= 2, `${constellation.id} com corrente curta`);
      for (const index of chain) {
        assert.ok(
          Number.isInteger(index) &&
            index >= 0 &&
            index < PANEL_CATALOG_STARS.length,
          `${constellation.id} referencia estrela inexistente: ${index}`,
        );
      }
    }
  }
}],
  ["céu de constelações usa o observador de Natal/RN e gira com a hora", () => {
  assertClose(PANEL_OBSERVER_LATITUDE, -5.7945);
  assertClose(PANEL_OBSERVER_LONGITUDE, -35.211);

  const evening = new Date("2026-12-30T00:00:00Z"); // 21h em Natal
  const dawn = new Date("2026-12-30T05:00:00Z"); // 02h em Natal
  const eveningSky = computePanelConstellationSky(evening);
  const dawnSky = computePanelConstellationSky(dawn);

  assert.equal(eveningSky.stars.length, PANEL_CATALOG_STARS.length);
  assert.equal(eveningSky.constellations.length, PANEL_CATALOG_CONSTELLATIONS.length);
  assert.equal(
    eveningSky.fieldStarIndices.length,
    PANEL_CATALOG_FIELD_STAR_COUNT,
  );

  for (const star of eveningSky.stars) {
    assert.ok(star.alt >= -90 && star.alt <= 90);
    assert.ok(star.az >= 0 && star.az < 360);
  }

  const polarIndex = PANEL_CATALOG_STARS.findIndex(([, dec]) => dec > 89);
  assert.ok(polarIndex >= 0, "estrela polar ausente no catálogo");
  assert.ok(
    eveningSky.stars[polarIndex].alt < -4 &&
      eveningSky.stars[polarIndex].alt > -7,
    "estrela polar deveria ficar abaixo do horizonte na latitude de Natal",
  );

  const eveningProjection = projectPanelConstellationSky(eveningSky, 420);
  const dawnProjection = projectPanelConstellationSky(dawnSky, 420);
  const eveningIds = eveningProjection.constellations.map((item) => item.id);
  const dawnIds = dawnProjection.constellations.map((item) => item.id);

  for (const id of ["Gem", "Cnc", "Ori", "CMa", "CMi"]) {
    assert.ok(eveningIds.includes(id), `${id} deveria aparecer às 21h no leste`);
  }
  for (const id of ["Leo", "Vir", "Cru", "Cen"]) {
    assert.ok(dawnIds.includes(id), `${id} deveria aparecer às 02h no leste`);
  }
  assert.notDeepEqual(eveningIds, dawnIds);
  assert.ok(eveningProjection.fieldStars.length > 20);
  assert.ok(dawnProjection.fieldStars.length > 20);

  // O cache por minuto devolve o mesmo objeto para o mesmo instante.
  assert.equal(
    computePanelConstellationSky(new Date("2026-12-30T00:00:40Z")),
    eveningSky,
  );
  assert.deepEqual(computePanelConstellationSky(new Date("data inválida")), {
    stars: [],
    constellations: [],
    fieldStarIndices: [],
  });
}],
  ["projeção leste: N→L→S, domo comprimido e largura do viewBox", () => {
  assert.equal(PANEL_CONSTELLATION_WINDOW.centerAz, 90);
  assert.equal(PANEL_CONSTELLATION_WINDOW.halfWidthAz, 90);
  assert.equal(wrapPanelAzimuth(0, 90), -90);
  assert.equal(wrapPanelAzimuth(90, 90), 0);
  assert.equal(wrapPanelAzimuth(180, 90), 90);
  assert.equal(wrapPanelAzimuth(350, 90), -100);
  assert.equal(wrapPanelAzimuth(180, 0), 180);

  const stars = [
    { alt: 30, az: 90, mag: 2 },
    { alt: 30, az: 55, mag: 1 },
    { alt: 80, az: 55, mag: 1 },
    { alt: 30, az: 185, mag: 1 },
  ];
  const sky = makeSky(
    stars,
    [{ id: "Teste", chains: [[0, 1, 2]] }],
    [0, 3],
  );
  const projection = projectPanelConstellationSky(sky, 420);
  assert.equal(projection.constellations.length, 1);
  const constellation = projection.constellations[0];
  assert.equal(constellation.id, "Teste");
  assert.equal(constellation.opacity, 1);
  assert.equal(constellation.stars.length, 3);
  assert.match(constellation.linePath, /^M/);

  const center = constellation.stars[0];
  assertClose(center.x, 210, 0.1);
  assertClose(center.y, 88, 0.1);
  const edge = constellation.stars[1];
  assert.ok(edge.x < 210, "azimute menor que 90° deveria ficar à esquerda");
  assertClose(edge.x, 142.6, 0.2);
  const high = constellation.stars[2];
  assert.ok(high.y < edge.y, "mais altitude deveria ficar mais alto");
  assert.ok(
    Math.abs(high.x - 210) < Math.abs(edge.x - 210),
    "perto do zênite o x comprime em direção ao centro",
  );

  // Estrela de vértice desenhada não se repete no campo; a de fora não entra.
  assert.equal(projection.fieldStars.length, 0);

  const wide = projectPanelConstellationSky(sky, 840);
  const wideCenter = wide.constellations[0].stars[0];
  const wideEdge = wide.constellations[0].stars[1];
  assertClose(wideCenter.x, 420, 0.1);
  assertClose(wideCenter.y, center.y, 0.1);
  assertClose(wideEdge.x - 420, ((edge.x - 210) / 200) * 410, 0.4);

  assert.deepEqual(projectPanelConstellationSky(sky, 0), projection);
  assert.deepEqual(projectPanelConstellationSky(makeSky([], [], [])), {
    constellations: [],
    fieldStars: [],
  });
}],
]);

testGroup("panel-greeting: projeção descarta constelação cortada, esmaece na borda e filtra campo (+2)", [
  ["projeção descarta constelação cortada, esmaece na borda e filtra campo", () => {
  const outside = makeSky(
    [
      { alt: 40, az: 90, mag: 1 },
      { alt: 1, az: 90, mag: 1 },
    ],
    [{ id: "Baixa", chains: [[0, 1]] }],
  );
  assert.equal(projectPanelConstellationSky(outside).constellations.length, 0);

  const cut = makeSky(
    [
      { alt: 40, az: 20, mag: 1 },
      { alt: 40, az: 190, mag: 1 },
    ],
    [{ id: "Cortada", chains: [[0, 1]] }],
  );
  assert.equal(projectPanelConstellationSky(cut).constellations.length, 0);

  const fading = makeSky(
    [
      { alt: 45, az: 1, mag: 1 },
      { alt: 45, az: 3, mag: 1 },
    ],
    [{ id: "Borda", chains: [[0, 1]] }],
  );
  const fadingProjection = projectPanelConstellationSky(fading);
  assert.equal(fadingProjection.constellations.length, 1);
  const opacity = fadingProjection.constellations[0].opacity;
  assert.ok(opacity > 0 && opacity < 0.4, `opacidade de borda inesperada: ${opacity}`);

  const fieldSky = makeSky(
    [{ alt: 45, az: 90, mag: 0 }],
    [],
    [0],
  );
  const fieldProjection = projectPanelConstellationSky(fieldSky);
  assert.equal(fieldProjection.fieldStars.length, 1);
  assert.ok(fieldProjection.fieldStars[0].r > 1);
  assert.ok(fieldProjection.fieldStars[0].opacity > 0.6);

  const hiddenField = makeSky(
    [
      { alt: 45, az: 90, mag: 0 },
      { alt: -5, az: 90, mag: 1 },
      { alt: 45, az: 185, mag: 1 },
    ],
    [],
    [0, 1, 2],
  );
  assert.equal(projectPanelConstellationSky(hiddenField).fieldStars.length, 1);
}],
  ["constelações na arte aparecem só à noite, sem rótulos e com reduced motion", () => {
  const { css, tsx, artCss, paletteBlock } = panelArtFixture();

  assertPaletteTokens(paletteBlock, [
    "--panel-art-constellation-line",
    "--panel-art-constellation-star",
    "--panel-art-constellation-star-bright",
  ], "sem cor fixa na paleta da arte");

  assert.match(tsx, /computePanelConstellationSky\(now\)/);
  assert.match(tsx, /projectPanelConstellationSky\(constellationSky, skyWidth\)/);
  assert.match(tsx, /panel-greeting-art-constellations/);
  assert.match(tsx, /panel-greeting-art-constellation-lines/);
  assert.match(tsx, /panel-greeting-art-constellation-star--field/);
  assert.match(tsx, /panel-greeting-art-constellation-star--bright/);
  assert.doesNotMatch(tsx, /<text\b/, "arte não deve ter rótulos de constelação");
  assert.match(
    tsx,
    /panel-greeting-art-sky[\s\S]*?panel-greeting-art-constellations[\s\S]*?panel-greeting-art-stars/,
  );

  assert.match(
    artCss,
    /\.panel-greeting-art-constellations\s*\{[^}]*opacity:\s*0/,
  );
  assert.match(
    artCss,
    /\.panel-greeting-art\[data-time="night"\] \.panel-greeting-art-constellations\s*\{[^}]*opacity:\s*1/,
  );
  for (const period of ["dawn", "morning", "afternoon", "dusk"]) {
    assert.doesNotMatch(
      artCss,
      new RegExp(
        `data-time="${period}"\\][^{]*panel-greeting-art-constellations`,
      ),
      `constelações não devem aparecer em ${period}`,
    );
  }
  assert.match(
    artCss,
    /\.panel-greeting-art-constellation-lines\s*\{[^}]*stroke:\s*var\(--panel-art-constellation-line\)/,
  );
  assert.match(
    artCss,
    /\.panel-greeting-art-constellation-star\s*\{[^}]*fill:\s*var\(--panel-art-constellation-star\)/,
  );
  assert.match(
    artCss,
    /\.panel-greeting-art-constellation-star--bright\s*\{[^}]*fill:\s*var\(--panel-art-constellation-star-bright\)/,
  );
  assert.doesNotMatch(
    artCss.slice(
      artCss.indexOf(".panel-greeting-art-constellations"),
      artCss.indexOf(".panel-greeting-art-star"),
    ),
    /var\(--color-theme-/,
    "constelações não podem depender do tema",
  );

  const reducedMotionBlock = reducedMotionBlockFrom(css);
  assert.match(reducedMotionBlock, /\.panel-greeting-art-constellations/);
  assert.match(reducedMotionBlock, /\.panel-greeting-art-constellation,/);
}],
  ["clima do painel: códigos WMO viram variações visuais da arte", () => {
  for (const code of [0, 1, -1, 999, Number.NaN]) {
    assert.equal(resolvePanelWeatherKind(code), "clear");
  }
  for (const code of [2]) {
    assert.equal(
      resolvePanelWeatherKind(code),
      "partly-cloudy",
      `código ${code}`,
    );
  }
  for (const code of [3, 45, 48]) {
    assert.equal(resolvePanelWeatherKind(code), "cloudy", `código ${code}`);
  }
  for (const code of [51, 55, 61, 65, 71, 80, 82, 86]) {
    assert.equal(resolvePanelWeatherKind(code), "rain", `código ${code}`);
  }
  for (const code of [95, 96, 99]) {
    assert.equal(resolvePanelWeatherKind(code), "storm", `código ${code}`);
  }
}],
]);

testGroup("panel-greeting: clima do painel: consulta Open-Meteo com o observador padrão (Natal/RN) (+2)", [
  ["clima do painel: consulta Open-Meteo com o observador padrão (Natal/RN)", async () => {
  const originalFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url, init });
    return {
      ok: true,
      json: async () => ({
        current: { weather_code: 95, wind_speed_10m: 27.4 },
      }),
    };
  };

  try {
    const weather = await fetchPanelWeather({});
    assert.deepEqual(weather, { kind: "storm", windKmh: 27.4 });
    assert.equal(calls.length, 1);
    assert.match(calls[0].url, /^https:\/\/api\.open-meteo\.com\/v1\/forecast\?/);
    assert.match(calls[0].url, /current=weather_code,wind_speed_10m/);
    assert.match(calls[0].url, /latitude=-5\.7945/);
    assert.match(calls[0].url, /longitude=-35\.211/);

    globalThis.fetch = async () => ({ ok: false });
    assert.equal(await fetchPanelWeather({}), null);

    globalThis.fetch = async () => ({ ok: true, json: async () => ({}) });
    assert.equal(await fetchPanelWeather({}), null);

    globalThis.fetch = async () => {
      throw new Error("offline");
    };
    assert.equal(await fetchPanelWeather({}), null);
  } finally {
    globalThis.fetch = originalFetch;
  }
}],
  ["arte da saudação reage ao clima em tempo real via data-weather", () => {
  const { css, tsx, artCss, paletteBlock } = panelArtFixture();
  const greeting = read("app/routes/painel/PanelGreeting.tsx");

  assertPaletteTokens(paletteBlock, [
    "--panel-art-weather-veil",
    "--panel-art-storm-cloud",
    "--panel-art-weather-cloud-light",
    "--panel-art-rain",
    "--panel-art-lightning",
  ], "sem cor fixa");

  assert.match(tsx, /data-weather=\{weather\}/);
  assert.match(tsx, /panel-greeting-art-weather-clouds/);
  assert.match(tsx, /panel-greeting-art-weather-cloud/);
  assert.match(tsx, /panel-greeting-art-rain-drop/);
  assert.match(tsx, /panel-greeting-art-lightning-flash/);
  assert.match(tsx, /panel-greeting-art-lightning-bolt/);
  assert.match(tsx, /panel-greeting-art-weather-veil/);
  assert.match(tsx, /WEATHER_CLOUDS\.map/);
  assert.match(tsx, /RAIN_DROPS\.map/);

  assert.match(greeting, /usePanelWeather/);
  assert.match(greeting, /weather=\{weather\.kind\}/);
  assert.match(greeting, /windKmh=\{weather\.windKmh\}/);

  for (const kind of ["partly-cloudy", "cloudy", "rain", "storm"]) {
    assert.match(
      artCss,
      new RegExp(`\\.panel-greeting-art\\[data-weather="${kind}"\\]`),
      `clima ${kind} sem regra de arte no CSS`,
    );
  }
  assert.match(
    artCss,
    /\.panel-greeting-art\[data-weather="partly-cloudy"\] \.panel-greeting-art-weather-clouds\s*\{[^}]*opacity:\s*0\.46/,
  );
  assert.match(
    artCss,
    /\.panel-greeting-art\[data-weather="partly-cloudy"\] \.panel-greeting-art-weather-cloud\s*\{[^}]*var\(--panel-art-weather-cloud-light\)/,
  );
  assert.match(
    artCss,
    /\.panel-greeting-art\[data-weather="partly-cloudy"\] \.panel-greeting-art-weather-veil\s*\{[^}]*opacity:\s*0\.1/,
  );
  assert.match(
    artCss,
    /\.panel-greeting-art\[data-weather="cloudy"\] \.panel-greeting-art-weather-clouds,\s*\.panel-greeting-art\[data-weather="rain"\] \.panel-greeting-art-weather-clouds,\s*\.panel-greeting-art\[data-weather="storm"\] \.panel-greeting-art-weather-clouds\s*\{[^}]*opacity:\s*0\.94/,
  );
  assert.match(
    artCss,
    /\.panel-greeting-art\[data-weather="rain"\] \.panel-greeting-art-rain,\s*\.panel-greeting-art\[data-weather="storm"\] \.panel-greeting-art-rain\s*\{[^}]*opacity:/,
  );
  assert.match(
    artCss,
    /\.panel-greeting-art\[data-weather="storm"\] \.panel-greeting-art-lightning\s*\{[^}]*opacity:\s*1/,
  );
  assert.match(artCss, /@keyframes panel-greeting-rain-fall/);
  assert.match(artCss, /@keyframes panel-greeting-lightning-flash/);
  assert.match(artCss, /@keyframes panel-greeting-lightning-bolt/);
  assert.match(
    artCss,
    /\.panel-greeting-art-rain-drop\s*\{[^}]*animation:\s*panel-greeting-rain-fall/,
  );
  assert.match(
    artCss,
    /\.panel-greeting-art-lightning-flash\s*\{[^}]*animation:\s*panel-greeting-lightning-flash/,
  );
  assert.match(
    artCss,
    /\.panel-greeting-art-lightning-bolt\s*\{[^}]*animation:\s*panel-greeting-lightning-bolt/,
  );

  assertSelectorsPresent(artCss, [
    ".panel-greeting-art--paused .panel-greeting-art-weather-cloud",
    ".panel-greeting-art--paused .panel-greeting-art-rain-drop",
    ".panel-greeting-art--paused .panel-greeting-art-lightning-flash",
    ".panel-greeting-art--paused .panel-greeting-art-lightning-bolt",
  ]);

  const reducedMotionBlock = reducedMotionBlockFrom(css);
  assertReducedMotionSelectors(reducedMotionBlock, [
    ".panel-greeting-art-weather-veil",
    ".panel-greeting-art-weather-cloud",
    ".panel-greeting-art-rain-drop",
    ".panel-greeting-art-lightning-flash",
    ".panel-greeting-art-lightning-bolt",
  ]);
}],
  ["clima do painel: geolocalização desativada usa só o observador padrão", () => {
  const hook = read("app/routes/painel/usePanelWeather.ts");
  assert.match(hook, /const USE_DEVICE_LOCATION = false/);
  assert.match(
    hook,
    /if \(!USE_DEVICE_LOCATION\) return Promise\.resolve\(null\)/,
  );
  // O código de geolocalização continua no arquivo para reativação futura.
  assert.match(hook, /navigator\.geolocation\.getCurrentPosition/);
  assert.match(hook, /position\.coords\.latitude/);
  assert.match(hook, /position\.coords\.longitude/);
  assert.match(hook, /fetchPanelWeather\(\{[^}]*\.\.\.\(coords \?\? \{\}\)/);

  for (const path of ["vercel.json", "config/deploy/vercel.json"]) {
    const config = JSON.parse(read(path));
    const headers = config.headers[0].headers;
    const policy = headers.find(
      (header) => header.key === "Permissions-Policy",
    );
    assert.ok(policy, `${path} sem Permissions-Policy`);
    assert.match(
      policy.value,
      /geolocation=\(self\)/,
      `${path} bloqueia a geolocalização da própria origem`,
    );
  }

  const plist = read("ios/App/App/Info.plist");
  assert.match(plist, /NSLocationWhenInUseUsageDescription/);
  const manifest = read("android/app/src/main/AndroidManifest.xml");
  assert.match(manifest, /ACCESS_COARSE_LOCATION/);
  assert.match(manifest, /ACCESS_FINE_LOCATION/);
}],
]);

testGroup("panel-greeting: clima do painel: aceita coordenadas do usuário na consulta (+2)", [
  ["clima do painel: aceita coordenadas do usuário na consulta", async () => {
  const originalFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url) => {
    calls.push({ url });
    return {
      ok: true,
      json: async () => ({ current: { weather_code: 2 } }),
    };
  };

  try {
    const weather = await fetchPanelWeather({
      latitude: -22.9068,
      longitude: -43.1729,
    });
    assert.deepEqual(weather, { kind: "partly-cloudy", windKmh: 18 });
    assert.match(calls[0].url, /latitude=-22\.9068/);
    assert.match(calls[0].url, /longitude=-43\.1729/);
  } finally {
    globalThis.fetch = originalFetch;
  }
}],
  ["clima: CSP libera o Open-Meteo sem depender de geolocalização", () => {
  for (const path of ["vercel.json", "config/deploy/vercel.json"]) {
    const config = JSON.parse(read(path));
    const headers = config.headers[0].headers;
    const csp = headers.find(
      (header) => header.key === "Content-Security-Policy",
    );
    assert.ok(csp, `${path} sem CSP`);
    assert.match(
      csp.value,
      /connect-src[^;]*https:\/\/api\.open-meteo\.com/,
      `${path} bloqueia o Open-Meteo`,
    );
  }
}],
  ["vento da arte: calmaria venta menos, rajada venta mais", () => {
  assert.deepEqual(resolvePanelWindVisual(NEUTRAL_WIND_KMH), {
    sway: 1,
    time: 1,
  });

  const calm = resolvePanelWindVisual(0);
  assert.equal(calm.sway, 0.25);
  assert.ok(calm.time > 1, "calmaria deveria deixar o ciclo mais lento");

  const strong = resolvePanelWindVisual(45);
  assert.equal(strong.sway, 1.8);
  assert.ok(strong.time < 1, "rajada deveria deixar o ciclo mais rápido");

  const winds = [0, 5, 10, 18, 25, 40, 80];
  for (let i = 1; i < winds.length; i += 1) {
    const previous = resolvePanelWindVisual(winds[i - 1]);
    const current = resolvePanelWindVisual(winds[i]);
    assert.ok(current.sway >= previous.sway, "amplitude não pode cair com mais vento");
    assert.ok(current.time <= previous.time, "ritmo não pode desacelerar com mais vento");
  }

  assert.deepEqual(resolvePanelWindVisual(Number.NaN), { sway: 1, time: 1 });
  assert.deepEqual(resolvePanelWindVisual(-10), resolvePanelWindVisual(0));
}],
]);

test("vento da arte: arte recebe a velocidade e liga variáveis CSS", () => {
  const { css, tsx, artCss } = panelArtFixture();

  assert.match(tsx, /windKmh\?: number/);
  assert.match(tsx, /resolvePanelWindVisual\(windKmh\)/);
  assert.match(tsx, /"--panel-wind-sway": wind\.sway/);
  assert.match(tsx, /"--panel-wind-time": wind\.time/);

  for (const keyframes of [
    "panel-greeting-palm-sway",
    "panel-greeting-palm-frond-sway",
    "panel-greeting-palm-leaf-flex",
    "panel-greeting-cloud-drift",
    "panel-greeting-wave-drift",
    "panel-greeting-wave-swell",
    "panel-greeting-shore-swash",
    "panel-greeting-boat-bob",
    "panel-greeting-rain-fall",
  ]) {
    const block = artCss.slice(
      artCss.indexOf(`@keyframes ${keyframes}`),
    );
    assert.match(
      block.slice(0, block.indexOf("\n}") + 2),
      /var\(--panel-wind-sway/,
      `${keyframes} não acompanha o vento`,
    );
  }

  for (const selector of [
    ".panel-greeting-art-palm",
    ".panel-greeting-art-palm--right",
    ".panel-greeting-art-palm-fronds",
    ".panel-greeting-art-palm-fronds--right",
    ".panel-greeting-art-cloud",
    ".panel-greeting-art-weather-cloud",
    ".panel-greeting-art-wave-row--far",
    ".panel-greeting-art-wave-row--mid",
    ".panel-greeting-art-wave-row--near",
    ".panel-greeting-art-swash",
    ".panel-greeting-art-rain-drop",
  ]) {
    assert.match(
      artCss,
      new RegExp(
        `${selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*\\{[^}]*animation-duration:\\s*calc\\([^}]*var\\(--panel-wind-time`,
      ),
      `${selector} não acompanha o ritmo do vento`,
    );
  }
  assert.match(
    artCss,
    /\.panel-greeting-art-palm-frond-group\s*\{[^}]*--frond-duration:[^}]*animation:\s*panel-greeting-palm-leaf-flex\s*\n?\s*calc\(var\(--frond-duration\) \* var\(--panel-wind-time/,
  );
});
