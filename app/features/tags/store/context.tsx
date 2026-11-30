import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  type ReactNode,
} from "react";
import type { TagUsage } from "../domain/tagCatalog";
import {
  collectTagUsage,
  mergeTagUsage,
  normalizeTag,
  sortTagUsage,
  suggestTags,
} from "../domain/tagCatalog";
import { fetchHistoricalTagSources } from "@api/tags";
import { useAuth } from "@core/auth";
import { tagsActions } from "./actions";
import { tagsReducer } from "./reducer";
import { initialTagsState } from "./state";

export interface TagsContextValue {
  tags: TagUsage[];
  activeTag: string | null;
  getSuggestions: (query: string) => TagUsage[];
  recordTags: (labels: string[]) => void;
  markPendingTag: (itemId: string, tag: string) => void;
  consumePendingTag: (itemId: string) => string | null;
  toggleTag: (tag: string) => void;
  clearTag: () => void;
}

const TagsContext = createContext<TagsContextValue | undefined>(undefined);

interface TagsProviderProps {
  children: ReactNode;
}

export function TagsProvider({ children }: TagsProviderProps) {
  const { user } = useAuth();
  const [state, dispatch] = useReducer(tagsReducer, initialTagsState);
  const pendingTagsRef = useRef(new Map<string, string>());

  useEffect(() => {
    let active = true;

    fetchHistoricalTagSources(user?.id ?? null)
      .then((sources) => {
        if (!active) return;
        dispatch(tagsActions.setHistoricalUsage(collectTagUsage(sources)));
      })
      .catch((error) => {
        console.error("Error loading tag history:", error);
        if (active) dispatch(tagsActions.setHistoricalUsage([]));
      });

    return () => {
      active = false;
    };
  }, [user?.id]);

  const tags = useMemo(
    () =>
      sortTagUsage(
        mergeTagUsage(state.historicalUsage, state.recentUsage),
      ),
    [state.historicalUsage, state.recentUsage],
  );

  const getSuggestions = useCallback(
    (query: string) => suggestTags(tags, query, 6),
    [tags],
  );

  const recordTags = useCallback((labels: string[]) => {
    if (labels.length === 0) return;
    dispatch(tagsActions.recordRecentUsage(labels, Date.now()));
  }, []);

  const markPendingTag = useCallback((itemId: string, tag: string) => {
    const normalized = normalizeTag(tag);
    if (!itemId || !normalized) return;
    pendingTagsRef.current.set(itemId, normalized);
  }, []);

  const consumePendingTag = useCallback((itemId: string) => {
    const tag = pendingTagsRef.current.get(itemId) ?? null;
    if (tag) pendingTagsRef.current.delete(itemId);
    return tag;
  }, []);

  const toggleTag = useCallback((tag: string) => {
    dispatch(tagsActions.setActiveTag(tag));
  }, []);

  const clearTag = useCallback(() => {
    dispatch(tagsActions.setActiveTag(null));
  }, []);

  const value = useMemo<TagsContextValue>(
    () => ({
      tags,
      activeTag: state.activeTag,
      getSuggestions,
      recordTags,
      markPendingTag,
      consumePendingTag,
      toggleTag,
      clearTag,
    }),
    [
      tags,
      state.activeTag,
      getSuggestions,
      recordTags,
      markPendingTag,
      consumePendingTag,
      toggleTag,
      clearTag,
    ],
  );

  return <TagsContext.Provider value={value}>{children}</TagsContext.Provider>;
}

export function useTagsContext(): TagsContextValue {
  const context = useContext(TagsContext);
  if (!context) {
    throw new Error("useTags must be used within a TagsProvider");
  }
  return context;
}
