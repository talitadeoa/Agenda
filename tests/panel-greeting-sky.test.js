import test from "node:test";
import assert from "node:assert/strict";

import { computeMoonSkyRoute } from "../app/api/lunar.ts";
import {
  normalizePanelClock,
  pointOnPanelSkyArc,
  resolvePanelMoonPath,
  resolvePanelSkyArcPath,
  resolvePanelSkyState,
} from "../app/routes/painel/panelGreetingSky.ts";

function assertClose(actual, expected, epsilon = 0.001) {
  assert.ok(
    Math.abs(actual - expected) <= epsilon,
    `esperado ${expected}, recebido ${actual}`,
  );
}

test("céu da saudação: sol de dia, lua à noite e troca no horizonte", () => {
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
});

test("céu da saudação: arco mais alto no meio e hora normalizada", () => {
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
});

test("céu da saudação: lua segue a rota real de nascer/pôr", () => {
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
});

test("rota lunar real muda de horário conforme o dia e a fase", () => {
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
});

test("fase da lua: desenha crescente, cheia e quarto nos lados certos", () => {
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
});
