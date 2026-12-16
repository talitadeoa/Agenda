import { useEffect, useRef, useState } from "react";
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

interface VerticalNavProps {
    activeTab: AgendaTab | null;
    onTabChange: (tab: AgendaTab) => void;
    currentTime: Date;
    searchQuery: string;
    onSearchChange: (query: string) => void;
    onOpenRoutines?: () => void;
    onOpenMetas?: () => void;
}

export function VerticalNav({
    activeTab,
    onTabChange,
    currentTime,
    searchQuery,
    onSearchChange,
    onOpenRoutines,
    onOpenMetas,
}: VerticalNavProps) {
    const { showMoonPhase } = useTheme();
    const moonPhase = useMoonPhase(currentTime, showMoonPhase);
    const {
        primaryView,
        setPrimaryView: onPrimaryViewChange,
        calendarRange,
        setCalendarRange: onCalendarRangeChange,
    } = useUiSettings();
    const [searchMenuOpen, setSearchMenuOpen] = useState(false);
    const searchMenuRef = useRef<HTMLDivElement | null>(null);
    const formattedDate = formatDateTime(currentTime);
    const [dateLabel, timeLabel, period] = formattedDate.split(" ");
    const activeViewMode =
        activeTab === "calendar" ? resolveActiveMode(primaryView, calendarRange) : null;
    const handleViewModeChange = (mode: AgendaViewMode) => {
        const selection = selectionForMode(mode);
        onPrimaryViewChange(selection.primaryView);
        if (selection.calendarRange) onCalendarRangeChange(selection.calendarRange);
        if (activeTab !== "calendar") onTabChange("calendar");
    };

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (searchMenuRef.current && !searchMenuRef.current.contains(event.target as Node)) {
                setSearchMenuOpen(false);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    return (
        <nav className="vertical-nav">
            {/* Conta: perfil, rotinas e temas */}
            <div className="vertical-nav-header mb-4">
                <UserMenu
                    variant="nav"
                    onOpenMetas={onOpenMetas}
                    onOpenRoutines={onOpenRoutines}
                />
            </div>

            {/* Visão geral do agora; destino de navegação, não uma aba da agenda. */}
            <div className="vertical-nav-panel-link">
                <Link
                    className="vertical-nav-btn"
                    to="/painel"
                    title="Painel"
                    aria-label="Painel"
                >
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <rect x="3" y="3" width="7" height="9" rx="1.5" />
                        <rect x="14" y="3" width="7" height="5" rx="1.5" />
                        <rect x="14" y="12" width="7" height="9" rx="1.5" />
                        <rect x="3" y="16" width="7" height="5" rx="1.5" />
                    </svg>
                </Link>
            </div>

            <div className="vertical-nav-search relative mb-2" ref={searchMenuRef}>
                <button
                    className={`vertical-nav-btn ${searchMenuOpen ? "active" : ""}`}
                    title="Pesquisar"
                    onClick={() => setSearchMenuOpen((o) => !o)}
                    aria-expanded={searchMenuOpen}
                    aria-controls="vertical-search-panel"
                >
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <circle cx="11" cy="11" r="7" />
                        <line x1="16.65" y1="16.65" x2="21" y2="21" />
                    </svg>
                </button>
                {searchMenuOpen && (
                    <div id="vertical-search-panel" className="vertical-nav-search-panel">
                        <input
                            type="text"
                            className="vertical-nav-search-input"
                            placeholder="Pesquisar..."
                            value={searchQuery}
                            onChange={(e) => onSearchChange(e.target.value)}
                            autoFocus
                        />
                    </div>
                )}
            </div>

            {/* Tab navigation */}
            <div className="vertical-nav-tabs">
                <AgendaViewSwitcher
                    variant="nav"
                    activeMode={activeViewMode}
                    onChange={handleViewModeChange}
                />
                <button
                    className={`vertical-nav-tab ${activeTab === "pages" ? "active" : ""}`}
                    onClick={() => onTabChange("pages")}
                    title="Páginas"
                    aria-pressed={activeTab === "pages"}
                >
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                        <polyline points="14 2 14 8 20 8" />
                        <line x1="16" y1="13" x2="8" y2="13" />
                        <line x1="16" y1="17" x2="8" y2="17" />
                        <polyline points="10 9 9 9 8 9" />
                    </svg>
                </button>
                <button
                    className={`vertical-nav-tab ${activeTab === "projects" ? "active" : ""}`}
                    onClick={() => onTabChange("projects")}
                    title="Projetos"
                    aria-pressed={activeTab === "projects"}
                >
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="12" cy="12" r="9" />
                        <path d="M12 3a9 9 0 0 1 0 18" fill="currentColor" stroke="none" opacity="0.35" />
                    </svg>
                </button>
            </div>

            {/* Spacer */}
            <div className="flex-1" />

            {/* Time display (rodapé) */}
            <div className="vertical-nav-datetime" aria-label={`Data ${dateLabel} hora ${timeLabel}${period ? ` ${period}` : ""}`}>
                <span className="vertical-nav-date text-xs font-semibold uppercase tracking-wider text-theme-text-secondary">{dateLabel}</span>
                <span className="vertical-nav-time text-lg font-bold text-theme-text-primary">{timeLabel}{period ? ` ${period}` : ""}</span>
                {showMoonPhase && moonPhase && (
                    <span className="vertical-nav-moon" aria-label={moonPhase.label}>
                        {moonPhase.emoji}
                        <span className="moon-tooltip">
                            {moonPhase.label}
                            {moonPhase.signSymbol && (
                                <span className="moon-tooltip-sign">{moonPhase.signSymbol}</span>
                            )}
                        </span>
                    </span>
                )}
            </div>
        </nav>
    );
}
