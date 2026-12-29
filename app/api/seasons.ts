/**
 * Seasons Service
 *
 * Solstices and equinoxes computed locally with astronomy-engine.
 * Labels follow the southern hemisphere, matching the app's Natal (RN) observer.
 */

import * as astronomy from "astronomy-engine";
import type { SeasonEvent, SeasonEventKey } from "@shared/types";

// astronomy-engine ships both CJS and ESM builds; some ESM loaders (e.g. tsx in
// tests) expose only the CJS `default`, so fall back to it when named exports
// are missing.
const Astronomy = (astronomy as { default?: typeof astronomy }).default ?? astronomy;

const TIMEZONE = "America/Fortaleza";

const dateFormatter = new Intl.DateTimeFormat("en-CA", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  timeZone: TIMEZONE,
});

const timeFormatter = new Intl.DateTimeFormat("pt-BR", {
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: TIMEZONE,
});

interface SeasonDefinition {
  key: SeasonEventKey;
  field: keyof astronomy.SeasonInfo;
  kind: SeasonEvent["kind"];
  label: string;
  season: string;
  emoji: string;
}

const SEASON_DEFINITIONS: SeasonDefinition[] = [
  {
    key: "march-equinox",
    field: "mar_equinox",
    kind: "equinox",
    label: "Equinócio de Outono",
    season: "Outono",
    emoji: "🍂",
  },
  {
    key: "june-solstice",
    field: "jun_solstice",
    kind: "solstice",
    label: "Solstício de Inverno",
    season: "Inverno",
    emoji: "❄️",
  },
  {
    key: "september-equinox",
    field: "sep_equinox",
    kind: "equinox",
    label: "Equinócio de Primavera",
    season: "Primavera",
    emoji: "🌸",
  },
  {
    key: "december-solstice",
    field: "dec_solstice",
    kind: "solstice",
    label: "Solstício de Verão",
    season: "Verão",
    emoji: "☀️",
  },
];

function isoDateInTimeZone(date: Date): string {
  const parts = dateFormatter.formatToParts(date);
  const year = parts.find((part) => part.type === "year")?.value ?? "";
  const month = parts.find((part) => part.type === "month")?.value ?? "";
  const day = parts.find((part) => part.type === "day")?.value ?? "";
  return `${year}-${month}-${day}`;
}

const eventsByYear = new Map<number, Record<string, SeasonEvent>>();

export function getSeasonEvents(year: number): Record<string, SeasonEvent> {
  const cached = eventsByYear.get(year);
  if (cached) return cached;

  const seasons = Astronomy.Seasons(year);
  const events: Record<string, SeasonEvent> = {};

  for (const definition of SEASON_DEFINITIONS) {
    const time = seasons[definition.field].date;
    events[isoDateInTimeZone(time)] = {
      key: definition.key,
      kind: definition.kind,
      label: definition.label,
      season: definition.season,
      emoji: definition.emoji,
      time: timeFormatter.format(time),
    };
  }

  eventsByYear.set(year, events);
  return events;
}

export function getSeasonEventForDate(dateString: string): SeasonEvent | null {
  const year = Number(dateString.slice(0, 4));
  if (!Number.isInteger(year)) return null;

  return getSeasonEvents(year)[dateString] ?? null;
}
