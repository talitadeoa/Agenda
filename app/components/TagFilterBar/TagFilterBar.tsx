import { useMemo } from "react";
import { filterTagUsageByTexts, useTags } from "@features/tags";

interface TagFilterBarProps {
  className?: string;
  max?: number;
  visibleTexts?: Array<string | null | undefined>;
}

export function TagFilterBar({
  className,
  max = 24,
  visibleTexts,
}: TagFilterBarProps) {
  const { tags, activeTag, toggleTag } = useTags();

  const scopedTags = useMemo(() => {
    if (!visibleTexts) return tags;
    return filterTagUsageByTexts(tags, visibleTexts);
  }, [tags, visibleTexts]);

  const visibleTags = useMemo(() => {
    if (!activeTag || scopedTags.some((tag) => tag.tag === activeTag)) {
      return scopedTags;
    }

    const active = tags.find((tag) => tag.tag === activeTag) ?? {
      tag: activeTag,
      label: activeTag,
      lastUsedAt: 0,
      count: 0,
    };
    return [active, ...scopedTags];
  }, [tags, scopedTags, activeTag]);

  if (visibleTags.length === 0) return null;

  return (
    <div
      className={`tag-filter-bar ${className ?? ""}`.trim()}
      role="group"
      aria-label="Filtrar por tags"
    >
      {visibleTags.slice(0, Math.max(0, max)).map((tag) => {
        const isActive = activeTag === tag.tag;

        return (
          <button
            key={tag.tag}
            type="button"
            className={`tag-filter-chip ${isActive ? "active" : ""}`.trim()}
            aria-pressed={isActive}
            title={
              isActive
                ? `Remover filtro de #${tag.label}`
                : `Filtrar por #${tag.label}`
            }
            onClick={() => toggleTag(tag.tag)}
          >
            <span className="tag-filter-hash" aria-hidden>
              #
            </span>
            {tag.label}
          </button>
        );
      })}
    </div>
  );
}
