import type { Page } from "@shared/types";
import type { PagesState } from "./state";

export type PagesAction =
  | { type: "pages/set"; payload: Page[] }
  | { type: "pages/setSelectedPageId"; payload: string | null }
  | { type: "pages/setLoading"; payload: boolean }
  | { type: "pages/replaceState"; payload: PagesState };

export const pagesActions = {
  setPages(pages: Page[]): PagesAction {
    return { type: "pages/set", payload: pages };
  },
  setSelectedPageId(pageId: string | null): PagesAction {
    return { type: "pages/setSelectedPageId", payload: pageId };
  },
  setLoading(loading: boolean): PagesAction {
    return { type: "pages/setLoading", payload: loading };
  },
  replaceState(state: PagesState): PagesAction {
    return { type: "pages/replaceState", payload: state };
  },
};
