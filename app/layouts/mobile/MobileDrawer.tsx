import { useRef, useState } from "react";
import { Link } from "react-router";
import { useMobileContext } from "@features/mobile/store";
import { UserMenu } from "~/components/UserMenu";

interface MobileDrawerProps {
  onOpenRoutines: () => void;
  onOpenMetas: () => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  /** No painel a busca da agenda não se aplica; esconde o acordeão. */
  showSearch?: boolean;
  /** Atalho para o dia de hoje da agenda (o painel é a home do mobile). */
  todayPath?: string;
}

export function MobileDrawer({
  onOpenRoutines,
  onOpenMetas,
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
          if (startTarget?.closest(".mobile-search-panel, .user-menu-panel")) {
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
        <div className="mobile-menu-header">
          <h2 className="mobile-menu-title">Menu</h2>
          <button
            type="button"
            className="mobile-topbar-icon mobile-menu-close"
            aria-label="Fechar menu"
            title="Fechar menu"
            onClick={onClose}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        <div className="mobile-menu-section">
          <UserMenu
            variant="mobile"
            onAction={onClose}
            onOpenMetas={onOpenMetas}
            onOpenRoutines={onOpenRoutines}
            forceClosed={!isOpen}
          />
        </div>

        <div className="mobile-menu-section">
          <div className="mobile-menu-actions-stack">
            {showSearch && (
              <div className="mobile-menu-search-accordion">
                <button
                  className={`mobile-menu-item mobile-menu-item-search ${searchOpen ? "active" : ""}`}
                  type="button"
                  onClick={() => setSearchOpen((open) => !open)}
                  aria-expanded={searchOpen}
                  aria-controls="mobile-search-panel"
                >
                  <div className="mobile-menu-icon" aria-hidden>
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
                      <circle cx="11" cy="11" r="7" />
                      <line x1="16.65" y1="16.65" x2="21" y2="21" />
                    </svg>
                  </div>
                  <div className="mobile-menu-item-copy">
                    <strong>Pesquisar</strong>
                    <span>Filtrar notas e pendências</span>
                  </div>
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

            {todayPath && (
              <Link
                className="mobile-menu-item"
                to={todayPath}
                onClick={onClose}
              >
                <div className="mobile-menu-icon" aria-hidden>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="5" width="18" height="16" rx="2" />
                    <line x1="3" y1="10" x2="21" y2="10" />
                    <line x1="8" y1="3" x2="8" y2="7" />
                    <line x1="16" y1="3" x2="16" y2="7" />
                  </svg>
                </div>
                <div className="mobile-menu-item-copy">
                  <strong>Hoje</strong>
                  <span>Notas e time blocking do dia</span>
                </div>
              </Link>
            )}

            <Link
              className="mobile-menu-item"
              to="/projetos"
              onClick={onClose}
            >
              <div className="mobile-menu-icon" aria-hidden>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 3a9 9 0 0 1 0 18" fill="currentColor" stroke="none" opacity="0.35" />
                </svg>
              </div>
              <div className="mobile-menu-item-copy">
                <strong>Projetos</strong>
                <span>Coleções de tarefas com objetivo</span>
              </div>
            </Link>
          </div>
        </div>
      </aside>
    </>
  );
}
