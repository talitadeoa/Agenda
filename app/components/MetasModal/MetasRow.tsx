import { useEffect, useRef, type FocusEvent } from "react";
import type { Meta } from "@shared/types";
import { EditableCell } from "@shared/ui";
import { metaTextureClass } from "@shared/constants";
import { useTheme } from "@features/settings";
import { describeMetaStatus } from "@features/metas/domain/metaPeriod";
import { formatDateForURL } from "@shared/utils/dateUtils";
import { MetaEditor } from "./MetaEditor";

interface MetasRowProps {
  meta: Meta;
  expanded: boolean;
  onToggleExpanded: () => void;
  onUpdate: (updates: Partial<Meta>) => void;
  onToggleActive: () => void;
  onRequestDelete: () => void;
  isDraft?: boolean;
  onCommitDraft?: () => void;
}

export function MetasRow({
  meta,
  expanded,
  onToggleExpanded,
  onUpdate,
  onToggleActive,
  onRequestDelete,
  isDraft = false,
  onCommitDraft,
}: MetasRowProps) {
  const titleTimerRef = useRef<number | null>(null);
  const pendingTitleRef = useRef(meta.text);
  const onUpdateRef = useRef(onUpdate);
  const { checkboxStyle } = useTheme();
  const today = formatDateForURL(new Date());

  useEffect(() => {
    onUpdateRef.current = onUpdate;
  }, [onUpdate]);

  useEffect(() => {
    pendingTitleRef.current = meta.text;
  }, [meta.text]);

  useEffect(
    () => () => {
      if (titleTimerRef.current) {
        window.clearTimeout(titleTimerRef.current);
        titleTimerRef.current = null;
        onUpdateRef.current({ text: pendingTitleRef.current });
      }
    },
    [],
  );

  const flushTitle = () => {
    if (titleTimerRef.current) {
      window.clearTimeout(titleTimerRef.current);
      titleTimerRef.current = null;
    }
    onUpdate({ text: pendingTitleRef.current });
  };

  const handleTitleChange = (text: string) => {
    pendingTitleRef.current = text;
    if (isDraft) {
      onUpdate({ text });
      return;
    }
    if (titleTimerRef.current) window.clearTimeout(titleTimerRef.current);
    titleTimerRef.current = window.setTimeout(() => {
      titleTimerRef.current = null;
      onUpdate({ text: pendingTitleRef.current });
    }, 400);
  };

  const handleTitleEnter = () => {
    if (isDraft) {
      onUpdate({ text: pendingTitleRef.current });
      onCommitDraft?.();
      return;
    }
    flushTitle();
  };

  const handleRowBlur = (event: FocusEvent<HTMLDivElement>) => {
    if (!isDraft || !onCommitDraft) return;
    const next = event.relatedTarget as Node | null;
    if (next && event.currentTarget.contains(next)) return;
    onCommitDraft();
  };

  return (
    <div
      className={`metas-row ${expanded ? "expanded" : ""} ${
        isDraft ? "metas-row--draft" : ""
      } ${metaTextureClass(meta.texture)}`.trim()}
      onBlur={handleRowBlur}
    >
      <div className="metas-row-main">
        <button
          type="button"
          className={`metas-disclosure ${expanded ? "open" : ""}`}
          aria-expanded={expanded}
          aria-label={expanded ? "Recolher meta" : "Expandir meta"}
          onMouseDown={(e) => e.preventDefault()}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onToggleExpanded();
          }}
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <polyline points="9 6 15 12 9 18" />
          </svg>
        </button>

        <input
          type="checkbox"
          className={`metas-active-checkbox checkbox-input checkbox-${checkboxStyle}`}
          checked={meta.active}
          onChange={onToggleActive}
          onMouseDown={(e) => e.stopPropagation()}
          title={meta.active ? "Meta ativa" : "Meta inativa"}
          aria-label={
            meta.active ? "Desativar meta" : "Ativar meta"
          }
        />

        <div className="metas-row-body">
          <div className="metas-row-top">
            <span className="metas-period-chip">{describeMetaStatus(meta, today)}</span>
            <EditableCell
              text={meta.text}
              onTextChange={handleTitleChange}
              onEnter={handleTitleEnter}
              onBackspaceEmpty={() => {
                flushTitle();
                onRequestDelete();
              }}
              shouldFocus={isDraft}
              placeholder="Nova meta"
              className="metas-title flex-1 outline-none min-h-[1.5em]"
            />
          </div>

          {expanded && (
            <div className="metas-row-expanded">
              <div className="metas-row-editor-bar">
                <span className="metas-row-editor-title">
                  {isDraft ? "Nova meta" : "Editando meta"}
                </span>
                <button
                  type="button"
                  className="metas-row-editor-done"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    if (isDraft) {
                      flushTitle();
                      onCommitDraft?.();
                      return;
                    }
                    onToggleExpanded();
                  }}
                >
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                  Concluir
                </button>
              </div>
              <MetaEditor meta={meta} onChange={onUpdate} />
            </div>
          )}
        </div>

        <div className="note-actions metas-row-actions">
          <button
            type="button"
            className="note-action-btn metas-row-delete"
            title="Excluir meta"
            aria-label="Excluir meta"
            onMouseDown={(e) => e.preventDefault()}
            onClick={onRequestDelete}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="3 6 5 6 21 6" />
              <path d="M8 6V4h8v2" />
              <path d="M19 6l-1 14H6L5 6" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}
