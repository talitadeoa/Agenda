/**
 * Lunar Service
 *
 * All lunar/astronomical calculations. Zero network requests.
 * Uses astronomy-engine for 100% local computation.
 */

import * as astronomy from "astronomy-engine";
import type { LunarDayInfo, LunationEvent, MoonStage } from "@shared/types";
import { getSeasonEventForDate } from "@api/seasons";
import { formatDateForURL } from "@shared/utils/dateUtils";
import { zodiacFromLongitude, stageFromFraction } from "@shared/utils/lunarUtils";
import { phaseLabels, emojiByStage } from "@shared/constants/lunar";

// astronomy-engine ships both CJS and ESM builds; some ESM loaders (e.g. tsx in
// tests) expose only the CJS `default`, so fall back to it when named exports
// are missing.
const Astronomy = (astronomy as { default?: typeof astronomy }).default ?? astronomy;

// ── Observer & timezone ─────────────────────────────────────────────

const DEFAULT_OBSERVER = new Astronomy.Observer(-23.5505, -46.6333, 0);
const TIMEZONE = "America/Sao_Paulo";
const UTC_OFFSET_H = -3;

// ── Helpers ───────────────────────────────────────────────────────────

const timeFormatter = new Intl.DateTimeFormat("pt-BR", {
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: TIMEZONE,
});

function formatLocalTime(utcDate: Date): string {
  return timeFormatter.format(utcDate);
}

function localMidnightUtc(isoDate: string): Date {
  const offsetMs = UTC_OFFSET_H * 3_600_000;
  return new Date(new Date(`${isoDate}T00:00:00Z`).getTime() - offsetMs);
}

function localNoonUtc(isoDate: string): Date {
  const offsetMs = UTC_OFFSET_H * 3_600_000;
  return new Date(new Date(`${isoDate}T12:00:00Z`).getTime() - offsetMs);
}

// ── Moon rise/set ─────────────────────────────────────────────────────

function computeMoonTimes(
  localMidnight: Date,
  observer: astronomy.Observer,
): { moonrise: string | null; moonset: string | null } {
  let moonrise: string | null = null;
  let moonset: string | null = null;

  try {
    const rise = Astronomy.SearchRiseSet(Astronomy.Body.Moon, observer, +1, localMidnight, 1);
    if (rise) moonrise = formatLocalTime(rise.date);
  } catch { /* not found */ }

  try {
    const set = Astronomy.SearchRiseSet(Astronomy.Body.Moon, observer, -1, localMidnight, 1);
    if (set) moonset = formatLocalTime(set.date);
  } catch { /* not found */ }

  return { moonrise, moonset };
}

export interface MoonSkyWindow {
  /** Hora local fracionária em que a lua nasce (pode ser negativa se veio do dia anterior). */
  rise: number;
  /** Hora local fracionária em que a lua se põe (pode passar de 24 se termina no dia seguinte). */
  set: number;
}

const HOUR_MS = 3_600_000;

const MOON_ROUTE_CACHE_LIMIT = 32;
const moonRouteCache = new Map<string, MoonSkyWindow[]>();

function cacheMoonRoute(isoDate: string, windows: MoonSkyWindow[]): MoonSkyWindow[] {
  if (moonRouteCache.size >= MOON_ROUTE_CACHE_LIMIT) {
    const oldest = moonRouteCache.keys().next().value;
    if (oldest !== undefined) moonRouteCache.delete(oldest);
  }
  moonRouteCache.set(isoDate, windows);
  return windows;
}

/**
 * Janelas em que a lua fica acima do horizonte no dia local informado.
 * A rota lunar muda de dia para dia (e de fase para fase): a lua pode
 * nascer de manhã, à tarde, na virada da noite ou só aparecer de madrugada.
 * As janelas são relativas à meia-noite local e podem começar antes de 0h
 * ou terminar depois de 24h para representar um arco que cruza a meia-noite.
 */
