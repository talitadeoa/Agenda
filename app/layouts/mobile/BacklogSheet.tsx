import { useMemo, type ReactNode } from "react";
import { isSameCalendarDay } from "@shared/utils/dateUtils";

interface BacklogSheetProps {
  height: string;
  onClose: () => void;
  onHandlePointerDown: (e: React.PointerEvent) => void;
  onAddItem: () => void;
  children: ReactNode;
  targetDate?: Date;
}

export function BacklogSheet({
  height,
  onClose,
  onHandlePointerDown,
  onAddItem,
  children,
  targetDate,
}: BacklogSheetProps) {
  const targetDateLabel = useMemo(() => {
    if (!targetDate) return null;
    const today = new Date();
    const isToday = isSameCalendarDay(targetDate, today);
    if (isToday) return "hoje";
    return targetDate.toLocaleDateString("pt-BR", { day: "numeric", month: "short" });
  }, [targetDate]);

  return (
    <section
      className="mobile-backlog-sheet"
      style={{ height }}
      aria-label="Pendências"
    >
      <button
        className="mobile-backlog-handle"
        aria-label="Ajustar painel de pendências"
        onPointerDown={onHandlePointerDown}
      >
        <span />
      </button>
      <div className="mobile-backlog-sheet-header">
        <div className="mobile-backlog-sheet-title-group">
          <h3>Pendências</h3>
          {targetDateLabel && (
            <span className="mobile-backlog-target-date">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M5 12h14M12 5l7 7-7 7" />
              </svg>
              {targetDateLabel}
            </span>
          )}
        </div>
        <button className="mobile-topbar-icon" aria-label="Adicionar pendência" onClick={onAddItem}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <line x1="12" y1="5" x2="12" y2="19" />
            <line x1="5" y1="12" x2="19" y2="12" />
          </svg>
        </button>
        <button className="mobile-topbar-icon" aria-label="Fechar pendências" onClick={onClose}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>
      </div>
      <div className="mobile-backlog-sheet-body">
        {children}
      </div>
    </section>
  );
}
