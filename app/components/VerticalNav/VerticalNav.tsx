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
}

export function VerticalNav({
    activeTab,
    onTabChange,
    currentTime,
    searchQuery,
    onSearchChange,
    onOpenRoutines,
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
            <div className="vertical-nav-header">
                <UserMenu
                    variant="nav"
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
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <rect x="3" y="3" width="7" height="9" rx="2" />
                        <rect x="14" y="3" width="7" height="5" rx="2" />
                        <rect x="14" y="12" width="7" height="9" rx="2" />
                        <rect x="3" y="16" width="7" height="5" rx="2" />
                    </svg>
                </Link>
            </div>

            {/* Painel v2: mesma central diária com superfícies de vidro e cards padronizados. */}
            <div className="vertical-nav-panel-link">
                <Link
                    className="vertical-nav-btn"
                    to="/painel-v2"
                    title="Painel v2"
                    aria-label="Painel v2"
                >
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="m12 3 8 4.5-8 4.5-8-4.5z" />
                        <path d="m4 12 8 4.5 8-4.5" />
                        <path d="m4 16.5 8 4.5 8-4.5" />
                    </svg>
                </Link>
            </div>

            <div className="vertical-nav-search relative" ref={searchMenuRef}>
                <button
                    type="button"
                    className={`vertical-nav-btn ${searchMenuOpen ? "active" : ""}`}
                    title="Pesquisar"
                    aria-label="Pesquisar"
                    onClick={() => setSearchMenuOpen((o) => !o)}
                    aria-expanded={searchMenuOpen}
                    aria-controls="vertical-search-panel"
                >
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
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
                    type="button"
                    className={`vertical-nav-tab ${activeTab === "pages" ? "active" : ""}`}
                    onClick={() => onTabChange("pages")}
                    title="Páginas"
                    aria-pressed={activeTab === "pages"}
                >
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                        <path d="M14 2v4a2 2 0 0 0 2 2h4" />
                        <path d="M8 13h8" />
                        <path d="M8 17h5" />
                    </svg>
                </button>
                <button
                    type="button"
                    className={`vertical-nav-tab ${activeTab === "projects" ? "active" : ""}`}
                    onClick={() => onTabChange("projects")}
                    title="Projetos"
                    aria-pressed={activeTab === "projects"}
                >
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M3 7.5A2.5 2.5 0 0 1 5.5 5h3.2a2 2 0 0 1 1.5.7L11.6 7h6.9A2.5 2.5 0 0 1 21 9.5v7A2.5 2.5 0 0 1 18.5 19h-13A2.5 2.5 0 0 1 3 16.5z" />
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
