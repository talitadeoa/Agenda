import { formatWeekRangeLabelCompact } from "@shared/utils/dateUtils";
import { PanelSection } from "./PanelSection";
import type { PanelWeekDay } from "./panelViewModel";

interface PanelWeekCalendarProps {
  days: PanelWeekDay[];
  selectedDateStr: string;
  todayStr: string;
  onSelectDate: (dateStr: string) => void;
  onShiftWeek: (weeks: number) => void;
  onGoToday: () => void;
  /** Abre o calendário na agenda (no mobile, a semana no time blocking). */
  onOpenWeek: () => void;
}

export function PanelWeekCalendar({
  days,
  selectedDateStr,
  todayStr,
  onSelectDate,
  onShiftWeek,
  onGoToday,
  onOpenWeek,
}: PanelWeekCalendarProps) {
  const rangeLabel = formatWeekRangeLabelCompact(days.map((day) => day.date));
  const isViewingToday = selectedDateStr === todayStr;

  return (
    <PanelSection
      title="Calendário"
      meta={rangeLabel}
      className="panel-card panel-calendar-section"
      onTitleClick={onOpenWeek}
      titleClickLabel="Abrir calendário"
      showTitleArrow={false}
      action={
        !isViewingToday ? (
          <button
            type="button"
            className="panel-text-btn"
            onClick={onGoToday}
            title="Voltar para hoje"
          >
            Hoje
          </button>
        ) : undefined
      }
    >
      <div className="panel-week-nav">
        <button
          type="button"
          className="panel-week-nav-btn"
          onClick={() => onShiftWeek(-1)}
          aria-label="Semana anterior"
          title="Semana anterior"
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <polyline points="15 18 9 12 15 6" />
          </svg>
        </button>

        <span className="panel-week-nav-label" aria-hidden="true">
          {rangeLabel}
        </span>

        <div className="panel-week-days" role="group" aria-label="Dias da semana">
          {days.map((day) => (
            <button
              key={day.date}
              type="button"
              className="panel-week-day"
              data-today={day.isToday ? "true" : "false"}
              data-selected={day.isSelected ? "true" : "false"}
              aria-pressed={day.isSelected}
              aria-current={day.isToday ? "date" : undefined}
              aria-label={`${day.weekdayShort}, dia ${day.dayNumber}${day.isToday ? " (hoje)" : ""}`}
              title={
                day.isToday
                  ? `${day.weekdayShort}, ${day.dayNumber} — hoje`
                  : `${day.weekdayShort}, ${day.dayNumber}`
              }
              onClick={() => onSelectDate(day.date)}
            >
              <span className="panel-week-day-name">{day.weekdayShort}</span>
              <span className="panel-week-day-number">{day.dayNumber}</span>
            </button>
          ))}
        </div>

        <button
          type="button"
          className="panel-week-nav-btn"
          onClick={() => onShiftWeek(1)}
          aria-label="Próxima semana"
          title="Próxima semana"
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <polyline points="9 6 15 12 9 18" />
          </svg>
        </button>
      </div>
    </PanelSection>
  );
}
