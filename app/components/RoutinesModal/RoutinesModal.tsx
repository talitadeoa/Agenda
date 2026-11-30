import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import type { Routine } from "@shared/types";
import { ConfirmDialog, SwipeToDeleteRow, UIDialog, UIDialogBody, UIDialogHeader } from "@shared/ui";
import { useConfirmDialog } from "@shared/hooks/useConfirmDialog";
import { useDragReorder } from "@features/interaction";
import { RoutineRow } from "../RoutineRow";

interface RoutinesModalProps {
  routines: Routine[];
  onAddRoutine: (text: string, type: Routine["type"], config: Partial<Routine>) => void;
  onRemoveRoutine: (id: string) => void;
  onUpdateRoutine: (id: string, updates: Partial<Routine>) => void;
  onReorderRoutine?: (fromId: string, toId: string) => void;
  onClose: () => void;
  variant?: "modal" | "screen";
}

const DEFAULT_DAYS = [1, 2, 3, 4, 5];

const createDraftRoutine = (): Routine => ({
  id: "draft",
  text: "",
  type: "weekly",
  days: DEFAULT_DAYS,
  weekInterval: 1,
  subtasks: [],
});

export function RoutinesModal({
  routines,
  onAddRoutine,
  onRemoveRoutine,
  onUpdateRoutine,
  onReorderRoutine,
  onClose,
  variant = "modal",
}: RoutinesModalProps) {
  const isScreen = variant === "screen";
  const [expandedIds, setExpandedIds] = useState<string[]>([]);
  const [draft, setDraft] = useState<Routine | null>(null);
  const deleteDialog = useConfirmDialog<string>();

  const seenIdsRef = useRef<Set<string>>(new Set());
  const initializedRef = useRef(false);

  useEffect(() => {
    if (!initializedRef.current) {
      routines.forEach((routine) => seenIdsRef.current.add(routine.id));
      initializedRef.current = true;
      return;
    }
    const newIds = routines.map((routine) => routine.id).filter((id) => !seenIdsRef.current.has(id));
    if (newIds.length === 0) return;
    newIds.forEach((id) => seenIdsRef.current.add(id));
    setExpandedIds((prev) => [...prev, ...newIds]);
  }, [routines]);

  const { draggingId, overId, startPress } = useDragReorder({
    onReorder: (fromId, toId) => onReorderRoutine?.(fromId, toId),
  });

  const toggleExpanded = (id: string) =>
    setExpandedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const startDraft = () => setDraft((prev) => prev ?? createDraftRoutine());

  const commitDraft = () => {
    const current = draft;
    if (!current) return;
    const text = current.text.trim();
    if (text) {
      onAddRoutine(text, current.type, {
        days: current.days,
        weekInterval: current.weekInterval,
        monthDays: current.monthDays,
        lastDayOfMonth: current.lastDayOfMonth,
        moonPhase: current.moonPhase,
        startTime: current.startTime,
        endTime: current.endTime,
        weekdayTimes: current.weekdayTimes,
        subtasks: current.subtasks,
      });
    }
    setDraft(null);
  };

  const content = (
    <>
      <div className="routines-toolbar">
        <button type="button" className="btn btn-primary routines-add-btn" onClick={startDraft}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <line x1="12" y1="5" x2="12" y2="19" />
            <line x1="5" y1="12" x2="19" y2="12" />
          </svg>
          Rotina
        </button>
      </div>

      <div className="routines-list">
        {routines.map((routine) => {
          const expanded = expandedIds.includes(routine.id);
          const row = (
            <RoutineRow
              routine={routine}
              expanded={expanded}
              onToggleExpanded={() => toggleExpanded(routine.id)}
              onUpdate={(updates) => onUpdateRoutine(routine.id, updates)}
              onRequestDelete={() => deleteDialog.request(routine.id)}
            />
          );

          const rowClassName = [
            "reorder-row",
            draggingId === routine.id ? "dragging" : "",
            overId === routine.id && draggingId !== routine.id ? "drop-target" : "",
          ]
            .filter(Boolean)
            .join(" ");

          const reorderProps = onReorderRoutine
            ? {
                "data-reorder-id": routine.id,
                onPointerDown: (e: ReactPointerEvent<HTMLDivElement>) => startPress(e, routine.id),
              }
            : {};

          return (
            <div key={routine.id} className={rowClassName} {...reorderProps}>
              {isScreen ? (
                <SwipeToDeleteRow onDelete={() => deleteDialog.request(routine.id)}>
                  {row}
                </SwipeToDeleteRow>
              ) : (
                row
              )}
            </div>
          );
        })}

        {draft && (
          <div className="reorder-row routine-draft-row">
            <RoutineRow
              routine={draft}
              expanded
              isDraft
              onToggleExpanded={() => {}}
              onUpdate={(updates) => setDraft((prev) => (prev ? { ...prev, ...updates } : prev))}
              onRequestDelete={() => setDraft(null)}
              onCommitDraft={commitDraft}
            />
          </div>
        )}
      </div>

      {routines.length === 0 && !draft && (
        <div className="routines-empty">
          <p className="routines-empty-title">Nenhuma rotina ainda</p>
          <p className="routines-empty-text">
            Rotinas são para tarefas que voltam toda semana, todo mês ou a cada lua. Elas aparecem
            de novo prontas para marcar.
          </p>
        </div>
      )}
    </>
  );

  return (
    <>
      {isScreen ? (
        <section className="mobile-settings-screen" role="dialog" aria-modal="true" aria-label="Rotinas">
          <header className="mobile-settings-screen-header">
            <h2 className="mobile-settings-screen-title">Rotinas</h2>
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
            <div className="mobile-settings-screen-panel routines-modal-body">{content}</div>
          </div>
        </section>
      ) : (
        <UIDialog isOpen onClose={onClose} contentClassName="w-full max-w-xl routines-modal-content">
          <UIDialogHeader title="Rotinas" onClose={onClose} />
          <UIDialogBody className="routines-modal-body">{content}</UIDialogBody>
        </UIDialog>
      )}

      <ConfirmDialog
        isOpen={deleteDialog.isOpen}
        overlayClassName={isScreen ? "modal-elevated" : undefined}
        title="Excluir rotina"
        message="Tem certeza que deseja excluir esta rotina? As tarefas já geradas por ela não serão removidas."
        onConfirm={() => deleteDialog.confirm((id) => onRemoveRoutine(id))}
        onCancel={deleteDialog.close}
      />
    </>
  );
}
