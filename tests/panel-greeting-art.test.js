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
    assert.match(tsx, new RegExp(`id="${gradientId}"`));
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
    "--panel-art-palm-nut-pore",
    "--panel-art-palm-nut-shine",
    "--panel-art-palm-leaf-dark",
    "--panel-art-palm-leaf",
    "--panel-art-palm-leaf-light",
    "--panel-art-palm-leaf-shadow",
    "--panel-art-palm-leaf-spot",
    "--panel-art-palm-leaf-spot-light",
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
  assert.match(
    reducedMotionBlock,
    /\.panel-greeting-art-palm-frond-group\s*\{[^}]*will-change:\s*auto/,
    "reduced motion deve liberar as camadas de composição",
  );
});

test("caranguejos aparecem de vez em quando nos dois lados da areia", () => {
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
    "--panel-art-crab-shell",
    "--panel-art-crab-shell-light",
    "--panel-art-crab-shell-dark",
    "--panel-art-crab-eye",
    "--panel-art-crab-eye-shine",
    "--panel-art-crab-shadow",
  ]) {
    assert.match(
      paletteBlock,
      new RegExp(`${token}:\\s*#`),
      `token ${token} sem cor fixa`,
    );
  }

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
  for (const className of [
    "panel-greeting-art-crab-shell",
    "panel-greeting-art-crab-shell-light",
    "panel-greeting-art-crab-shell-dark",
    "panel-greeting-art-crab-leg",
    "panel-greeting-art-crab-claw",
    "panel-greeting-art-crab-eye",
    "panel-greeting-art-crab-eye-shine",
    "panel-greeting-art-crab-shadow",
  ]) {
    assert.match(tsx, new RegExp(className), `caranguejo sem ${className}`);
  }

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

  const reducedMotionBlock = css.slice(
    css.indexOf("@media (prefers-reduced-motion: reduce)"),
  );
  for (const selector of [
    ".panel-greeting-art-crab",
    ".panel-greeting-art-crab-claws",
  ]) {
    assert.match(
      reducedMotionBlock,
      new RegExp(selector.replace(".", "\\.")),
      `${selector} sem desligamento no reduced motion`,
    );
  }
  assert.match(
    reducedMotionBlock,
    /\.panel-greeting-art-crab,/,
    "reduced motion deve esconder o caranguejo (opacidade base 0)",
  );
});

test("farol tem feixe oscilante, reflexo e luz própria por período", () => {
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
    "--panel-art-tower",
    "--panel-art-tower-light",
    "--panel-art-tower-shade",
    "--panel-art-lantern",
  ]) {
    assert.match(
      paletteBlock,
      new RegExp(`${token}:\\s*#`),
      `token ${token} sem cor fixa`,
    );
  }

  for (const gradientId of [
    "panel-greeting-tower-gradient",
    "panel-greeting-beacon-beam-left-gradient",
    "panel-greeting-beacon-beam-right-gradient",
    "panel-greeting-beacon-halo-gradient",
  ]) {
    assert.match(tsx, new RegExp(`id="${gradientId}"`));
  }
  assert.match(tsx, /panel-greeting-art-beacon-beam--left/);
  assert.match(tsx, /panel-greeting-art-beacon-beam--right/);
  assert.match(tsx, /panel-greeting-art-beacon-beams/);
  assert.match(tsx, /panel-greeting-art-beacon-halo/);
  assert.match(tsx, /panel-greeting-art-beacon-reflections/);
  assert.match(tsx, /panel-greeting-art-beacon-reflection--a/);
  assert.match(tsx, /panel-greeting-art-beacon-reflection--b/);
  assert.match(tsx, /panel-greeting-art-beacon-reflection--c/);
  for (const className of [
    "panel-greeting-art-lighthouse-door",
    "panel-greeting-art-lighthouse-window",
    "panel-greeting-art-lighthouse-mullions",
    "panel-greeting-art-lighthouse-finial",
  ]) {
    assert.match(tsx, new RegExp(className));
  }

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

  for (const selector of [
    ".panel-greeting-art--paused .panel-greeting-art-beacon-beam",
    ".panel-greeting-art--paused .panel-greeting-art-beacon-halo",
    ".panel-greeting-art--paused .panel-greeting-art-beacon-reflection",
  ]) {
    assert.match(artCss, new RegExp(selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  }
  const reducedMotionBlock = css.slice(
    css.indexOf("@media (prefers-reduced-motion: reduce)"),
  );
  for (const selector of [
    ".panel-greeting-art-beacon-beam",
    ".panel-greeting-art-beacon-halo",
    ".panel-greeting-art-beacon-reflection",
  ]) {
    assert.match(
      reducedMotionBlock,
      new RegExp(selector.replace(".", "\\.")),
      `${selector} sem desligamento no reduced motion`,
    );
  }
});

test("cenário ganha detalhes mais realistas sem perder a paleta fixa", () => {
  const css = read("app/styles/painel.css");
  const tsx = read("app/routes/painel/PanelGreetingArt.tsx");
  const artCss = css.slice(
    css.indexOf(".panel-greeting-art {"),
    css.indexOf(".panel-greeting-title,"),
  );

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

  for (const selector of [
    ".panel-greeting-art--paused .panel-greeting-art-sun-rays",
    ".panel-greeting-art--paused .panel-greeting-art-cloud",
    ".panel-greeting-art--paused .panel-greeting-art-star",
    ".panel-greeting-art--paused .panel-greeting-art-bird",
    ".panel-greeting-art--paused .panel-greeting-art-glint",
    ".panel-greeting-art--paused .panel-greeting-art-reflection-row",
  ]) {
    assert.match(artCss, new RegExp(selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  }
  const reducedMotionBlock = css.slice(
    css.indexOf("@media (prefers-reduced-motion: reduce)"),
  );
  for (const selector of [
    ".panel-greeting-art-sun-rays",
    ".panel-greeting-art-cloud",
    ".panel-greeting-art-star",
    ".panel-greeting-art-bird",
    ".panel-greeting-art-glint",
    ".panel-greeting-art-reflection-row",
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
