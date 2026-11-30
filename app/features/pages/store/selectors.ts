import type { PagesState } from "./state";

export function selectPages(state: PagesState) {
  return state.pages;
}

export function selectSelectedPageId(state: PagesState) {
  return state.selectedPageId;
}

export function selectPagesLoading(state: PagesState) {
  return state.loading;
}
