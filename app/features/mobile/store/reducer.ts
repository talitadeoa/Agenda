import type { MobileAction } from "./actions";
import type { MobileState } from "./state";
import { initialMobileState } from "./state";

export function mobileReducer(state: MobileState, action: MobileAction): MobileState {
  switch (action.type) {
    case "mobile/setMobileBacklogRatio":
      return {
        ...state,
        mobileBacklogRatio: action.payload,
      };
    case "mobile/setSwipedPageId":
      return {
        ...state,
        swipedPageId: action.payload,
      };
    case "mobile/setPageToDelete":
      return {
        ...state,
        pageToDelete: action.payload,
      };
    case "mobile/setMobileWeekLayout":
      return {
        ...state,
        mobileWeekLayout: action.payload,
      };
    case "mobile/reset":
      return initialMobileState;
    default:
      return state;
  }
}
