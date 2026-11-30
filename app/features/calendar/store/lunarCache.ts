import type { LunarDayInfo } from "@shared/types";

type ComputeLunarMonth = (
  year: number,
  monthIndex: number,
) => Record<string, LunarDayInfo>;
type ComputeLunarDay = (dateStr: string) => LunarDayInfo;

interface LunarCacheDeps {
  computeMonth: ComputeLunarMonth;
  computeDay: ComputeLunarDay;
}

function monthKey(dateStr: string): string {
  return dateStr.slice(0, 7);
}

export function createLunarCache({ computeMonth, computeDay }: LunarCacheDeps) {
  const monthCache = new Map<string, Record<string, LunarDayInfo>>();

  function ensureMonth(key: string): Record<string, LunarDayInfo> {
    const cached = monthCache.get(key);
    if (cached) return cached;

    const [year, month] = key.split("-").map(Number);
    const computed = computeMonth(year, month - 1);
    monthCache.set(key, computed);
    return computed;
  }

  function getLunarDay(dateStr: string): LunarDayInfo {
    const data = ensureMonth(monthKey(dateStr));
    return data[dateStr] ?? computeDay(dateStr);
  }

  function getLunarDays(dateStrings: string[]): Record<string, LunarDayInfo> {
    const months = new Set(dateStrings.map(monthKey));
    for (const key of months) ensureMonth(key);

    const out: Record<string, LunarDayInfo> = {};
    for (const dateStr of dateStrings) out[dateStr] = getLunarDay(dateStr);
    return out;
  }

  return {
    getLunarDay,
    getLunarDays,
  };
}
