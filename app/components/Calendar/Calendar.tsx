import type { ReactNode } from "react";
import { emojiByStage, phaseLabels, MONTH_LABELS_UPPER } from "@shared/constants";
import { formatDateForURL, isSameCalendarDay } from "@shared/utils/dateUtils";
import { useTheme } from "@features/settings";
import { usePrincipalPhases } from "@features/calendar";
import { getSeasonEventForDate } from "@api/seasons";

interface CalendarProps {
  selectedDate: Date;
  onSelectDate: (date: Date) => void;
  dateHasNotes: (date: Date) => boolean;
  showTodayButton?: boolean;
  modeToggle?: ReactNode;
}

export function Calendar({ selectedDate, onSelectDate, dateHasNotes, showTodayButton = true, modeToggle }: CalendarProps) {
  const { showMoonPhase } = useTheme();

  const startOfWeek = (date: Date) => {
    const d = new Date(date);
    const day = d.getDay(); // 0 = Sunday
    d.setDate(d.getDate() - day);
    d.setHours(12, 0, 0, 0); // stabilize against TZ drift
    return d;
  };

  const addDays = (date: Date, days: number) => {
    const d = new Date(date);
    d.setDate(d.getDate() + days);
    d.setHours(12, 0, 0, 0);
    return d;
  };

  const weeksBefore = 4;
  const totalWeeks = 14; // 98 days window

  const start = startOfWeek(selectedDate);
  start.setDate(start.getDate() - weeksBefore * 7);

  const days: Date[] = [];
  for (let i = 0; i < totalWeeks * 7; i++) {
    days.push(addDays(start, i));
  }

  const principalPhases = usePrincipalPhases(
    days[0],
    days[days.length - 1],
    showMoonPhase,
  );

  const today = new Date();
  const isToday = isSameCalendarDay(selectedDate, today);
  const showToday = showTodayButton && !isToday;
  const hasToolbar = Boolean(modeToggle) || showToday;

  const handleTodayClick = () => {
    onSelectDate(new Date());
  };

  return (
    <div className="flex flex-col h-full p-4">
      {hasToolbar && (
        <div className="calendar-classic-toolbar">
          {showToday && (
            <button className="btn btn-primary calendar-classic-today-btn" onClick={handleTodayClick} title="Ir para hoje">
              Hoje
            </button>
          )}
          {modeToggle}
        </div>
      )}
      <div className="calendar-grid rolling-grid">
        {days.map((day, idx) => {
          const isTodayDate = isSameCalendarDay(day, today);
          const isSelected = isSameCalendarDay(day, selectedDate);
          const hasNotes = dateHasNotes(day);

          const prevDay = idx > 0 ? days[idx - 1] : null;
          const isFirstOfMonth = prevDay ? day.getMonth() !== prevDay.getMonth() : true;
          const isYearBoundary = prevDay ? day.getFullYear() !== prevDay.getFullYear() : false;
          const moonPhase = showMoonPhase
            ? principalPhases[formatDateForURL(day)]
            : undefined;
          const season = getSeasonEventForDate(formatDateForURL(day));

          return (
            <div key={idx} className={`day-wrapper ${isYearBoundary ? "year-boundary" : ""}`}>
              {isFirstOfMonth && <span className="month-chip">{MONTH_LABELS_UPPER[day.getMonth()]}</span>}
              {isYearBoundary && (
                <span className="year-chip-vertical">
                  {String(day.getFullYear())
                    .split("")
                    .map((digit, i) => (
                      <span key={i}>{digit}</span>
                    ))}
                </span>
              )}
              <button
                className={`day-cell ${isTodayDate ? "today" : ""} ${isSelected && !isTodayDate ? "selected" : ""} ${hasNotes ? "has-notes" : ""}`}
                onClick={() => onSelectDate(day)}
              >
                {day.getDate()}
                {season && (
                  <span className="day-season" title={`${season.label} • ${season.time}`}>
                    {season.emoji}
                  </span>
                )}
                {moonPhase && (
                  <>
                    <span className="day-moon" aria-hidden>
                      {emojiByStage[moonPhase.stage]}
                    </span>
                    {moonPhase.signSymbol && (
                      <span className="day-moon-sign" aria-hidden>
                        {moonPhase.signSymbol}
                      </span>
                    )}
                    <span className="day-moon-tooltip" role="tooltip">
                      {phaseLabels[moonPhase.stage]}
                      {moonPhase.signSymbol && ` · ${moonPhase.signSymbol}`}
                      {moonPhase.signName && ` ${moonPhase.signName}`}
                    </span>
                  </>
                )}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
