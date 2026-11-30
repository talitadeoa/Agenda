export { useTagsContext } from "./store";
export { TagsProvider } from "./store";
export type { TagsContextValue } from "./store";
export { useTags } from "./hooks/useTags";
export {
  appendTag,
  collectTagUsage,
  extractTags,
  filterBacklogByTag,
  filterNotesByDateByTag,
  filterNotesByTag,
  filterTagUsageByTexts,
  formatTag,
  getActiveTagQuery,
  hasImportantTag,
  IMPORTANT_TAG,
  mergeTagUsage,
  normalizeTag,
  removeTag,
  removeTags,
  sortTagUsage,
  suggestTags,
  textHasTag,
  tokenizeTags,
} from "./domain/tagCatalog";
export type {
  ActiveTagQuery,
  TagSource,
  TagTextSegment,
  TagUsage,
} from "./domain/tagCatalog";
