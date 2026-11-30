import test from "node:test";
import assert from "node:assert/strict";

import { getSeasonEventForDate, getSeasonEvents } from "../app/api/seasons.ts";

test("getSeasonEvents returns the four 2026 events on São Paulo dates", () => {
  const events = getSeasonEvents(2026);

  assert.deepEqual(Object.keys(events).sort(), [
    "2026-03-20",
    "2026-06-21",
    "2026-09-22",
    "2026-12-21",
  ]);
});

test("equinoxes and solstices carry southern-hemisphere seasons", () => {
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
});

test("getSeasonEventForDate looks up by the São Paulo calendar day", () => {
  assert.equal(getSeasonEventForDate("2026-09-22")?.key, "september-equinox");
  assert.equal(getSeasonEventForDate("2026-09-23"), null);
  assert.equal(getSeasonEventForDate("2026-01-15"), null);
});

test("getSeasonEvents handles years where the December solstice crosses midnight UTC", () => {
  const events = getSeasonEvents(2027);

  assert.equal(events["2027-12-21"]?.key, "december-solstice");
  assert.equal(events["2027-09-23"]?.key, "september-equinox");
});
