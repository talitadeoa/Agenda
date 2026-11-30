import type { InteractionAction } from "./actions";
import type { InteractionState, InteractionSurface } from "./state";
import { initialInteractionState } from "./state";

function resolveNextSurface(
  state: InteractionState,
  next: InteractionSurface,
): InteractionState {
  if (next === state.activeSurface) return state;

  // The backlog opens as a bottom sheet over whatever surface is showing; keep
  // that surface so it can be restored (and stay visible) once the backlog closes.
  if (next === "backlog") {
    return { activeSurface: next, previousSurface: state.activeSurface };
  }

  if (state.activeSurface === "backlog" && state.previousSurface) {
    return { activeSurface: state.previousSurface, previousSurface: null };
  }

  return { activeSurface: next, previousSurface: null };
}

export function interactionReducer(
  state: InteractionState,
  action: InteractionAction,
): InteractionState {
  switch (action.type) {
    case "interaction/setActiveSurface":
    case "interaction/openSurface":
      return resolveNextSurface(state, action.payload);
    case "interaction/closeSurface":
      if (action.payload && state.activeSurface !== action.payload) return state;
      if (state.activeSurface === null) return state;
      return resolveNextSurface(state, null);
    case "interaction/toggleSurface":
      return resolveNextSurface(
        state,
        state.activeSurface === action.payload ? null : action.payload,
      );
    case "interaction/resetSurfaceState":
      if (state.activeSurface === null && state.previousSurface === null) {
        return state;
      }
      return initialInteractionState;
    default:
      return state;
  }
}
