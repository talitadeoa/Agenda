import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { createPortal, flushSync } from "react-dom";
import type { TagSuggestion } from "@shared/types";
import {
  extractTags,
  getActiveTagQuery,
  normalizeTag,
  removeTag,
  removeTags,
  tokenizeTags,
} from "@shared/utils/tags";
import { scrollInputIntoView } from "@shared/hooks/useMobileKeyboard";
import { isTapWithinTolerance } from "@shared/utils/swipeOffset";

export interface EditableCellProps {
  text: string;
  onTextChange: (text: string) => void;
  onEnter: () => void;
  onBackspaceEmpty?: () => void;
  shouldFocus?: boolean;
  onFocused?: () => void;
  placeholder?: string;
  className?: string;
  completed?: boolean;
  readOnly?: boolean;
  extraKeyDown?: (e: KeyboardEvent<HTMLDivElement>) => boolean;
  getTagSuggestions?: (query: string) => TagSuggestion[];
  onTagAccepted?: (tag: string) => void;
  onTextCommit?: (text: string) => void;
  hideTagsWhenNotEditing?: boolean;
}

interface ActiveTagToken {
  query: string;
  start: number;
  end: number;
}

interface TagSuggestionsState {
  suggestions: TagSuggestion[];
  token: ActiveTagToken;
  style: CSSProperties;
}

interface TextPosition {
  node: Node;
  offset: number;
}

function getCaretOffset(root: HTMLElement): number | null {
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0) return null;

  const range = selection.getRangeAt(0);
  if (!range.collapsed || !root.contains(range.startContainer)) return null;

  const beforeCaret = range.cloneRange();
  beforeCaret.selectNodeContents(root);
  beforeCaret.setEnd(range.endContainer, range.endOffset);
  return beforeCaret.toString().length;
}

function resolveTextPosition(root: HTMLElement, targetOffset: number): TextPosition {
  let remaining = Math.max(0, targetOffset);
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let node = walker.nextNode();
  let lastTextNode: Text | null = null;

  while (node) {
    const textNode = node as Text;
    const length = textNode.data.length;
    if (remaining <= length) {
      return { node: textNode, offset: remaining };
    }

    remaining -= length;
    lastTextNode = textNode;
    node = walker.nextNode();
  }

  if (lastTextNode) {
    return { node: lastTextNode, offset: lastTextNode.data.length };
  }

  return { node: root, offset: 0 };
}

function replaceEditorTextRange(
  root: HTMLElement,
  start: number,
  end: number,
  replacement: string,
): boolean {
  const startPosition = resolveTextPosition(root, start);
  const endPosition = resolveTextPosition(root, end);

  try {
    const range = document.createRange();
    range.setStart(startPosition.node, startPosition.offset);
    range.setEnd(endPosition.node, endPosition.offset);
    range.deleteContents();

    const textNode = document.createTextNode(replacement);
    range.insertNode(textNode);

    const caret = document.createRange();
    caret.setStartAfter(textNode);
    caret.collapse(true);

    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(caret);
    return true;
  } catch {
    return false;
  }
}

function buildDropdownStyle(
  editor: HTMLElement,
  suggestionCount: number,
): CSSProperties {
  const rect = editor.getBoundingClientRect();
  const width = Math.min(320, Math.max(220, rect.width));
  const left = Math.min(
    Math.max(8, rect.left),
    Math.max(8, window.innerWidth - width - 8),
  );
  const estimatedHeight = Math.min(240, suggestionCount * 36 + 8);
  const shouldOpenAbove =
    rect.bottom + estimatedHeight + 8 > window.innerHeight &&
    rect.top > estimatedHeight + 8;
  const top = shouldOpenAbove
    ? Math.max(8, rect.top - estimatedHeight - 6)
    : rect.bottom + 6;

  return {
    position: "fixed",
    top,
    left,
    width,
    zIndex: 120,
  };
}

interface CaretPoint {
  x: number;
  y: number;
}

type DocumentWithCaretPoint = Document & {
  caretRangeFromPoint?: (x: number, y: number) => Range | null;
  caretPositionFromPoint?: (
    x: number,
    y: number,
  ) => { offsetNode: Node; offset: number } | null;
};

function moveCaretToEnd(editor: HTMLElement): void {
  const range = document.createRange();
  range.selectNodeContents(editor);
  range.collapse(false);

  const selection = window.getSelection();
  selection?.removeAllRanges();
  selection?.addRange(range);
}

