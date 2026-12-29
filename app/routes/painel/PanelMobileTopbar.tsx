import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  type MouseEvent as ReactMouseEvent,
} from "react";
import { Link, useNavigate } from "react-router";
import { useAuth } from "@core/auth";
import { useMoonPhase } from "@features/calendar";
import { useDatePillSwipe } from "@features/interaction";
import { useMobileUI } from "@features/mobile";
import { useTheme } from "@features/settings";
import { parseDateFromURL } from "@shared/utils/dateUtils";
import { UserAvatar } from "~/components";
import { createDoubleTapActionHandler } from "~/layouts/mobile/calendarSheetUtils";
import { buildCalendarPath } from "../agenda/navigation";

interface PanelMobileTopbarProps {
  selectedDateStr: string;
  onShiftDate: (days: number) => void;
  onGoToday: () => void;
}

const SWIPE_CLICK_SUPPRESS_MS = 350;

function formatMobileDateLabel(date: Date): string {
  const dayOfWeek = date
    .toLocaleDateString("pt-BR", { weekday: "short" })
    .replace(".", "")
    .slice(0, 3);
  const day = date.toLocaleDateString("pt-BR", { day: "numeric" });
  const month = date.toLocaleDateString("pt-BR", { month: "short" });
  return `${dayOfWeek}, ${day} de ${month}`;
}

/**
 * Topbar do painel no mobile: mesma linguagem da topbar do dia (avatar abre o
 * menu, pílula central mostra o dia selecionado, ação à direita). A pílula vira
 * atalho para abrir o dia selecionado na agenda, já que o painel é a home.
 */
export function PanelMobileTopbar({
  selectedDateStr,
  onShiftDate,
  onGoToday,
}: PanelMobileTopbarProps) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { openMobileMenu, openMobilePageSheet } = useMobileUI();
  const { showMoonPhase } = useTheme();
  const selectedDate = useMemo(
    () => parseDateFromURL(selectedDateStr),
    [selectedDateStr],
  );
  const moonPhase = useMoonPhase(selectedDate, showMoonPhase);
  const dateLabel = useMemo(
    () => formatMobileDateLabel(selectedDate),
    [selectedDate],
  );
  const suppressClickUntilRef = useRef(0);

  const handleOpenSelectedDay = useCallback(() => {
    navigate(buildCalendarPath(selectedDateStr));
  }, [navigate, selectedDateStr]);

  const { handleTap, cancelPendingTap } = useMemo(
    () =>
      createDoubleTapActionHandler({
        onSingleTap: handleOpenSelectedDay,
        onDoubleTap: onGoToday,
      }),
    [handleOpenSelectedDay, onGoToday],
  );

  useEffect(() => () => cancelPendingTap(), [cancelPendingTap]);

  const handleSwipePrevious = useCallback(() => {
    cancelPendingTap();
    suppressClickUntilRef.current = Date.now() + SWIPE_CLICK_SUPPRESS_MS;
    onShiftDate(-1);
  }, [cancelPendingTap, onShiftDate]);

  const handleSwipeNext = useCallback(() => {
    cancelPendingTap();
    suppressClickUntilRef.current = Date.now() + SWIPE_CLICK_SUPPRESS_MS;
    onShiftDate(1);
  }, [cancelPendingTap, onShiftDate]);

  const {
    handleTouchStart,
    handleTouchMove,
    handleTouchEnd,
  } = useDatePillSwipe<HTMLAnchorElement>({
    onSwipePrevious: handleSwipePrevious,
    onSwipeNext: handleSwipeNext,
  });

  const handlePillClick = useCallback(
    (e: ReactMouseEvent<HTMLAnchorElement>) => {
      e.preventDefault();
      e.stopPropagation();
      if (suppressClickUntilRef.current > Date.now()) return;
      handleTap();
    },
    [handleTap],
  );

  return (
    <header className="mobile-topbar panel-mobile-topbar">
      <button
        type="button"
        className="mobile-topbar-icon mobile-avatar-button"
        title="Abrir menu"
        aria-label="Abrir menu"
        onClick={openMobileMenu}
      >
        <UserAvatar user={user} size={40} className="mobile-topbar-avatar" />
      </button>

      <div className="mobile-date-controls">
        <Link
          className="mobile-date-pill panel-mobile-date-pill"
          to={buildCalendarPath(selectedDateStr)}
          title="Toque para abrir este dia na agenda, toque duplo para voltar para hoje ou deslize para mudar o dia"
          aria-label={`Abrir ${dateLabel} na agenda; toque duplo volta para hoje`}
          onClick={handlePillClick}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          onTouchCancel={handleTouchEnd}
        >
          {dateLabel}
          {moonPhase && (
            <span className="mobile-date-moon" aria-hidden="true">
              {moonPhase.emoji}
            </span>
          )}
        </Link>
      </div>

      <button
        type="button"
        className="mobile-topbar-icon panel-mobile-pages-link"
        title="Abrir páginas"
        aria-label="Abrir páginas"
        onClick={openMobilePageSheet}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <polyline points="14 2 14 8 20 8" />
          <line x1="16" y1="13" x2="8" y2="13" />
          <line x1="16" y1="17" x2="8" y2="17" />
          <polyline points="10 9 9 9 8 9" />
        </svg>
      </button>
    </header>
  );
}
