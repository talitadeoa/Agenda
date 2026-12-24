import { useRef, useState } from "react";
import { useMobileContext } from "@features/mobile/store";
import { UserMenu } from "~/components/UserMenu";

interface MobileDrawerProps {
  onOpenRoutines: () => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  /** No painel a busca da agenda não se aplica; esconde o acordeão. */
  showSearch?: boolean;
}

export function MobileDrawer({
  onOpenRoutines,
  searchQuery,
  onSearchChange,
  showSearch = true,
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
      </aside>
    </>
  );
}
