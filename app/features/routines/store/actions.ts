import type { Routine } from "@shared/types";

export type RoutinesAction = { type: "routines/set"; payload: Routine[] };

export const routinesActions = {
  setRoutines(routines: Routine[]): RoutinesAction {
    return { type: "routines/set", payload: routines };
  },
};
