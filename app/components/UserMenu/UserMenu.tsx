import { useEffect, useRef, useState, type FocusEvent } from "react";
import { useNavigate, useParams } from "react-router";
import { useAuth } from "@core/auth";
import { useTheme } from "@features/settings";
import { useDayMood } from "@features/dayMood";
import {
  formatDateForURL,
  isSameCalendarDay,
  parseDateFromURL,
} from "@shared/utils/dateUtils";
import { UserAvatar } from "~/components/UserAvatar";
import { ThemeSelector } from "~/components/ThemeSelector";
import { RoutineIcon } from "~/components/RoutineIcon";
import { DayMoodModal } from "~/components/DayMood";

type UserMenuVariant = "nav" | "header" | "mobile";

interface UserMenuProps {
  variant: UserMenuVariant;
  onAction?: () => void;
  onOpenMetas?: () => void;
  onOpenRoutines?: () => void;
  /** Fecha o painel quando a superfície que o hospeda (ex.: drawer) recolhe. */
  forceClosed?: boolean;
}

function StatsIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="6" y1="20" x2="6" y2="12" />
      <line x1="12" y1="20" x2="12" y2="4" />
      <line x1="18" y1="20" x2="18" y2="9" />
    </svg>
  );
}

function TargetIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="5" />
      <circle cx="12" cy="12" r="1" />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
    </svg>
  );
}

function PaletteIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 3c4.4 0 8 3.4 8 7.6 0 2.3-1.8 4.2-4 4.2h-1.6a1.7 1.7 0 0 0 0 3.4c0 1.6-1.5 2.8-3.4 2.8-4.4 0-8-3.4-8-7.6S7.6 3 12 3Z" />
      <circle cx="9" cy="8" r="1" fill="currentColor" stroke="none" />
      <circle cx="6.5" cy="12" r="1" fill="currentColor" stroke="none" />
      <circle cx="13.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

function LoginIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" />
      <polyline points="10 17 15 12 10 7" />
      <line x1="15" y1="12" x2="3" y2="12" />
    </svg>
  );
}

function LogoutIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <polyline points="16 17 21 12 16 7" />
      <line x1="21" y1="12" x2="9" y2="12" />
    </svg>
  );
}

function ChevronIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

