/**
 * Sun times
 *
 * Local sunrise/sunset computed with astronomy-engine (VSOP87 models),
 * zero network requests. Uses the same observer as the lunar service
 * (São Paulo) since the app has no user location configured.
 */

import * as astronomy from "astronomy-engine";

// astronomy-engine ships both CJS and ESM builds; some ESM loaders (e.g. tsx in
// tests) expose only the CJS `default`, so fall back to it when named exports
// are missing.
const Astronomy = (astronomy as { default?: typeof astronomy }).default ?? astronomy;

export const DEFAULT_LATITUDE = -23.5505;
export const DEFAULT_LONGITUDE = -46.6333;

export interface SunTimes {
  sunrise: Date | null;
  sunset: Date | null;
  polarDay: boolean;
}

export function getSunTimes(
  date: Date = new Date(),
  latitude = DEFAULT_LATITUDE,
  longitude = DEFAULT_LONGITUDE,
): SunTimes {
  const observer = new Astronomy.Observer(latitude, longitude, 0);
  const noon = new Date(
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), 12),
  );
  const previousNoon = new Date(noon.getTime() - 86_400_000);

  // SearchRiseSet only searches forward, so the day's sunrise is found
  // starting from the previous noon while the sunset is found from noon.
  let sunrise: Date | null = null;
  try {
    sunrise =
      Astronomy.SearchRiseSet(Astronomy.Body.Sun, observer, +1, previousNoon, 1)
        ?.date ?? null;
  } catch {
    // Sun does not rise within the window.
  }

  let sunset: Date | null = null;
  try {
    sunset =
      Astronomy.SearchRiseSet(Astronomy.Body.Sun, observer, -1, noon, 1)
        ?.date ?? null;
  } catch {
    // Sun does not set within the window.
  }

  if (sunrise && sunset) return { sunrise, sunset, polarDay: false };
  if (sunrise && !sunset) return { sunrise, sunset: null, polarDay: true };

  // Both crossings failed: the sun stays above (polar day) or below
  // (polar night) the horizon. Noon altitude disambiguates.
  const equator = Astronomy.Equator(Astronomy.Body.Sun, noon, observer, true, true);
  const horizon = Astronomy.Horizon(
    noon,
    observer,
    equator.ra,
    equator.dec,
    "normal",
  );
  return {
    sunrise: null,
    sunset: null,
    polarDay: horizon.altitude > 0,
  };
}

export function isDaylight(
  date: Date = new Date(),
  latitude = DEFAULT_LATITUDE,
  longitude = DEFAULT_LONGITUDE,
): boolean {
  const { sunrise, sunset, polarDay } = getSunTimes(date, latitude, longitude);
  if (polarDay) return true;
  if (!sunrise || !sunset) return false;

  const time = date.getTime();
  return time >= sunrise.getTime() && time < sunset.getTime();
}
