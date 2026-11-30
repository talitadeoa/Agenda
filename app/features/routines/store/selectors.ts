import type { RoutinesState } from "./state";

export function selectRoutines(state: RoutinesState) {
  return state.routines;
}
