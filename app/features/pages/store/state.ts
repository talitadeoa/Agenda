import type { Page } from "@shared/types";

export interface PagesState {
  pages: Page[];
  selectedPageId: string | null;
  loading: boolean;
}

export const initialPagesState: PagesState = {
  pages: [],
  selectedPageId: null,
  loading: true,
};
