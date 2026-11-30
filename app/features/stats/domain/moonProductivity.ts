import type { MainMoonPhase } from "@shared/types";
import type { StatsNote } from "@api/stats";
import {
  MAIN_MOON_PHASES,
  mainPhaseEmoji,
  mainPhaseLabels,
  mainPhaseShortLabels,
} from "@shared/constants/lunar";

export type MoonPhaseResolver = (date: string) => MainMoonPhase;

export interface MoonPhaseProductivity {
  phase: MainMoonPhase;
  label: string;
  name: string;
  emoji: string;
  completed: number;
}

export function tasksByMoonPhase(
  taskNotes: StatsNote[],
  resolvePhase: MoonPhaseResolver,
): MoonPhaseProductivity[] {
  const completedByPhase = new Map<MainMoonPhase, number>();
  for (const phase of MAIN_MOON_PHASES) {
    completedByPhase.set(phase, 0);
  }

  for (const note of taskNotes) {
    if (!note.isCheckbox || note.routineId || !note.completed) continue;
    const phase = resolvePhase(note.date);
    completedByPhase.set(phase, (completedByPhase.get(phase) ?? 0) + 1);
  }

  return MAIN_MOON_PHASES.map((phase) => ({
    phase,
    label: mainPhaseShortLabels[phase],
    name: mainPhaseLabels[phase],
    emoji: mainPhaseEmoji[phase],
    completed: completedByPhase.get(phase) ?? 0,
  }));
}
