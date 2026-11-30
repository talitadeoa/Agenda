import test from "node:test";
import assert from "node:assert/strict";

import {
  DEFAULT_LATITUDE,
  DEFAULT_LONGITUDE,
  getSunTimes,
  isDaylight,
} from "../app/shared/utils/sunTimes.ts";

const MINUTE = 60_000;

test("getSunTimes returns sunrise before sunset", () => {
  const times = getSunTimes(new Date(Date.UTC(2026, 0, 15, 15)));
  assert.ok(times.sunrise instanceof Date);
  assert.ok(times.sunset instanceof Date);
  assert.ok(times.sunrise.getTime() < times.sunset.getTime());
});

test("getSunTimes is close to the equinox at the equator", () => {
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
});

test("getSunTimes flags polar day and polar night", () => {
  const polarDay = getSunTimes(new Date(Date.UTC(2026, 5, 21, 12)), 80, 0);
  assert.equal(polarDay.polarDay, true);
  assert.equal(polarDay.sunrise, null);

  const polarNight = getSunTimes(new Date(Date.UTC(2026, 11, 21, 12)), 80, 0);
  assert.equal(polarNight.polarDay, false);
  assert.equal(polarNight.sunrise, null);
});

test("isDaylight follows the sun for the default observer", () => {
  assert.equal(isDaylight(new Date(Date.UTC(2026, 0, 15, 15))), true);
  assert.equal(isDaylight(new Date(Date.UTC(2026, 0, 16, 3))), false);
  assert.equal(isDaylight(new Date(), DEFAULT_LATITUDE, DEFAULT_LONGITUDE), isDaylight(new Date()));
});

test("isDaylight is always true during a polar day", () => {
  assert.equal(
    isDaylight(new Date(Date.UTC(2026, 5, 21, 3)), 80, 0),
    true,
  );
});
