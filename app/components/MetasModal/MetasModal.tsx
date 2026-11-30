import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import type { Meta, MetaPeriod } from "@shared/types";
import { DEFAULT_META_TEXTURE } from "@shared/constants";
import { ConfirmDialog, SwipeToDeleteRow, UIDialog, UIDialogBody, UIDialogHeader } from "@shared/ui";
import { useConfirmDialog } from "@shared/hooks/useConfirmDialog";
import { useDragReorder } from "@features/interaction";
import { MetasRow } from "./MetasRow";

interface MetasModalProps {
  metas: Meta[];
  onAddMeta: (text: string, period: MetaPeriod, config: Partial<Meta>) => void;
  onRemoveMeta: (id: string) => void;
  onUpdateMeta: (id: string, updates: Partial<Meta>) => void;
  onToggleActive: (id: string) => void;
  onReorderMeta?: (fromId: string, toId: string) => void;
  onClose: () => void;
  variant?: "modal" | "screen";
}

const createDraftMeta = (): Meta => ({
  id: "draft",
  text: "",
  period: "month",
  texture: DEFAULT_META_TEXTURE,
  active: true,
});

export function MetasModal({
  metas,
  onAddMeta,
  onRemoveMeta,
  onUpdateMeta,
  onToggleActive,
  onReorderMeta,
  onClose,
  variant = "modal",
}: MetasModalProps) {
  const isScreen = variant === "screen";
  const [expandedIds, setExpandedIds] = useState<string[]>([]);
  const [draft, setDraft] = useState<Meta | null>(null);
  const deleteDialog = useConfirmDialog<string>();

  const seenIdsRef = useRef<Set<string>>(new Set());
  const initializedRef = useRef(false);

  useEffect(() => {
    if (!initializedRef.current) {
      metas.forEach((meta) => seenIdsRef.current.add(meta.id));
      initializedRef.current = true;
      return;
    }
    const newIds = metas
      .map((meta) => meta.id)
      .filter((id) => !seenIdsRef.current.has(id));
    if (newIds.length === 0) return;
    newIds.forEach((id) => seenIdsRef.current.add(id));
    setExpandedIds((prev) => [...prev, ...newIds]);
  }, [metas]);

  const { draggingId, overId, startPress } = useDragReorder({
    onReorder: (fromId, toId) => onReorderMeta?.(fromId, toId),
  });

  const toggleExpanded = (id: string) =>
    setExpandedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );

  const startDraft = () => setDraft((prev) => prev ?? createDraftMeta());

  const commitDraft = () => {
    const current = draft;
    if (!current) return;
    const text = current.text.trim();
    if (text) {
      onAddMeta(text, current.period, {
        texture: current.texture,
        startDate: current.startDate,
        endDate: current.endDate,
        months: current.months,
      });
    }
    setDraft(null);
  };

  const content = (
    <>
      <div className="metas-toolbar">
        <button type="button" className="btn btn-primary metas-add-btn" onClick={startDraft}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <line x1="12" y1="5" x2="12" y2="19" />
            <line x1="5" y1="12" x2="19" y2="12" />
          </svg>
          Criar meta
        </button>
      </div>

      <div className="metas-list">
        {metas.map((meta) => {
          const expanded = expandedIds.includes(meta.id);
          const row = (
            <MetasRow
              meta={meta}
              expanded={expanded}
              onToggleExpanded={() => toggleExpanded(meta.id)}
              onUpdate={(updates) => onUpdateMeta(meta.id, updates)}
              onToggleActive={() => onToggleActive(meta.id)}
              onRequestDelete={() => deleteDialog.request(meta.id)}
            />
          );

          const rowClassName = [
            "reorder-row",
            draggingId === meta.id ? "dragging" : "",
            overId === meta.id && draggingId !== meta.id ? "drop-target" : "",
          ]
            .filter(Boolean)
            .join(" ");

          const reorderProps = onReorderMeta
            ? {
                "data-reorder-id": meta.id,
                onPointerDown: (e: ReactPointerEvent<HTMLDivElement>) =>
                  startPress(e, meta.id),
              }
            : {};

          return (
            <div key={meta.id} className={rowClassName} {...reorderProps}>
              {isScreen ? (
                <SwipeToDeleteRow onDelete={() => deleteDialog.request(meta.id)}>
                  {row}
                </SwipeToDeleteRow>
              ) : (
                row
              )}
            </div>
          );
        })}

        {draft && (
          <div className="reorder-row metas-draft-row">
            <MetasRow
              meta={draft}
              expanded
              isDraft
              onToggleExpanded={() => {}}
              onUpdate={(updates) => setDraft((prev) => (prev ? { ...prev, ...updates } : prev))}
              onToggleActive={() => {}}
              onRequestDelete={() => setDraft(null)}
              onCommitDraft={commitDraft}
            />
          </div>
        )}
      </div>

      {metas.length === 0 && !draft && (
        <div className="metas-empty">
          <p className="metas-empty-title">Nenhuma meta ainda</p>
          <p className="metas-empty-text">
            Metas acompanham objetivos por um período — semana, mês, ano ou o
            intervalo que você escolher. As metas ativas aparecem no carrossel da agenda.
          </p>
        </div>
      )}
    </>
  );

  return (
    <>
      {isScreen ? (
        <section className="mobile-settings-screen" role="dialog" aria-modal="true" aria-label="Metas">
          <header className="mobile-settings-screen-header">
            <h2 className="mobile-settings-screen-title">Metas</h2>
            <button
              type="button"
              className="mobile-settings-screen-close"
              onClick={onClose}
              aria-label="Fechar"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </header>
          <div className="mobile-settings-screen-body">
            <div className="mobile-settings-screen-panel metas-modal-body">{content}</div>
          </div>
        </section>
      ) : (
        <UIDialog isOpen onClose={onClose} contentClassName="w-full max-w-xl metas-modal-content">
          <UIDialogHeader title="Metas" onClose={onClose} />
          <UIDialogBody className="metas-modal-body">{content}</UIDialogBody>
        </UIDialog>
      )}

      <ConfirmDialog
        isOpen={deleteDialog.isOpen}
        overlayClassName={isScreen ? "modal-elevated" : undefined}
        title="Excluir meta"
        message="Tem certeza que deseja excluir esta meta? Ela sai do carrossel da agenda."
        onConfirm={() => deleteDialog.confirm((id) => onRemoveMeta(id))}
        onCancel={deleteDialog.close}
      />
    </>
  );
}
