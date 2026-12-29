import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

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

function read(relativePath) {
  return readFileSync(resolve(process.cwd(), relativePath), "utf8");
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

test("catálogo de constelações tem os signos, estrelas válidas e índices no limite", () => {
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
});

test("céu de constelações usa o observador de Natal/RN e gira com a hora", () => {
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
});

test("projeção leste: N→L→S, domo comprimido e largura do viewBox", () => {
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
});

test("projeção descarta constelação cortada, esmaece na borda e filtra campo", () => {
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
});

test("constelações na arte aparecem só à noite, sem rótulos e com reduced motion", () => {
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
    "--panel-art-constellation-line",
    "--panel-art-constellation-star",
    "--panel-art-constellation-star-bright",
  ]) {
    assert.match(
      paletteBlock,
      new RegExp(`${token}:\\s*#`),
      `token ${token} sem cor fixa na paleta da arte`,
    );
  }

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

  const reducedMotionBlock = css.slice(
    css.indexOf("@media (prefers-reduced-motion: reduce)"),
  );
  assert.match(reducedMotionBlock, /\.panel-greeting-art-constellations/);
  assert.match(reducedMotionBlock, /\.panel-greeting-art-constellation,/);
});
