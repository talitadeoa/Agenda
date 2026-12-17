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

function CalendarFrame() {
  return (
    <>
      <rect x="3" y="4" width="18" height="17" rx="3" />
      <path d="M3 9h18" />
      <path d="M8 2.5v3" />
      <path d="M16 2.5v3" />
    </>
  );
}

function DayIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <CalendarFrame />
      <circle cx="12" cy="14.7" r="2.2" fill="currentColor" stroke="none" />
    </svg>
  );
}

function WeekIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <CalendarFrame />
      <path d="M8 12.5v4.4" />
      <path d="M12 12.5v4.4" />
      <path d="M16 12.5v4.4" />
    </svg>
  );
}

function MonthIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <CalendarFrame />
      <circle cx="7.5" cy="12.9" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12.9" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="16.5" cy="12.9" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="7.5" cy="16.8" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="12" cy="16.8" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="16.5" cy="16.8" r="1.2" fill="currentColor" stroke="none" />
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
