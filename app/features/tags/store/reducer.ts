import { mergeTagUsage, normalizeTag } from "../domain/tagCatalog";
import type { TagsAction } from "./actions";
import type { TagsState } from "./state";

export function tagsReducer(state: TagsState, action: TagsAction): TagsState {
  switch (action.type) {
    case "tags/setHistoricalUsage":
      return {
        ...state,
        historicalUsage: action.payload,
      };
    case "tags/recordRecentUsage":
      return {
        ...state,
        recentUsage: mergeTagUsage(state.recentUsage, action.payload.usage),
      };
    case "tags/setActiveTag": {
      const nextTag = action.payload ? normalizeTag(action.payload) : null;
      return {
        ...state,
        activeTag: nextTag && nextTag === state.activeTag ? null : nextTag,
      };
    }
    default:
      return state;
  }
}
