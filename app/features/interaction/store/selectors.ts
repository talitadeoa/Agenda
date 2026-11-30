import type { InteractionState } from "./state";

export function selectActiveSurface(state: InteractionState) {
  return state.activeSurface;
}
