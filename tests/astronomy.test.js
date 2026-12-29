import test from "node:test";
import assert from "node:assert/strict";

import {
  getChristmasSeasonWindow,
  isChristmasSeason,
} from "../app/shared/utils/christmas.ts";
import { getSeasonEventForDate, getSeasonEvents } from "../app/api/seasons.ts";
import {
  DEFAULT_LATITUDE,
  DEFAULT_LONGITUDE,
  getSunTimes,
  isDaylight,
} from "../app/shared/utils/sunTimes.ts";
import { stageFromFraction } from "../app/shared/utils/lunarUtils.ts";
import { mainPhaseByStage } from "../app/shared/constants/lunar.ts";
import { testGroup } from "./helpers/test.js";

const MINUTE = 60_000;
const SYNODIC_MONTH_DAYS = 29.53059;
const SAMPLE_STEPS = 5000;

function mainPhaseShares() {
  const counts = { nova: 0, crescente: 0, cheia: 0, minguante: 0 };

  for (let step = 0; step < SAMPLE_STEPS; step += 1) {
    const stage = stageFromFraction(step / SAMPLE_STEPS);
    counts[mainPhaseByStage[stage]] += 1;
  }

  return Object.fromEntries(
    Object.entries(counts).map(([phase, count]) => [
      phase,
      (count / SAMPLE_STEPS) * SYNODIC_MONTH_DAYS,
    ]),
  );
}

testGroup("astronomy: Christmas season opens two months before Christmas and lasts until January 7 (+2)", [
  ["Christmas season opens two months before Christmas and lasts until January 7", () => {
  assert.equal(isChristmasSeason(new Date(2026, 9, 24, 23, 59, 59, 999)), false);
  assert.equal(isChristmasSeason(new Date(2026, 9, 25, 0, 0, 0, 0)), true);
  assert.equal(isChristmasSeason(new Date(2026, 11, 25, 23, 59, 59, 999)), true);
  assert.equal(isChristmasSeason(new Date(2026, 11, 31, 23, 59, 59, 999)), true);
  assert.equal(isChristmasSeason(new Date(2027, 0, 7, 23, 59, 59, 999)), true);
  assert.equal(isChristmasSeason(new Date(2027, 0, 8, 0, 0, 0, 0)), false);
  assert.equal(isChristmasSeason(new Date(2026, 0, 1, 12)), true);
  assert.equal(isChristmasSeason(new Date(2026, 0, 8, 12)), false);
  assert.equal(isChristmasSeason(new Date(2026, 8, 22, 12)), false);
}],
  ["getChristmasSeasonWindow returns the local October 25 to January 7 window", () => {
  const { start, end } = getChristmasSeasonWindow(2027);

  assert.equal(start.getFullYear(), 2027);
  assert.equal(start.getMonth(), 9);
  assert.equal(start.getDate(), 25);
  assert.equal(start.getHours(), 0);
  assert.equal(end.getFullYear(), 2028);
  assert.equal(end.getMonth(), 0);
  assert.equal(end.getDate(), 7);
  assert.equal(end.getHours(), 23);
  assert.equal(end.getMinutes(), 59);
}],
  ["isChristmasSeason rejects an invalid date", () => {
  assert.equal(isChristmasSeason(new Date(Number.NaN)), false);
}],
]);

testGroup("astronomy: getSeasonEvents returns the four 2026 events on Natal dates (+2)", [
  ["getSeasonEvents returns the four 2026 events on Natal dates", () => {
  const events = getSeasonEvents(2026);

  assert.deepEqual(Object.keys(events).sort(), [
    "2026-03-20",
    "2026-06-21",
    "2026-09-22",
    "2026-12-21",
  ]);
}],
  ["equinoxes and solstices carry southern-hemisphere seasons", () => {
  const events = getSeasonEvents(2026);

  assert.deepEqual(events["2026-03-20"], {
    key: "march-equinox",
    kind: "equinox",
    label: "Equinócio de Outono",
    season: "Outono",
    emoji: "🍂",
    time: "11:45",
  });

  assert.equal(events["2026-06-21"].kind, "solstice");
  assert.equal(events["2026-06-21"].season, "Inverno");
  assert.equal(events["2026-09-22"].kind, "equinox");
  assert.equal(events["2026-09-22"].season, "Primavera");
  assert.equal(events["2026-12-21"].kind, "solstice");
  assert.equal(events["2026-12-21"].season, "Verão");
}],
  ["getSeasonEventForDate looks up by the Natal calendar day", () => {
  assert.equal(getSeasonEventForDate("2026-09-22")?.key, "september-equinox");
  assert.equal(getSeasonEventForDate("2026-09-23"), null);
  assert.equal(getSeasonEventForDate("2026-01-15"), null);
}],
]);

