import { useCallback } from "react";
import { EditableCell, type EditableCellProps } from "@shared/ui";
import { appendTag, extractTags, useTags } from "@features/tags";

type TaggedEditableCellProps = Omit<
  EditableCellProps,
  "getTagSuggestions" | "onTagAccepted" | "onTextCommit" | "hideTagsWhenNotEditing"
> & {
  commitKey?: string;
};

export function TaggedEditableCell({
  commitKey,
  onTextChange,
  ...props
}: TaggedEditableCellProps) {
  const {
    getSuggestions,
    recordTags,
    consumePendingTag,
  } = useTags();

  const handleTagAccepted = useCallback(
    (tag: string) => {
      recordTags([tag]);
    },
    [recordTags],
  );

  const handleTextCommit = useCallback(
    (text: string) => {
      let committedText = text;

      if (commitKey && text.trim()) {
        const pendingTag = consumePendingTag(commitKey);
        if (pendingTag) {
          const nextText = appendTag(text, pendingTag);
          if (nextText !== text) {
            committedText = nextText;
            onTextChange(nextText);
          }
          recordTags([pendingTag]);
        }
      }

      recordTags(extractTags(committedText));
    },
    [commitKey, consumePendingTag, onTextChange, recordTags],
  );

  return (
    <EditableCell
      {...props}
      onTextChange={onTextChange}
      getTagSuggestions={getSuggestions}
      onTagAccepted={handleTagAccepted}
      onTextCommit={handleTextCommit}
      hideTagsWhenNotEditing
    />
  );
}