export function UserMenu({
  variant,
  onAction,
  onOpenMetas,
  onOpenRoutines,
  forceClosed = false,
}: UserMenuProps) {
  const {
    theme,
    lightTheme,
    darkTheme,
    toggleTheme,
    checkboxStyle,
    setCheckboxStyle,
    showMoonPhase,
    setShowMoonPhase,
  } = useTheme();
  const navigate = useNavigate();
  const params = useParams();
  const { byDate } = useDayMood();
  const [open, setOpen] = useState(false);
  const [themesOpen, setThemesOpen] = useState(false);
  const [moodModalOpen, setMoodModalOpen] = useState(false);
  /** Clique fixa o menu aberto (o hover deixa de fechar ao sair). */
  const [pinned, setPinned] = useState(false);
  /** Hover abre/fecha só nas barras desktop; no mobile o painel fica no toque. */
  const hoverMode = variant !== "mobile";
  const ref = useRef<HTMLDivElement>(null);
  const hoverCloseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const { user, isAuthenticated, displayName, signOut } = useAuth();

  const clearHoverClose = () => {
    if (hoverCloseTimer.current !== null) {
      clearTimeout(hoverCloseTimer.current);
      hoverCloseTimer.current = null;
    }
  };

  const handleHoverEnter = () => {
    if (!hoverMode) return;
    clearHoverClose();
    setOpen(true);
  };

  const handleHoverLeave = () => {
    if (!hoverMode) return;
    clearHoverClose();
    if (pinned) return;
    // Pequeno atraso para o ponteiro atravessar o vão entre o gatilho e o painel.
    hoverCloseTimer.current = setTimeout(() => {
      hoverCloseTimer.current = null;
      setOpen(false);
    }, 200);
  };

  useEffect(() => () => clearHoverClose(), []);

  useEffect(() => {
    if (forceClosed) {
      setOpen(false);
      setThemesOpen(false);
      setPinned(false);
    }
  }, [forceClosed]);

  useEffect(() => {
    if (!open) {
      setThemesOpen(false);
      return;
    }

    const handlePointerDown = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) {
        setOpen(false);
        setPinned(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        setPinned(false);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const userName = isAuthenticated
    ? displayName?.trim() || user?.email || "Usuário"
    : "Entrar";

  // Hover abre o menu; o clique fixa (um segundo clique solta e fecha).
  const toggle = () => {
    clearHoverClose();
    if (pinned) {
      setPinned(false);
      setOpen(false);
      return;
    }
    setPinned(true);
    setOpen(true);
  };

  const handleBlur = (event: FocusEvent<HTMLDivElement>) => {
    if (ref.current && !ref.current.contains(event.relatedTarget as Node | null)) {
      setOpen(false);
      setPinned(false);
    }
  };

  const closeMenu = () => {
    setOpen(false);
    setThemesOpen(false);
    setPinned(false);
    onAction?.();
  };

  const handleStats = () => {
    closeMenu();
    navigate("/estatisticas");
  };

  const handleMood = () => {
    closeMenu();
    setMoodModalOpen(true);
  };

  /** Dia alvo do humor: o da rota (`/:date`) ou hoje fora da agenda. */
  const moodDate = (() => {
    const routeDate = params.date;
    if (typeof routeDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(routeDate)) {
      return parseDateFromURL(routeDate);
    }
    return new Date();
  })();
  const selectedDayMood = byDate[formatDateForURL(moodDate)]?.emoji ?? "";
  const moodDateIsToday = isSameCalendarDay(moodDate, new Date());

  const handleMetas = () => {
    closeMenu();
    if (onOpenMetas) {
      onOpenMetas();
      return;
    }
    navigate(`/${formatDateForURL(new Date())}`, { state: { openMetas: true } });
  };

  const handleLunations = () => {
    closeMenu();
    navigate("/lunacoes");
  };

  // Fora da agenda (estatísticas, lunações) não existe controller para abrir o
  // modal: voltamos para a agenda pedindo as rotinas pelo state da rota.
  const handleRoutines = () => {
    closeMenu();
    if (onOpenRoutines) {
      onOpenRoutines();
      return;
    }
    navigate(`/${formatDateForURL(new Date())}`, {
      state: { openRoutines: true },
    });
  };

  const handleLogin = () => {
    closeMenu();
    navigate("/auth/login");
  };

  const handleSignOut = async () => {
    closeMenu();
    await signOut();
  };

  const themeSelector = (
    <ThemeSelector
      theme={theme}
      lightTheme={lightTheme}
      darkTheme={darkTheme}
      onToggleTheme={toggleTheme}
      checkboxStyle={checkboxStyle}
      onCheckboxStyleChange={setCheckboxStyle}
      showMoonPhase={showMoonPhase}
      onShowMoonPhaseChange={setShowMoonPhase}
    />
  );

  const panel = open ? (
    <div
      className={`user-menu-panel user-menu-panel--${variant}${themesOpen ? " user-menu-panel--themes" : ""}`}
      role="menu"
      onMouseEnter={clearHoverClose}
      onMouseLeave={handleHoverLeave}
    >
      <button
        type="button"
        role="menuitem"
        className="user-menu-item user-menu-item--expandable"
        onClick={() => setThemesOpen((value) => !value)}
        aria-expanded={themesOpen}
        aria-controls={`user-menu-themes-${variant}`}
      >
        <PaletteIcon />
        <span>Temas</span>
        <span className={`user-menu-chevron ${themesOpen ? "open" : ""}`} aria-hidden>
          <ChevronIcon />
        </span>
      </button>

      {themesOpen && (
        <div className="user-menu-themes" id={`user-menu-themes-${variant}`}>
          {themeSelector}
        </div>
      )}

      {isAuthenticated && (
        <>
          <button
            type="button"
            role="menuitem"
            className="user-menu-item"
            onClick={handleMood}
          >
            <span className="user-menu-mood-icon" aria-hidden>
              {selectedDayMood || "🙂"}
            </span>
            <span className="user-menu-mood-label">
              {selectedDayMood ? "Humor do dia" : "Escolher humor do dia"}
            </span>
            {selectedDayMood && (
              <span className="user-menu-mood-hint">
                {moodDateIsToday ? "hoje" : formatDateForURL(moodDate)}
              </span>
            )}
          </button>
          <button
            type="button"
            role="menuitem"
            className="user-menu-item"
            onClick={handleRoutines}
          >
            <RoutineIcon size={16} />
            <span>Rotinas</span>
          </button>
          <button type="button" role="menuitem" className="user-menu-item" onClick={handleStats}>
            <StatsIcon />
            <span>Estatísticas</span>
          </button>
          <button type="button" role="menuitem" className="user-menu-item" onClick={handleMetas}>
            <TargetIcon />
            <span>Metas</span>
          </button>
          {showMoonPhase && (
            <button
              type="button"
              role="menuitem"
              className="user-menu-item"
              onClick={handleLunations}
            >
              <MoonIcon />
              <span>Lunações</span>
            </button>
          )}
        </>
      )}

      {isAuthenticated ? (
        <button
          type="button"
          role="menuitem"
          className="user-menu-item danger"
          onClick={() => void handleSignOut()}
        >
          <LogoutIcon />
          <span>Sair</span>
        </button>
      ) : (
        <button type="button" role="menuitem" className="user-menu-item" onClick={handleLogin}>
          <LoginIcon />
          <span>Entrar</span>
        </button>
      )}
    </div>
  ) : null;

  const moodPicker = (
    <DayMoodModal
      isOpen={moodModalOpen}
      date={moodDate}
      onClose={() => setMoodModalOpen(false)}
    />
  );

  if (variant === "nav") {
    return (
      <div
        className="vertical-nav-user top w-full user-menu user-menu--nav"
        ref={ref}
        onMouseEnter={handleHoverEnter}
        onMouseLeave={handleHoverLeave}
        onBlur={handleBlur}
      >
        <button
          type="button"
          className="vertical-nav-user-icon user-menu-trigger"
          onClick={toggle}
          aria-haspopup="menu"
          aria-expanded={open}
          title="Conta"
        >
          <UserAvatar user={user} size={40} />
        </button>
        <button
          type="button"
          className="vertical-nav-user-email user-menu-name"
          onClick={toggle}
          aria-haspopup="menu"
          aria-expanded={open}
        >
          {userName}
        </button>
        {panel}
        {moodPicker}
      </div>
    );
  }

  if (variant === "header") {
    return (
      <div
        className="user-chip user-menu user-menu--header"
        ref={ref}
        onMouseEnter={handleHoverEnter}
        onMouseLeave={handleHoverLeave}
        onBlur={handleBlur}
      >
        <button
          type="button"
          className="user-menu-profile"
          onClick={toggle}
          aria-haspopup="menu"
          aria-expanded={open}
          title="Conta"
        >
          <UserAvatar user={user} size={32} className="user-avatar" />
          <span className="user-menu-name login-text">{userName}</span>
        </button>
        {panel}
        {moodPicker}
      </div>
    );
  }

  const mobileUserName = isAuthenticated
    ? displayName?.trim() || "Usuário"
    : "Usuário";

  return (
    <>
      <div className="mobile-menu-profile">
        <UserAvatar user={user} size={40} className="mobile-user-avatar" />
        <div className="mobile-user-name">{mobileUserName}</div>
      </div>

      {!forceClosed && (
        <div className="mobile-menu-list" role="menu">
          <button
            type="button"
            role="menuitem"
            className="mobile-menu-item"
            onClick={() => setThemesOpen((value) => !value)}
            aria-expanded={themesOpen}
            aria-controls={`user-menu-themes-${variant}`}
          >
            <span className="mobile-menu-icon" aria-hidden>
              <PaletteIcon />
            </span>
            <span className="mobile-menu-item-copy">
              <strong>Temas</strong>
              <span>Aparência do app</span>
            </span>
            <span className={`mobile-menu-chevron ${themesOpen ? "open" : ""}`} aria-hidden>
              <ChevronIcon />
            </span>
          </button>

          {themesOpen && (
            <div className="mobile-menu-themes" id={`user-menu-themes-${variant}`}>
              {themeSelector}
            </div>
          )}

          <button
            type="button"
            role="menuitem"
            className="mobile-menu-item"
            onClick={handleMood}
          >
            <span className="mobile-menu-icon" aria-hidden>
              <span className="mobile-menu-emoji">{selectedDayMood || "🙂"}</span>
            </span>
            <span className="mobile-menu-item-copy">
              <strong>Humor do dia</strong>
              <span>
                {selectedDayMood
                  ? moodDateIsToday
                    ? "Hoje"
                    : formatDateForURL(moodDate)
                  : "Registrar como foi o dia"}
              </span>
            </span>
          </button>
          <button
            type="button"
            role="menuitem"
            className="mobile-menu-item"
            onClick={handleRoutines}
          >
            <span className="mobile-menu-icon" aria-hidden>
              <RoutineIcon size={20} />
            </span>
            <span className="mobile-menu-item-copy">
              <strong>Rotinas</strong>
              <span>Hábitos recorrentes</span>
            </span>
          </button>
          <button
            type="button"
            role="menuitem"
            className="mobile-menu-item"
            onClick={handleStats}
          >
            <span className="mobile-menu-icon" aria-hidden>
              <StatsIcon />
            </span>
            <span className="mobile-menu-item-copy">
              <strong>Estatísticas</strong>
              <span>Resumo e histórico</span>
            </span>
          </button>
          <button
            type="button"
            role="menuitem"
            className="mobile-menu-item"
            onClick={handleMetas}
          >
            <span className="mobile-menu-icon" aria-hidden>
              <TargetIcon />
            </span>
            <span className="mobile-menu-item-copy">
              <strong>Metas</strong>
              <span>Objetivos e progresso</span>
            </span>
          </button>
          {showMoonPhase && (
            <button
              type="button"
              role="menuitem"
              className="mobile-menu-item"
              onClick={handleLunations}
            >
              <span className="mobile-menu-icon" aria-hidden>
                <MoonIcon />
              </span>
              <span className="mobile-menu-item-copy">
                <strong>Lunações</strong>
                <span>Fases da lua</span>
              </span>
            </button>
          )}

          {isAuthenticated ? (
            <button
              type="button"
              role="menuitem"
              className="mobile-menu-item danger"
              onClick={() => void handleSignOut()}
            >
              <span className="mobile-menu-icon" aria-hidden>
                <LogoutIcon />
              </span>
              <span className="mobile-menu-item-copy">
                <strong>Sair</strong>
                <span>Encerrar sessão</span>
              </span>
            </button>
          ) : (
            <button
              type="button"
              role="menuitem"
              className="mobile-menu-item"
              onClick={handleLogin}
            >
              <span className="mobile-menu-icon" aria-hidden>
                <LoginIcon />
              </span>
              <span className="mobile-menu-item-copy">
                <strong>Entrar</strong>
                <span>Acessar sua conta</span>
              </span>
            </button>
          )}
        </div>
      )}
      {moodPicker}
    </>
  );
}