function setCaretFromPoint(
  editor: HTMLElement,
  point: CaretPoint,
): boolean {
  const doc = document as DocumentWithCaretPoint;
  let range: Range | null = null;

  if (doc.caretRangeFromPoint) {
    range = doc.caretRangeFromPoint(point.x, point.y);
  } else if (doc.caretPositionFromPoint) {
    const position = doc.caretPositionFromPoint(point.x, point.y);
    if (position) {
      range = document.createRange();
      range.setStart(position.offsetNode, position.offset);
      range.collapse(true);
    }
  }

  if (!range || !editor.contains(range.startContainer)) return false;

  const selection = window.getSelection();
  selection?.removeAllRanges();
  selection?.addRange(range);
  return true;
}

export function EditableCell({
  text,
  onTextChange,
  onEnter,
  onBackspaceEmpty,
  shouldFocus,
  onFocused,
  placeholder,
  className,
  completed,
  readOnly = false,
  extraKeyDown,
  getTagSuggestions,
  onTagAccepted,
  onTextCommit,
  hideTagsWhenNotEditing = false,
}: EditableCellProps) {
  const editorRef = useRef<HTMLDivElement>(null);
  const touchStateRef = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const tagViewTapRef = useRef<{
    pointerId: number;
    x: number;
    y: number;
    moved: boolean;
  } | null>(null);
  const pendingCaretPointRef = useRef<CaretPoint | null>(null);
  const [isEditing, setIsEditing] = useState(
    () => !hideTagsWhenNotEditing || Boolean(shouldFocus),
  );
  const [tagSuggestions, setTagSuggestions] =
    useState<TagSuggestionsState | null>(null);
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const isTagSuggestionsOpen = tagSuggestions !== null;
  const textTags = useMemo(() => extractTags(text), [text]);
  const textTagKeys = useMemo(
    () => new Set(textTags.map((tag) => normalizeTag(tag))),
    [textTags],
  );
  const hasTags = textTags.length > 0;
  const displayText = useMemo(() => removeTags(text), [text]);
  const displaySegments = useMemo(() => tokenizeTags(text), [text]);
  const showCleanTextView = hideTagsWhenNotEditing && hasTags && !isEditing;
  const [showTagChips, setShowTagChips] = useState(false);
  const viewRef = useRef<HTMLDivElement>(null);
  const completedClassName = completed ? "line-through opacity-60" : "";

  const closeTagSuggestions = useCallback(() => {
    setTagSuggestions(null);
    setHighlightedIndex(0);
  }, []);

  useEffect(() => {
    const el = editorRef.current;
    if (el && document.activeElement !== el && el.textContent !== text) {
      el.textContent = text;
    }
  }, [text, isEditing, showCleanTextView]);

  useEffect(() => {
    if (readOnly || !shouldFocus) return;

    if (hideTagsWhenNotEditing && !isEditing) {
      setIsEditing(true);
      return;
    }

    const editor = editorRef.current;
    if (!editor) return;

    editor.focus();
    moveCaretToEnd(editor);
    onFocused?.();
  }, [shouldFocus, onFocused, readOnly, isEditing, hideTagsWhenNotEditing]);

  useEffect(() => {
    if (!showTagChips) return;

    const handleOutsidePointerDown = (event: PointerEvent) => {
      if (viewRef.current?.contains(event.target as Node)) return;
      setShowTagChips(false);
    };

    document.addEventListener("pointerdown", handleOutsidePointerDown, true);
    return () =>
      document.removeEventListener("pointerdown", handleOutsidePointerDown, true);
  }, [showTagChips]);

  useEffect(() => {
    if (!isTagSuggestionsOpen) return;

    const handleViewportChange = () => {
      const editor = editorRef.current;
      if (!editor) {
        closeTagSuggestions();
        return;
      }

      setTagSuggestions((previous) =>
        previous
          ? {
              ...previous,
              style: buildDropdownStyle(editor, previous.suggestions.length),
            }
          : previous,
      );
    };
    window.addEventListener("scroll", handleViewportChange, true);
    window.addEventListener("resize", handleViewportChange);
    return () => {
      window.removeEventListener("scroll", handleViewportChange, true);
      window.removeEventListener("resize", handleViewportChange);
    };
  }, [isTagSuggestionsOpen, closeTagSuggestions]);

  useEffect(() => {
    if (!getTagSuggestions) return;

    setTagSuggestions((previous) => {
      if (!previous) return previous;

      const suggestions = getTagSuggestions(previous.token.query);
      if (suggestions.length === 0) return null;

      const editor = editorRef.current;
      return {
        suggestions,
        token: previous.token,
        style: editor
          ? buildDropdownStyle(editor, suggestions.length)
          : previous.style,
      };
    });
  }, [getTagSuggestions]);

  const updateTagSuggestions = useCallback(() => {
    if (!getTagSuggestions || readOnly) {
      closeTagSuggestions();
      return;
    }

    const editor = editorRef.current;
    if (!editor) {
      closeTagSuggestions();
      return;
    }

    const caretOffset = getCaretOffset(editor);
    if (caretOffset === null) {
      closeTagSuggestions();
      return;
    }

    const activeTag = getActiveTagQuery(editor.textContent || "", caretOffset);
    if (!activeTag) {
      closeTagSuggestions();
      return;
    }

    const suggestions = getTagSuggestions(activeTag.query);
    if (suggestions.length === 0) {
      closeTagSuggestions();
      return;
    }

    setTagSuggestions({
      suggestions,
      token: activeTag,
      style: buildDropdownStyle(editor, suggestions.length),
    });
    setHighlightedIndex((previous) =>
      Math.min(previous, suggestions.length - 1),
    );
  }, [getTagSuggestions, readOnly, closeTagSuggestions]);

  useEffect(() => {
    if (!isEditing || readOnly) return;

    const point = pendingCaretPointRef.current;
    if (!point) return;

    pendingCaretPointRef.current = null;
    const editor = editorRef.current;
    if (!editor) return;

    editor.focus();
    if (!setCaretFromPoint(editor, point)) {
      moveCaretToEnd(editor);
    }
    scrollInputIntoView(editor);
    requestAnimationFrame(updateTagSuggestions);
  }, [isEditing, readOnly, updateTagSuggestions]);

  const emitTextChange = useCallback(() => {
    onTextChange(editorRef.current?.textContent || "");
    requestAnimationFrame(updateTagSuggestions);
  }, [onTextChange, updateTagSuggestions]);

  const removeTagSuggestion = useCallback(
    (suggestion: TagSuggestion) => {
      const editor = editorRef.current;
      if (!editor) return;

      const currentText = editor.textContent || "";
      const nextText = removeTag(currentText, suggestion.tag);
      if (nextText === currentText) return;

      editor.textContent = nextText;
      onTextChange(nextText);
      editor.focus();
      requestAnimationFrame(() => {
        moveCaretToEnd(editor);
        updateTagSuggestions();
      });
    },
    [onTextChange, updateTagSuggestions],
  );

  const acceptTagSuggestion = useCallback(
    (suggestion: TagSuggestion) => {
      const editor = editorRef.current;
      const token = tagSuggestions?.token;
      if (!editor || !token) return;

      const replaced = replaceEditorTextRange(
        editor,
        token.start,
        token.end,
        `#${suggestion.label} `,
      );
      if (!replaced) return;

      onTextChange(editor.textContent || "");
      onTagAccepted?.(suggestion.label);
      closeTagSuggestions();
      requestAnimationFrame(() => {
        editor.focus();
        updateTagSuggestions();
      });
    },
    [
      tagSuggestions,
      onTextChange,
      onTagAccepted,
      closeTagSuggestions,
      updateTagSuggestions,
    ],
  );

  const handleEditorFocus = useCallback(() => {
    if (readOnly) {
      editorRef.current?.blur();
      return;
    }
    setIsEditing(true);
    scrollInputIntoView(editorRef.current);
    requestAnimationFrame(updateTagSuggestions);
  }, [readOnly, updateTagSuggestions]);

  const handleEditorBlur = useCallback(() => {
    onTextCommit?.(editorRef.current?.textContent || "");
    closeTagSuggestions();
    if (hideTagsWhenNotEditing) {
      setIsEditing(false);
      setShowTagChips(false);
    }
  }, [onTextCommit, closeTagSuggestions, hideTagsWhenNotEditing]);

  const startEditingFromTagView = useCallback(
    (point: CaretPoint | null) => {
      if (readOnly) return;

      pendingCaretPointRef.current = point;
      flushSync(() => setIsEditing(true));

      const editor = editorRef.current;
      if (!editor) return;

      if (editor.textContent !== text) {
        editor.textContent = text;
      }
      editor.focus();
      if (!point) moveCaretToEnd(editor);
      scrollInputIntoView(editor);
    },
    [readOnly, text],
  );

  const revealTagChips = useCallback(() => {
    setShowTagChips(true);
  }, []);

  const handleTagViewPointerDown = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      if (readOnly) return;
      if (event.pointerType === "mouse") {
        if (event.button !== 0) return;
        event.preventDefault();
        if (!showTagChips) {
          revealTagChips();
          return;
        }
        startEditingFromTagView({ x: event.clientX, y: event.clientY });
        return;
      }

      tagViewTapRef.current = {
        pointerId: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        moved: false,
      };
    },
    [readOnly, showTagChips, revealTagChips, startEditingFromTagView],
  );

  const handleTagViewPointerMove = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      const tap = tagViewTapRef.current;
      if (!tap || tap.pointerId !== event.pointerId) return;
      if (!isTapWithinTolerance(tap.x, tap.y, event.clientX, event.clientY)) {
        tap.moved = true;
      }
    },
    [],
  );

  const handleTagViewPointerUp = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      const tap = tagViewTapRef.current;
      if (!tap || tap.pointerId !== event.pointerId) return;
      tagViewTapRef.current = null;
      if (tap.moved || readOnly) return;

      event.preventDefault();
      if (!showTagChips) {
        revealTagChips();
        return;
      }
      startEditingFromTagView({ x: tap.x, y: tap.y });
    },
    [readOnly, showTagChips, revealTagChips, startEditingFromTagView],
  );

  const handleTagViewPointerCancel = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      const tap = tagViewTapRef.current;
      if (!tap || tap.pointerId !== event.pointerId) return;
      tagViewTapRef.current = null;
    },
    [],
  );

  const handleEditorTouchStart = useCallback((e: React.TouchEvent<HTMLDivElement>) => {
    const touch = e.touches[0];
    if (!touch) return;
    touchStateRef.current = {
      x: touch.clientX,
      y: touch.clientY,
      moved: false,
    };
  }, []);

  const handleEditorTouchMove = useCallback((e: React.TouchEvent<HTMLDivElement>) => {
    const state = touchStateRef.current;
    const touch = e.touches[0];
    if (!state || !touch) return;
    if (Math.abs(touch.clientX - state.x) > 8 || Math.abs(touch.clientY - state.y) > 8) {
      state.moved = true;
    }
  }, []);

  const handleEditorTouchEnd = useCallback(() => {
    const touchState = touchStateRef.current;
    touchStateRef.current = null;
    if (!touchState || touchState.moved || readOnly) return;

    const el = editorRef.current;
    if (!el) return;
    setTimeout(() => {
      if (document.activeElement !== el) {
        el.focus();
      }
    }, 50);
  }, [readOnly]);

  const handleEditorTouchCancel = useCallback(() => {
    touchStateRef.current = null;
  }, []);

  const handlePaste = useCallback(
    (e: React.ClipboardEvent<HTMLDivElement>) => {
      e.preventDefault();
      const plain = e.clipboardData.getData("text/plain");
      const normalized = plain
        .replace(/\r?\n|\r/g, " ")
        .replace(/ {2,}/g, " ")
        .trim();
      if (!normalized) return;

      const selection = window.getSelection();
      if (!selection || !selection.rangeCount) return;

      const range = selection.getRangeAt(0);
      range.deleteContents();
      const node = document.createTextNode(normalized);
      range.insertNode(node);
      range.setStartAfter(node);
      range.collapse(true);
      selection.removeAllRanges();
      selection.addRange(range);

      emitTextChange();
    },
    [emitTextChange],
  );

  const handleCut = useCallback(() => {
    requestAnimationFrame(() => {
      emitTextChange();
    });
  }, [emitTextChange]);

  const handleKeyDown = useCallback(
    (e: KeyboardEvent<HTMLDivElement>) => {
      if (tagSuggestions) {
        const { suggestions } = tagSuggestions;

        if (e.key === "ArrowDown") {
          e.preventDefault();
          setHighlightedIndex((previous) => (previous + 1) % suggestions.length);
          return;
        }

        if (e.key === "ArrowUp") {
          e.preventDefault();
          setHighlightedIndex(
            (previous) => (previous - 1 + suggestions.length) % suggestions.length,
          );
          return;
        }

        if (e.key === "Enter" || e.key === "Tab") {
          e.preventDefault();
          const selected = suggestions[highlightedIndex] ?? suggestions[0];
          if (selected) acceptTagSuggestion(selected);
          return;
        }

        if (e.key === "Escape") {
          e.preventDefault();
          closeTagSuggestions();
          return;
        }
      }

      if (extraKeyDown?.(e)) return;

      if (e.key === "Enter" && !e.shiftKey && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        onEnter();
        return;
      }

      if (e.key === "Backspace" && (editorRef.current?.textContent || "") === "") {
        e.preventDefault();
        onBackspaceEmpty?.();
      }
    },
    [
      tagSuggestions,
      highlightedIndex,
      acceptTagSuggestion,
      closeTagSuggestions,
      extraKeyDown,
      onEnter,
      onBackspaceEmpty,
    ],
  );

  return (
    <>
      <div className="tag-editor-wrapper">
        {showCleanTextView ? (
          <div
            ref={viewRef}
            className={`tagged-text-view ${className || ""} ${completedClassName}`.trim()}
            onPointerDown={handleTagViewPointerDown}
            onPointerMove={handleTagViewPointerMove}
            onPointerUp={handleTagViewPointerUp}
            onPointerCancel={handleTagViewPointerCancel}
            onKeyDown={(event) => {
              if (readOnly) return;
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                if (!showTagChips) {
                  revealTagChips();
                  return;
                }
                startEditingFromTagView(null);
              }
            }}
            role={readOnly ? undefined : "textbox"}
            aria-multiline={readOnly ? undefined : false}
            tabIndex={readOnly ? undefined : 0}
          >
            {showTagChips
              ? displaySegments.map((segment, index) =>
                  segment.type === "tag" ? (
                    <span
                      key={`tag-${segment.tag}-${index}`}
                      className="tag-filter-chip tagged-text-chip"
                    >
                      <span className="tag-filter-hash" aria-hidden>
                        #
                      </span>
                      {segment.label}
                    </span>
                  ) : (
                    <span key={`text-${index}`}>{segment.text}</span>
                  ),
                )
              : displayText}
          </div>
        ) : (
          <div
            ref={editorRef}
            contentEditable={!readOnly}
            onInput={emitTextChange}
            onKeyDown={handleKeyDown}
            onPaste={handlePaste}
            onCut={handleCut}
            onFocus={handleEditorFocus}
            onBlur={handleEditorBlur}
            onClick={updateTagSuggestions}
            onTouchStart={handleEditorTouchStart}
            onTouchMove={handleEditorTouchMove}
            onTouchEnd={handleEditorTouchEnd}
            onTouchCancel={handleEditorTouchCancel}
            onMouseDown={(e) => {
              const isFinePointer = window.matchMedia?.("(pointer: fine)")?.matches;
              if (isFinePointer && e.target instanceof HTMLElement && e.target !== editorRef.current) {
                e.preventDefault();
              }
            }}
            data-placeholder={placeholder}
            className={`${className || ""} ${completedClassName}`.trim()}
            suppressContentEditableWarning
          />
        )}
      </div>

      {tagSuggestions &&
        createPortal(
          <div
            className="tag-suggestions"
            role="listbox"
            aria-label="Sugestões de tags"
            style={tagSuggestions.style}
            onMouseDown={(e) => e.preventDefault()}
          >
            {tagSuggestions.suggestions.map((suggestion, index) => {
              const canRemove = textTagKeys.has(suggestion.tag);

              return (
                <div
                  key={suggestion.tag}
                  role="option"
                  aria-selected={index === highlightedIndex}
                  className={`tag-suggestion ${index === highlightedIndex ? "is-highlighted" : ""}`}
                  onPointerDown={(e) => e.preventDefault()}
                  onMouseDown={(e) => e.preventDefault()}
                  onMouseEnter={() => setHighlightedIndex(index)}
                >
                  <button
                    type="button"
                    className="tag-suggestion-select"
                    onClick={() => acceptTagSuggestion(suggestion)}
                  >
                    <span className="tag-suggestion-label">
                      <span className="tag-suggestion-hash">#</span>
                      {suggestion.label}
                    </span>
                    {typeof suggestion.count === "number" && suggestion.count > 1 && (
                      <span className="tag-suggestion-count">{suggestion.count}</span>
                    )}
                  </button>

                  {canRemove && (
                    <button
                      type="button"
                      className="tag-suggestion-remove"
                      title={`Remover #${suggestion.label} desta nota/tarefa`}
                      aria-label={`Remover #${suggestion.label} desta nota/tarefa`}
                      onClick={() => removeTagSuggestion(suggestion)}
                    >
                      ×
                    </button>
                  )}
                </div>
              );
            })}
          </div>,
          document.body,
        )}
    </>
  );
}
