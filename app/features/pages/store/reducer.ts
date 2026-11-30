import type { PagesAction } from "./actions";
import type { PagesState } from "./state";

export function pagesReducer(state: PagesState, action: PagesAction): PagesState {
  switch (action.type) {
    case "pages/set":
      return {
        ...state,
        pages: action.payload,
      };
    case "pages/setSelectedPageId":
      return {
        ...state,
        selectedPageId: action.payload,
      };
    case "pages/setLoading":
      return {
        ...state,
        loading: action.payload,
      };
    case "pages/replaceState":
      return action.payload;
    default:
      return state;
  }
}
