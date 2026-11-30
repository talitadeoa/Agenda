import type { MetasState } from "./state";

export function selectMetas(state: MetasState) {
  return state.metas;
}
