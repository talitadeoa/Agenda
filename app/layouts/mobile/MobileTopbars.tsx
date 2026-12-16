import {
  useRef,
  useState,
  type ComponentProps,
  type TouchEvent as ReactTouchEvent,
  type TouchEventHandler,
} from "react";
import { UserAvatar } from "~/components";
import type { SeasonEvent } from "@shared/types";

type UserAvatarUser = ComponentProps<typeof UserAvatar>["user"];

interface MobileNotesTopbarProps {
  user: UserAvatarUser;
  mobileDateLabel: string;
  moonPhase?: { emoji: string; label: string; signSymbol?: string | null } | null;
  seasonEvent?: SeasonEvent | null;
  onOpenMenu: () => void;
  onDateTap: () => void;
  onOpenPages: () => void;
  onDateTouchStart: TouchEventHandler<HTMLButtonElement>;
  onDateTouchMove: TouchEventHandler<HTMLButtonElement>;
  onDateTouchEnd: TouchEventHandler<HTMLButtonElement>;
}

export function MobileNotesTopbar({
  user,
  mobileDateLabel,
  moonPhase,
  seasonEvent,
  onOpenMenu,
  onDateTap,
  onOpenPages,
  onDateTouchStart,
  onDateTouchMove,
  onDateTouchEnd,
}: MobileNotesTopbarProps) {
  const longPressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressFired = useRef(false);
  const pressStart = useRef<{ x: number; y: number } | null>(null);
  const [showMoonDetails, setShowMoonDetails] = useState(false);

  const clearLongPress = () => {
    if (longPressTimer.current !== null) {
      clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
  };

  const handlePillTouchStart = (e: ReactTouchEvent<HTMLButtonElement>) => {
    const touch = e.touches[0];
    if (moonPhase && touch) {
      longPressFired.current = false;
      pressStart.current = { x: touch.clientX, y: touch.clientY };
      clearLongPress();
      longPressTimer.current = setTimeout(() => {
        longPressTimer.current = null;
        longPressFired.current = true;
        setShowMoonDetails(true);
      }, 450);
    }
    onDateTouchStart(e);
  };

  const handlePillTouchMove = (e: ReactTouchEvent<HTMLButtonElement>) => {
    const touch = e.touches[0];
    const start = pressStart.current;
    if (touch && start) {
      const dx = Math.abs(touch.clientX - start.x);
      const dy = Math.abs(touch.clientY - start.y);
      if (dx > 10 || dy > 10) clearLongPress();
    }
    onDateTouchMove(e);
  };

  const handlePillTouchEnd = (e: ReactTouchEvent<HTMLButtonElement>) => {
    clearLongPress();
    pressStart.current = null;
    setShowMoonDetails(false);
    onDateTouchEnd(e);
  };

  const handlePillClick = () => {
    if (longPressFired.current) {
      longPressFired.current = false;
      return;
    }
    onDateTap();
  };

  return (
    <div className="mobile-topbar">
      <button
        className="mobile-topbar-icon mobile-avatar-button"
        title="Abrir menu"
        aria-label="Abrir menu"
        onClick={onOpenMenu}
      >
        <UserAvatar user={user} size={32} />
      </button>

      <div className="mobile-date-controls">
        <button
          className="mobile-date-pill"
          onClick={handlePillClick}
          onTouchStart={handlePillTouchStart}
          onTouchMove={handlePillTouchMove}
          onTouchEnd={handlePillTouchEnd}
          onTouchCancel={handlePillTouchEnd}
          title="Toque para abrir a semana, toque duplo para voltar para hoje ou deslize para mudar o dia"
        >
          {mobileDateLabel}
          {moonPhase && (
            <span className="mobile-date-moon">{moonPhase.emoji}</span>
          )}
          {seasonEvent && (
            <span className="mobile-date-season" title={seasonEvent.label}>
              {seasonEvent.emoji}
            </span>
          )}
        </button>
        {showMoonDetails && moonPhase && (
          <div className="mobile-date-details" role="status">
            <span>{moonPhase.label}</span>
            {moonPhase.signSymbol && (
              <span className="mobile-date-details-sign">{moonPhase.signSymbol}</span>
            )}
          </div>
        )}
      </div>

      <button
        className="mobile-topbar-icon"
        title="Abrir menu de páginas"
        aria-label="Abrir menu de páginas"
        onClick={onOpenPages}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <polyline points="14 2 14 8 20 8" />
          <line x1="16" y1="13" x2="8" y2="13" />
          <line x1="16" y1="17" x2="8" y2="17" />
          <polyline points="10 9 9 9 8 9" />
        </svg>
      </button>
    </div>
  );
}

interface MobilePagesTopbarProps {
  selectedPageTitle: string;
  onBackToNotes: () => void;
  onOpenPageSheet: () => void;
}

export function MobilePagesTopbar({
  selectedPageTitle,
  onBackToNotes,
  onOpenPageSheet,
}: MobilePagesTopbarProps) {
  return (
    <div className="mobile-topbar mobile-pages-topbar">
      <button className="mobile-topbar-icon" onClick={onBackToNotes} aria-label="Voltar para notas">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <polyline points="15 18 9 12 15 6" />
        </svg>
      </button>
      <div className="mobile-date-controls">
        <button className="mobile-date-pill" onClick={onOpenPageSheet} aria-label="Selecionar página">
          {selectedPageTitle}
        </button>
      </div>
      <div className="mobile-topbar-icon-placeholder" aria-hidden />
    </div>
  );
}

interface MobileProjectsTopbarProps {
  selectedProjectName: string | null;
  /** De um projeto aberto, volta para a lista de projetos. */
  onBackToProjects: () => void;
  /** Da lista de projetos, volta para o dia. */
  onBackToNotes: () => void;
  onAddProject: () => void;
}

export function MobileProjectsTopbar({
  selectedProjectName,
  onBackToProjects,
  onBackToNotes,
  onAddProject,
}: MobileProjectsTopbarProps) {
  const hasSelectedProject = Boolean(selectedProjectName);

  return (
    <div className="mobile-topbar mobile-pages-topbar">
      <button
        className="mobile-topbar-icon"
        onClick={hasSelectedProject ? onBackToProjects : onBackToNotes}
        aria-label={hasSelectedProject ? "Voltar para projetos" : "Voltar para notas"}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <polyline points="15 18 9 12 15 6" />
        </svg>
      </button>
      <div className="mobile-date-controls">
        <span className="mobile-projects-topbar-title">
          {selectedProjectName ?? "Projetos"}
        </span>
      </div>
      <button
        className="mobile-topbar-icon"
        onClick={onAddProject}
        aria-label="Novo projeto"
        title="Novo projeto"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <line x1="12" y1="5" x2="12" y2="19" />
          <line x1="5" y1="12" x2="19" y2="12" />
        </svg>
      </button>
    </div>
  );
}
