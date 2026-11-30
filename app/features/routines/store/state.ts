import type { Routine } from "@shared/types";

export interface RoutinesState {
  routines: Routine[];
}

export const initialRoutinesState: RoutinesState = {
  routines: [],
};