testGroup("astronomy: getSeasonEvents handles years where the December solstice crosses midnight UTC (+2)", [
  ["getSeasonEvents handles years where the December solstice crosses midnight UTC", () => {
  const events = getSeasonEvents(2027);

  assert.equal(events["2027-12-21"]?.key, "december-solstice");
  assert.equal(events["2027-09-23"]?.key, "september-equinox");
}],
  ["getSunTimes returns sunrise before sunset", () => {
  const times = getSunTimes(new Date(Date.UTC(2026, 0, 15, 15)));
  assert.ok(times.sunrise instanceof Date);
  assert.ok(times.sunset instanceof Date);
  assert.ok(times.sunrise.getTime() < times.sunset.getTime());
}],
  ["getSunTimes is close to the equinox at the equator", () => {
  const times = getSunTimes(new Date(Date.UTC(2026, 2, 21, 12)), 0, 0);

  assert.equal(times.polarDay, false);
  assert.ok(
    Math.abs(times.sunrise.getTime() - Date.UTC(2026, 2, 21, 6)) < 20 * MINUTE,
    "equinox sunrise should be near 06:00 UTC",
  );
  assert.ok(
    Math.abs(times.sunset.getTime() - Date.UTC(2026, 2, 21, 18)) < 20 * MINUTE,
    "equinox sunset should be near 18:00 UTC",
  );
}],
]);

testGroup("astronomy: getSunTimes flags polar day and polar night (+2)", [
  ["getSunTimes flags polar day and polar night", () => {
  const polarDay = getSunTimes(new Date(Date.UTC(2026, 5, 21, 12)), 80, 0);
  assert.equal(polarDay.polarDay, true);
  assert.equal(polarDay.sunrise, null);

  const polarNight = getSunTimes(new Date(Date.UTC(2026, 11, 21, 12)), 80, 0);
  assert.equal(polarNight.polarDay, false);
  assert.equal(polarNight.sunrise, null);
}],
  ["isDaylight follows the sun for the default observer", () => {
  assert.equal(isDaylight(new Date(Date.UTC(2026, 0, 15, 15))), true);
  assert.equal(isDaylight(new Date(Date.UTC(2026, 0, 16, 3))), false);
  assert.equal(isDaylight(new Date(), DEFAULT_LATITUDE, DEFAULT_LONGITUDE), isDaylight(new Date()));
}],
  ["isDaylight is always true during a polar day", () => {
  assert.equal(
    isDaylight(new Date(Date.UTC(2026, 5, 21, 3)), 80, 0),
    true,
  );
}],
]);

testGroup("astronomy: stageFromFraction acerta as fases principais exatas (+2)", [
  ["stageFromFraction acerta as fases principais exatas", () => {
  assert.equal(stageFromFraction(0), "new");
  assert.equal(stageFromFraction(0.25), "first-quarter");
  assert.equal(stageFromFraction(0.5), "full");
  assert.equal(stageFromFraction(0.75), "last-quarter");
  assert.equal(stageFromFraction(null), "new");
  assert.equal(stageFromFraction(1), "new");
  assert.equal(stageFromFraction(-0.25), "last-quarter");
}],
  ["todos os oito estágios aparecem ao longo do ciclo", () => {
  const seen = new Set();
  for (let step = 0; step < SAMPLE_STEPS; step += 1) {
    seen.add(stageFromFraction(step / SAMPLE_STEPS));
  }

  assert.equal(seen.size, 8);
}],
  ["fases principais duram cerca de uma semana cada", () => {
  const days = mainPhaseShares();
  const values = Object.values(days);
  const shortest = Math.min(...values);
  const longest = Math.max(...values);

  // Um quarto do ciclo sinódico ≈ 7,4 dias.
  for (const [phase, duration] of Object.entries(days)) {
    assert.ok(
      duration >= 6.8 && duration <= 8.2,
      `${phase}: ${duration.toFixed(2)} dias por ciclo`,
    );
  }

  // Antes Nova/Cheia duravam ~3,6 dias contra ~11 dias de Crescente/Minguante.
  assert.ok(
    longest - shortest <= 1.2,
    `diferença entre fases: ${(longest - shortest).toFixed(2)} dias`,
  );
}],
]);

test("Lua Nova e Lua Cheia ficam maiores que os ~3,7 dias anteriores", () => {
  const days = mainPhaseShares();

  assert.ok(days.nova > 6.5, `nova: ${days.nova.toFixed(2)} dias`);
  assert.ok(days.cheia > 6.5, `cheia: ${days.cheia.toFixed(2)} dias`);
});

