import { useRef, useState } from "react";
import { Link } from "react-router";
import { useMobileContext } from "@features/mobile/store";
import { UserMenu } from "~/components/UserMenu";

interface MobileDrawerProps {
  onOpenRoutines: () => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  /** No painel a busca da agenda não se aplica; esconde o acordeão. */
  showSearch?: boolean;
  /** Atalho para o dia de hoje da agenda (o painel é a home do mobile). */
  todayPath?: string;
}

export function MobileDrawer({
  onOpenRoutines,
  searchQuery,
  onSearchChange,
  showSearch = true,
  todayPath,
}: MobileDrawerProps) {
  const [searchOpen, setSearchOpen] = useState(false);

  const {
    isMobileMenuOpen: isOpen,
    closeMobileMenu: onClose,
  } = useMobileContext();

  const touchStartRef = useRef<{ x: number; y: number; target: EventTarget | null } | null>(
    null,
  );

  const mobileAfterThemes = (
    <>
      {showSearch && (
        <div className="mobile-menu-search-accordion">
          <button
            className={`mobile-menu-item mobile-menu-item-search ${searchOpen ? "active" : ""}`}
            type="button"
            onClick={() => setSearchOpen((open) => !open)}
            aria-expanded={searchOpen}
            aria-controls="mobile-search-panel"
          >
            <span className="mobile-menu-icon" aria-hidden>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
                <circle cx="11" cy="11" r="7" />
                <line x1="16.65" y1="16.65" x2="21" y2="21" />
              </svg>
            </span>
            <span className="mobile-menu-item-copy">
              <strong>Pesquisar</strong>
              <span>Filtrar notas e pendências</span>
            </span>
            <span className={`mobile-menu-chevron ${searchOpen ? "open" : ""}`} aria-hidden>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <path d="m6 9 6 6 6-6" />
              </svg>
            </span>
          </button>

          {searchOpen && (
            <div id="mobile-search-panel" className="mobile-search-panel">
              <input
                type="text"
                className="mobile-search-input"
                placeholder="Pesquisar..."
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                autoFocus
                aria-label="Pesquisar notas e pendências"
              />
              {searchQuery.length > 0 && (
                <button
                  type="button"
                  className="mobile-search-clear"
                  onClick={() => onSearchChange("")}
                  aria-label="Limpar pesquisa"
                  title="Limpar pesquisa"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
                    <line x1="6" y1="6" x2="18" y2="18" />
                    <line x1="18" y1="6" x2="6" y2="18" />
                  </svg>
                </button>
              )}
            </div>
          )}
        </div>
      )}

      <Link className="mobile-menu-item" to="/painel" onClick={onClose}>
        <span className="mobile-menu-icon" aria-hidden>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="3" width="7" height="9" rx="1.5" />
            <rect x="14" y="3" width="7" height="5" rx="1.5" />
            <rect x="14" y="12" width="7" height="9" rx="1.5" />
            <rect x="3" y="16" width="7" height="5" rx="1.5" />
          </svg>
        </span>
        <span className="mobile-menu-item-copy">
          <strong>Painel</strong>
          <span>Visão geral do dia</span>
        </span>
      </Link>

      <Link className="mobile-menu-item" to="/projetos" onClick={onClose}>
        <span className="mobile-menu-icon" aria-hidden>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 7.5A2.5 2.5 0 0 1 5.5 5h3.2a2 2 0 0 1 1.5.7L11.6 7h6.9A2.5 2.5 0 0 1 21 9.5v7A2.5 2.5 0 0 1 18.5 19h-13A2.5 2.5 0 0 1 3 16.5z" />
          </svg>
        </span>
        <span className="mobile-menu-item-copy">
          <strong>Projetos</strong>
          <span>Coleções de tarefas com objetivo</span>
        </span>
      </Link>

      <Link className="mobile-menu-item" to="/paginas" onClick={onClose}>
        <span className="mobile-menu-icon" aria-hidden>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
            <polyline points="14 2 14 8 20 8" />
            <line x1="16" y1="13" x2="8" y2="13" />
            <line x1="16" y1="17" x2="8" y2="17" />
          </svg>
        </span>
        <span className="mobile-menu-item-copy">
          <strong>Páginas</strong>
          <span>Notas e conteúdo livres</span>
        </span>
      </Link>
    </>
  );

  return (
    <>
      <div
        className="mobile-menu-overlay"
        aria-hidden={!isOpen}
        onClick={onClose}
      />

      <aside
        className="mobile-menu-drawer"
        aria-label="Menu principal"
        aria-hidden={!isOpen}
        inert={!isOpen}
        onTouchStart={(e) => {
          if (!isOpen) return;
          const touch = e.touches[0];
          if (!touch) return;
          touchStartRef.current = { x: touch.clientX, y: touch.clientY, target: e.target };
        }}
        onTouchEnd={(e) => {
          if (!isOpen) return;
          const start = touchStartRef.current;
          touchStartRef.current = null;
          if (!start) return;
          const startTarget = start.target as HTMLElement | null;
          if (startTarget?.closest(".mobile-search-panel, .mobile-menu-list, .mobile-menu-themes")) {
            return;
          }
          const touch = e.changedTouches[0];
          if (!touch) return;
          const deltaX = touch.clientX - start.x;
          const deltaY = touch.clientY - start.y;
          const absX = Math.abs(deltaX);
          const absY = Math.abs(deltaY);
          const isHorizontal = absX > absY * 1.2 && absX >= 64;
          if (isHorizontal && deltaX < -40) {
            onClose();
          }
        }}
      >
        <UserMenu
          variant="mobile"
          onAction={onClose}
          onOpenRoutines={onOpenRoutines}
          mobileAfterThemes={mobileAfterThemes}
          forceClosed={!isOpen}
        />

        <div className="mobile-menu-actions-stack">
          {todayPath && (
            <Link
              className="mobile-menu-item"
              to={todayPath}
              onClick={onClose}
            >
              <span className="mobile-menu-icon" aria-hidden>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="4" width="18" height="17" rx="3" />
                  <path d="M3 9h18" />
                  <path d="M8 2.5v3" />
                  <path d="M16 2.5v3" />
                  <circle cx="12" cy="14.7" r="2.2" fill="currentColor" stroke="none" />
                </svg>
              </span>
              <span className="mobile-menu-item-copy">
                <strong>Hoje</strong>
                <span>Notas e time blocking do dia</span>
              </span>
            </Link>
          )}
        </div>
      </aside>
    </>
  );
}
