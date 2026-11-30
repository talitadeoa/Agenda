import type { MobileWeekLayout } from "./state";

export type MobileAction =
  | { type: "mobile/setMobileBacklogRatio"; payload: number }
  | { type: "mobile/setSwipedPageId"; payload: string | null }
  | { type: "mobile/setPageToDelete"; payload: string | null }
  | { type: "mobile/setMobileWeekLayout"; payload: MobileWeekLayout }
  | { type: "mobile/reset" };

export const mobileActions = {
  setMobileBacklogRatio(mobileBacklogRatio: number): MobileAction {
    return { type: "mobile/setMobileBacklogRatio", payload: mobileBacklogRatio };
  },
  setSwipedPageId(swipedPageId: string | null): MobileAction {
    return { type: "mobile/setSwipedPageId", payload: swipedPageId };
  },
  setPageToDelete(pageToDelete: string | null): MobileAction {
    return { type: "mobile/setPageToDelete", payload: pageToDelete };
  },
  setMobileWeekLayout(mobileWeekLayout: MobileWeekLayout): MobileAction {
    return { type: "mobile/setMobileWeekLayout", payload: mobileWeekLayout };
  },
  reset(): MobileAction {
    return { type: "mobile/reset" };
  },
};
