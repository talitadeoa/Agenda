import { useMemo } from "react";
import { computeLunarDay } from "@api/lunar";
import { formatDateForURL } from "@shared/utils/dateUtils";

export interface MoonPhaseDisplay {
  emoji: string;
  label: string;
  signSymbol: string | null;
}

export function useMoonPhase(
  date: Date,
  enabled = true,
): MoonPhaseDisplay | null {
  const year = date.getFullYear();
  const month = date.getMonth();
  const day = date.getDate();

  return useMemo(() => {
    if (!enabled) return null;
    const info = computeLunarDay(formatDateForURL(date));
    return {
      emoji: info.emoji ?? "🌙",
      label: info.phaseLabel ?? "",
      signSymbol: info.signSymbol ?? null,
    };
  }, [enabled, year, month, day]); // eslint-disable-line react-hooks/exhaustive-deps
}
