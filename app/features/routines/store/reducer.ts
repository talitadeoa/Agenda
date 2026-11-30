import type { RoutinesAction } from "./actions";
import type { RoutinesState } from "./state";

export function routinesReducer(
  state: RoutinesState,
  action: RoutinesAction,
): RoutinesState {
  switch (action.type) {
    case "routines/set":
      return {
        ...state,
        routines: action.payload,
      };
    default:
      return state;
  }
}
