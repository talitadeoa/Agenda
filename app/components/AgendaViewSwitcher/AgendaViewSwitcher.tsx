import type { JSX } from "react";
import {
  AGENDA_VIEW_MODES,
  AGENDA_VIEW_MODE_LABELS,
  type AgendaViewMode,
} from "./mode";

export interface AgendaViewSwitcherProps {
  activeMode: AgendaViewMode | null;
  onChange: (mode: AgendaViewMode) => void;
  variant?: "header" | "nav";
}

function DayIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <line x1="9" y1="4" x2="9" y2="20" />
      <line x1="12" y1="9" x2="18" y2="9" />
      <line x1="12" y1="13" x2="18" y2="13" />
      <line x1="12" y1="17" x2="15" y2="17" />
    </svg>
  );
}

function WeekIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <line x1="3" y1="9" x2="21" y2="9" />
      <line x1="7" y1="13" x2="7" y2="16" />
      <line x1="12" y1="13" x2="12" y2="16" />
      <line x1="17" y1="13" x2="17" y2="16" />
    </svg>
  );
}

function MonthIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <line x1="16" y1="2" x2="16" y2="6" />
      <line x1="8" y1="2" x2="8" y2="6" />
      <line x1="3" y1="10" x2="21" y2="10" />
    </svg>
  );
}

const MODE_ICONS: Record<AgendaViewMode, () => JSX.Element> = {
  day: DayIcon,
  week: WeekIcon,
  month: MonthIcon,
};

export function AgendaViewSwitcher({
  activeMode,
  onChange,
  variant = "header",
}: AgendaViewSwitcherProps) {
  return (
    <div
      className={`agenda-view-switcher agenda-view-switcher--${variant}`}
      role="group"
      aria-label="Escala da agenda"
    >
      {AGENDA_VIEW_MODES.map((mode) => {
        const Icon = MODE_ICONS[mode];
        const label = AGENDA_VIEW_MODE_LABELS[mode];
        const isActive = mode === activeMode;

        return (
          <button
            key={mode}
            type="button"
            className={`agenda-view-switcher-btn ${isActive ? "active" : ""}`}
            onClick={() => onChange(mode)}
            aria-pressed={isActive}
            title={`${label}${isActive ? " (ativo)" : ""}`}
          >
            <span className="agenda-view-switcher-icon">
              <Icon />
            </span>
            <span className="agenda-view-switcher-label">{label}</span>
          </button>
        );
      })}
    </div>
  );
}
