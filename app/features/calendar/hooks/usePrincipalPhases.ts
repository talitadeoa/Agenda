import { useMemo } from "react";
import { getPrincipalPhaseDates, type PrincipalPhaseInfo } from "@api/lunar";

export function usePrincipalPhases(
  start: Date,
  end: Date,
  enabled = true,
): Record<string, PrincipalPhaseInfo> {
  const startTime = start.getTime();
  const endTime = end.getTime();

  return useMemo(() => {
    if (!enabled) return {};
    return getPrincipalPhaseDates(new Date(startTime), new Date(endTime));
  }, [enabled, startTime, endTime]);
}
