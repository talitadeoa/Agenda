import type { MetasAction } from "./actions";
import type { MetasState } from "./state";

export function metasReducer(
  state: MetasState,
  action: MetasAction,
): MetasState {
  switch (action.type) {
    case "metas/set":
      return {
        ...state,
        metas: action.payload,
      };
    default:
      return state;
  }
}
