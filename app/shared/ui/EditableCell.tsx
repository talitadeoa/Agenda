import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  type KeyboardEvent,
} from "react";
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

function moveCaretToEnd(editor: HTMLElement): void {
  const range = document.createRange();
  range.selectNodeContents(editor);
  range.collapse(false);

  const selection = window.getSelection();
  selection?.removeAllRanges();
  selection?.addRange(range);
}

function insertTextAtCaret(editor: HTMLElement, text: string): boolean {
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0) {
    editor.textContent = `${editor.textContent || ""}${text}`;
    moveCaretToEnd(editor);
    return true;
  }

  const range = selection.getRangeAt(0);
  if (!editor.contains(range.startContainer)) return false;
  range.deleteContents();
  const node = document.createTextNode(text);
  range.insertNode(node);
  range.setStartAfter(node);
  range.collapse(true);
  selection.removeAllRanges();
  selection.addRange(range);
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
}: EditableCellProps) {
  const editorRef = useRef<HTMLDivElement>(null);
  const textRef = useRef(text);
  textRef.current = text;
  const touchStateRef = useRef<{ x: number; y: number; moved: boolean } | null>(
    null,
  );
  const completedClassName = completed ? "line-through opacity-60" : "";

  useEffect(() => {
    const el = editorRef.current;
    if (el && document.activeElement !== el && el.textContent !== text) {
      el.textContent = text;
    }
  }, [text]);

  // Layout effect: no mobile o foco precisa acontecer dentro do gesto que
  // criou a tarefa para o teclado virtual abrir.
  useLayoutEffect(() => {
    if (readOnly || !shouldFocus) return;
    const editor = editorRef.current;
    if (!editor) return;

    // O efeito de sincronização de texto ignora o editor focado; ao focar uma
    // nota recém-criada com texto (ex.: pendência movida para o dia) é aqui
    // que o conteúdo precisa entrar antes do foco, senão a linha fica vazia.
    if (editor.textContent !== textRef.current) {
      editor.textContent = textRef.current;
    }
    editor.focus();
    moveCaretToEnd(editor);
    onFocused?.();
  }, [shouldFocus, onFocused, readOnly]);

  const emitTextChange = useCallback(() => {
    onTextChange(editorRef.current?.textContent || "");
  }, [onTextChange]);

  const handleEditorFocus = useCallback(() => {
    if (readOnly) {
      editorRef.current?.blur();
      return;
    }
    scrollInputIntoView(editorRef.current);
  }, [readOnly]);

  const handleEditorTouchStart = useCallback(
    (e: React.TouchEvent<HTMLDivElement>) => {
      const touch = e.touches[0];
      if (!touch) return;
      touchStateRef.current = {
        x: touch.clientX,
        y: touch.clientY,
        moved: false,
      };
    },
    [],
  );

  const handleEditorTouchMove = useCallback(
    (e: React.TouchEvent<HTMLDivElement>) => {
      const state = touchStateRef.current;
      const touch = e.touches[0];
      if (!state || !touch) return;
      if (
        Math.abs(touch.clientX - state.x) > 8 ||
        Math.abs(touch.clientY - state.y) > 8
      ) {
        state.moved = true;
      }
    },
    [],
  );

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
        .replace(/\r\n?/g, "\n")
        .split("\n")
        .map((line) => line.replace(/[ \t]+/g, " ").trim())
        .join("\n")
        .trim();
      if (!normalized) return;

      const editor = editorRef.current;
      if (editor && insertTextAtCaret(editor, normalized)) {
        emitTextChange();
      }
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
      if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
        e.preventDefault();
        const editor = editorRef.current;
        if (!editor) return;
        if (insertTextAtCaret(editor, "\n")) {
          onTextChange(editor.textContent || "");
        }
        return;
      }

      if (extraKeyDown?.(e)) return;

      if (e.key === "Enter" && !e.shiftKey && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        const editor = editorRef.current;
        const textContent = editor?.textContent || "";
        const caret = editor
          ? (getCaretOffset(editor) ?? textContent.length)
          : textContent.length;
        const lineStart = textContent.lastIndexOf("\n", caret - 1) + 1;
        const nextNewline = textContent.indexOf("\n", caret);
        const lineEnd = nextNewline === -1 ? textContent.length : nextNewline;
        const currentLine = textContent.slice(lineStart, lineEnd);
        if (/^\s*-\s/.test(currentLine) && editor) {
          if (insertTextAtCaret(editor, "\n- ")) {
            onTextChange(editor.textContent || "");
          }
          return;
        }
        onEnter();
        return;
      }

      if (
        e.key === "Backspace" &&
        (editorRef.current?.textContent || "") === ""
      ) {
        e.preventDefault();
        onBackspaceEmpty?.();
      }
    },
    [extraKeyDown, onEnter, onBackspaceEmpty, onTextChange],
  );

  return (
    <div className="editable-cell-wrapper">
      <div
        ref={editorRef}
        contentEditable={!readOnly}
        onInput={emitTextChange}
        onKeyDown={handleKeyDown}
        onPaste={handlePaste}
        onCut={handleCut}
        onFocus={handleEditorFocus}
        onTouchStart={handleEditorTouchStart}
        onTouchMove={handleEditorTouchMove}
        onTouchEnd={handleEditorTouchEnd}
        onTouchCancel={handleEditorTouchCancel}
        data-placeholder={placeholder}
        className={`editable-cell ${className || ""} ${completedClassName}`.trim()}
        suppressContentEditableWarning
      />
    </div>
  );
}
