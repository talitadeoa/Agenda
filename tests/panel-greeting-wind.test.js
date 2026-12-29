import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { NEUTRAL_WIND_KMH } from "../app/api/weather.ts";
import { resolvePanelWindVisual } from "../app/routes/painel/panelGreetingWind.ts";

function read(relativePath) {
  return readFileSync(resolve(process.cwd(), relativePath), "utf8");
}

test("vento da arte: calmaria venta menos, rajada venta mais", () => {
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
});

test("vento da arte: arte recebe a velocidade e liga variáveis CSS", () => {
  const css = read("app/styles/painel.css");
  const tsx = read("app/routes/painel/PanelGreetingArt.tsx");
  const artCss = css.slice(
    css.indexOf(".panel-greeting-art {"),
    css.indexOf(".panel-greeting-title,"),
  );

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
