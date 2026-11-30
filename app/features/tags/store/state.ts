import type { TagUsage } from "../domain/tagCatalog";

export interface TagsState {
  historicalUsage: TagUsage[];
  recentUsage: TagUsage[];
  activeTag: string | null;
}

export const initialTagsState: TagsState = {
  historicalUsage: [],
  recentUsage: [],
  activeTag: null,
};
