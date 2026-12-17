import type { ReactNode } from "react";
import { useCalendarSwipe } from "@features/interaction";
import { useTheme } from "@features/settings";
import { shouldShowGoToToday } from "./calendarSheetUtils";

interface CalendarSheetProps {
  isOpen: boolean;
  selectedDate: Date;
  hasBacklogAbove: boolean;
  calendarMode: "classic" | "lunar";
  onGoToToday: () => void;
  onToggleCalendarMode: () => void;
  onSwipePrevious: () => void;
  onSwipeNext: () => void;
  onClose: () => void;
  children: ReactNode;
}

export function CalendarSheet({
  isOpen,
  selectedDate,
  hasBacklogAbove,
  calendarMode,
  onGoToToday,
  onToggleCalendarMode,
  onSwipePrevious,
  onSwipeNext,
  onClose,
  children,
}: CalendarSheetProps) {
  const { showMoonPhase } = useTheme();
  const showGoToToday = shouldShowGoToToday(selectedDate);
  const {
    handleTouchStart,
    handleTouchEnd,
    handleTouchCancel,
    handleClickCapture,
  } = useCalendarSwipe({ onSwipePrevious, onSwipeNext });

  return (
    <section
      className={`mobile-calendar-sheet ${isOpen && hasBacklogAbove ? "has-backlog-above" : ""}`}
      aria-label="Calendário mobile"
      aria-hidden={!isOpen}
      inert={!isOpen}
    >
      <div className="mobile-calendar-sheet-header">
        <h3>Calendário</h3>
        <div className="mobile-calendar-sheet-actions">
          {showGoToToday && (
            <button
              className="mobile-calendar-today"
              type="button"
              aria-label="Voltar para hoje"
              onClick={onGoToToday}
            >
              Hoje
            </button>
          )}
          {showMoonPhase && (
            <button
              className={`mobile-moon-toggle ${calendarMode === "lunar" ? "active" : ""}`}
              title={calendarMode === "lunar" ? "Desativar fase da lua" : "Ativar fase da lua"}
              onClick={onToggleCalendarMode}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 1 0 9.8 9.8z" />
              </svg>
            </button>
          )}
          <button className="mobile-topbar-icon" aria-label="Fechar calendário" onClick={onClose}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>
      </div>
      <div
        className="mobile-calendar-sheet-content"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchCancel}
        onClickCapture={handleClickCapture}
      >
        {children}
      </div>
    </section>
  );
}
