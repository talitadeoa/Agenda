import { useRef, type KeyboardEvent } from "react";
import { Link } from "react-router";
import { formatDateTime } from "@shared/utils/dateUtils";
import { useTheme, useUiSettings } from "@features/settings";
import { useMoonPhase } from "@features/calendar";
import { UserMenu } from "~/components/UserMenu";
import {
  AgendaViewSwitcher,
  resolveActiveMode,
  selectionForMode,
  type AgendaViewMode,
} from "~/components/AgendaViewSwitcher";
import type { AgendaTab } from "@shared/types";

interface HeaderProps {
  activeTab: AgendaTab | null;
  onTabChange: (tab: AgendaTab) => void;
  currentTime: Date;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  onOpenRoutines?: () => void;
  onOpenMetas?: () => void;
}

export function Header({
  activeTab,
  onTabChange,
  currentTime,
  searchQuery,
  onSearchChange,
  onOpenRoutines,
  onOpenMetas,
}: HeaderProps) {
  const { showMoonPhase } = useTheme();
  const {
    primaryView,
    setPrimaryView: onPrimaryViewChange,
    calendarRange,
    setCalendarRange: onCalendarRangeChange,
  } = useUiSettings();
  const moonPhase = useMoonPhase(currentTime, showMoonPhase);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const activeViewMode =
    activeTab === "calendar" ? resolveActiveMode(primaryView, calendarRange) : null;

  const handleViewModeChange = (mode: AgendaViewMode) => {
    const selection = selectionForMode(mode);
    onPrimaryViewChange(selection.primaryView);
    if (selection.calendarRange) onCalendarRangeChange(selection.calendarRange);
    if (activeTab !== "calendar") onTabChange("calendar");
  };

  const handleSearchKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== "Escape") return;
    if (searchQuery) {
      onSearchChange("");
      return;
    }
    event.currentTarget.blur();
  };

  const handleClearSearch = () => {
    onSearchChange("");
    searchInputRef.current?.focus();
  };

  return (
    <header className="header">
      <div className="flex items-center gap-2 md:gap-4">
        <AgendaViewSwitcher
          activeMode={activeViewMode}
          onChange={handleViewModeChange}
        />
        <button
          className={`tab ${activeTab === "pages" ? "active" : ""}`}
          onClick={() => onTabChange("pages")}
        >
          Páginas
        </button>
        <button
          className={`tab ${activeTab === "projects" ? "active" : ""}`}
          onClick={() => onTabChange("projects")}
        >
          Projetos
        </button>
        <Link className="tab" to="/painel" title="Painel">
          Painel
        </Link>
      </div>
      <span className="header-date">
        {formatDateTime(currentTime)}
        {showMoonPhase && moonPhase && (
          <span className="header-date-moon" aria-label={moonPhase.label}>
            {moonPhase.emoji}
            <span className="moon-tooltip">
              {moonPhase.label}
              {moonPhase.signSymbol && (
                <span className="moon-tooltip-sign">{moonPhase.signSymbol}</span>
              )}
            </span>
          </span>
        )}
      </span>
      <div className="flex items-center gap-2 md:gap-3 w-full md:w-auto order-3 md:order-none">
        <div
          className={`header-search${searchQuery ? " is-open" : ""}`}
          onClick={() => searchInputRef.current?.focus()}
        >
          <span className="header-search-icon" aria-hidden="true">
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            >
              <circle cx="11" cy="11" r="7" />
              <line x1="16.65" y1="16.65" x2="21" y2="21" />
            </svg>
          </span>
          <input
            ref={searchInputRef}
            type="text"
            id="searchInput"
            placeholder="Pesquisar..."
            aria-label="Pesquisar"
            autoComplete="off"
            className="header-search-input"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            onKeyDown={handleSearchKeyDown}
          />
          {searchQuery.length > 0 && (
            <button
              type="button"
              className="header-search-clear"
              onClick={handleClearSearch}
              aria-label="Limpar pesquisa"
              title="Limpar pesquisa"
            >
              <svg
                width="12"
                height="12"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
              >
                <line x1="6" y1="6" x2="18" y2="18" />
                <line x1="18" y1="6" x2="6" y2="18" />
              </svg>
            </button>
          )}
        </div>
        <UserMenu
          variant="header"
          onOpenMetas={onOpenMetas}
          onOpenRoutines={onOpenRoutines}
        />
      </div>
    </header>
  );
}
