import type { TagsState } from "./state";

export function selectHistoricalUsage(state: TagsState) {
  return state.historicalUsage;
}

export function selectRecentUsage(state: TagsState) {
  return state.recentUsage;
}

export function selectActiveTag(state: TagsState) {
  return state.activeTag;
}