export function computeMoonSkyRoute(dateString: string): MoonSkyWindow[] {
  const isoDate = dateString.replace(/\//g, "-");
  const cached = moonRouteCache.get(isoDate);
  if (cached) return cached;

  const midnight = localMidnightUtc(isoDate);
  const midnightMs = midnight.getTime();
  if (!Number.isFinite(midnightMs)) return [];

  const windowStart = new Date(midnightMs - 36 * HOUR_MS);
  const windowEndMs = midnightMs + 48 * HOUR_MS;
  const events: Array<{ at: number; kind: "rise" | "set" }> = [];

  try {
    for (const [direction, kind] of [
      [+1, "rise"],
      [-1, "set"],
    ] as const) {
      let cursor = windowStart;
      for (let guard = 0; guard < 6; guard++) {
        const event = Astronomy.SearchRiseSet(
          Astronomy.Body.Moon,
          DEFAULT_OBSERVER,
          direction,
          cursor,
          2,
        );
        if (!event) break;
        const at = event.date.getTime();
        if (at > windowEndMs) break;
        events.push({ at, kind });
        // Avança um minuto para não encontrar o mesmo evento de novo.
        cursor = new Date(at + 60_000);
      }
    }
  } catch {
    return cacheMoonRoute(isoDate, []);
  }

  events.sort((a, b) => a.at - b.at);
  const windows: MoonSkyWindow[] = [];
  let openRise: number | null = null;

  for (const event of events) {
    if (event.kind === "rise") {
      if (openRise === null) openRise = event.at;
    } else if (openRise !== null) {
      windows.push({
        rise: (openRise - midnightMs) / HOUR_MS,
        set: (event.at - midnightMs) / HOUR_MS,
      });
      openRise = null;
    }
  }

  return cacheMoonRoute(isoDate, windows);
}

// ── Core: computeLunarDay ─────────────────────────────────────────────

function moonStageForIso(isoDate: string): MoonStage {
  return stageFromFraction(Astronomy.MoonPhase(localNoonUtc(isoDate)) / 360);
}

export function moonStageForDate(dateString: string): MoonStage {
  return moonStageForIso(dateString.replace(/\//g, "-"));
}

const LUNAR_DAY_CACHE_LIMIT = 96;
const lunarDayCache = new Map<string, LunarDayInfo>();

export function computeLunarDay(dateString: string): LunarDayInfo {
  const isoDate = dateString.replace(/\//g, "-");
  const cached = lunarDayCache.get(isoDate);
  if (cached) return cached;

  const noon = localNoonUtc(isoDate);

  const illumInfo = Astronomy.Illumination(Astronomy.Body.Moon, noon);
  const illumination = illumInfo.phase_fraction * 100;

  const ecliptic = Astronomy.EclipticGeoMoon(noon);
  const signInfo = zodiacFromLongitude(ecliptic.lon);
  const sign = signInfo ? `${signInfo.symbol} ${signInfo.name}` : null;

  const stage = moonStageForIso(isoDate);
  const emoji = emojiByStage[stage];
  const label = phaseLabels[stage];
  const waxing = stage === "new" || stage.startsWith("waxing") || stage === "first-quarter";

  const { moonrise, moonset } = computeMoonTimes(localMidnightUtc(isoDate), DEFAULT_OBSERVER);

  const result: LunarDayInfo = {
    date: isoDate,
    phase: label,
    illumination,
    sign,
    signSymbol: signInfo?.symbol ?? null,
    signName: signInfo?.name ?? null,
    phaseLabel: label,
    phaseFraction: illumInfo.phase_fraction,
    moonrise,
    moonset,
    emoji,
    waxing,
    seasonEvent: getSeasonEventForDate(isoDate),
    error: false,
  };

  if (lunarDayCache.size >= LUNAR_DAY_CACHE_LIMIT) {
    const oldest = lunarDayCache.keys().next().value;
    if (oldest !== undefined) lunarDayCache.delete(oldest);
  }
  lunarDayCache.set(isoDate, result);
  return result;
}

const PRINCIPAL_PHASE_TARGETS: Array<{ angle: number; stage: MoonStage }> = [
  { angle: 0, stage: "new" },
  { angle: 90, stage: "first-quarter" },
  { angle: 180, stage: "full" },
  { angle: 270, stage: "last-quarter" },
];

export interface PrincipalPhaseInfo {
  stage: MoonStage;
  signSymbol: string | null;
  signName: string | null;
}

function* phasesInRange(
  angle: number,
  startDate: Date,
  endDate: Date,
): Generator<Date> {
  let cursor = startDate;

  for (let guard = 0; guard < 16; guard++) {
    const event = Astronomy.SearchMoonPhase(angle, cursor, 40);
    if (!event) return;

    const eventTime = event.date.getTime();
    if (eventTime > endDate.getTime()) return;
    if (eventTime >= startDate.getTime()) yield event.date;

    cursor = new Date(eventTime + 12 * 3_600_000);
  }
}

export function getPrincipalPhaseDates(
  startDate: Date,
  endDate: Date,
): Record<string, PrincipalPhaseInfo> {
  const result: Record<string, PrincipalPhaseInfo> = {};

  for (const { angle, stage } of PRINCIPAL_PHASE_TARGETS) {
    for (const date of phasesInRange(angle, startDate, endDate)) {
      const ecliptic = Astronomy.EclipticGeoMoon(date);
      const signInfo = zodiacFromLongitude(ecliptic.lon);
      result[formatDateForURL(date)] = {
        stage,
        signSymbol: signInfo?.symbol ?? null,
        signName: signInfo?.name ?? null,
      };
    }
  }

  return result;
}

export function computeLunarMonth(year: number, month: number): Record<string, LunarDayInfo> {
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const results: Record<string, LunarDayInfo> = {};

  for (let day = 1; day <= daysInMonth; day++) {
    const dateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    results[dateStr] = computeLunarDay(dateStr);
  }

  return results;
}

const LUNATION_TARGETS: Array<{ angle: number; stage: "new" | "full" }> = [
  { angle: 0, stage: "new" },
  { angle: 180, stage: "full" },
];

function getLunationsForAngle(
  year: number,
  angle: number,
  stage: "new" | "full",
): LunationEvent[] {
  const startDate = new Date(year, 0, 1);
  const endDate = new Date(year, 11, 31, 23, 59, 59);
  const events: LunationEvent[] = [];

  for (const date of phasesInRange(angle, startDate, endDate)) {
    const ecliptic = Astronomy.EclipticGeoMoon(date);
    const signInfo = zodiacFromLongitude(ecliptic.lon);
    events.push({
      date: formatDateForURL(date),
      stage,
      signSymbol: signInfo?.symbol ?? null,
      signName: signInfo?.name ?? null,
      emoji: emojiByStage[stage],
    });
  }

  return events;
}

export function getLunationsForYear(year: number): {
  newMoons: LunationEvent[];
  fullMoons: LunationEvent[];
} {
  const newMoons: LunationEvent[] = [];
  const fullMoons: LunationEvent[] = [];

  for (const { angle, stage } of LUNATION_TARGETS) {
    const events = getLunationsForAngle(year, angle, stage);
    events.sort((a, b) => a.date.localeCompare(b.date));
    if (stage === "new") newMoons.push(...events);
    else fullMoons.push(...events);
  }

  return { newMoons, fullMoons };
}
