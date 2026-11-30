import type { JSX } from "react";
import type { LunarDayInfo } from "@shared/types";
import { formatMonthTitle } from "@shared/utils/dateUtils";
import { getLunarDays } from "@features/calendar";

interface LunarCalendarProps {
  selectedDate: Date;
  lunarData: Record<string, LunarDayInfo>;
  onSelectDate: (date: Date) => void;
}

export function LunarCalendar({ selectedDate, lunarData, onSelectDate }: LunarCalendarProps) {
  const year = selectedDate.getFullYear();
  const month = selectedDate.getMonth();
  const start = new Date(year, month, 1);
  const last = new Date(year, month + 1, 0);
  const totalDays = last.getDate();
  const startingDay = start.getDay();
  const today = new Date();
  const totalCells = Math.ceil((startingDay + totalDays) / 7) * 7;

  // Garante dados do mês visível (síncrono, do cache module-level)
  const pad = (n: number) => String(n).padStart(2, "0");
  const monthDates: string[] = [];
  for (let d = 1; d <= totalDays; d++) {
    monthDates.push(`${year}-${pad(month + 1)}-${pad(d)}`);
  }
  const cachedMonth = getLunarDays(monthDates);
  const merged = { ...cachedMonth, ...lunarData };

  const handlePrevMonth = () => {
    const prevDate = new Date(year, month - 1, 1);
    onSelectDate(prevDate);
  };

  const handleNextMonth = () => {
    const nextDate = new Date(year, month + 1, 1);
    onSelectDate(nextDate);
  };

  const cells: JSX.Element[] = [];
  for (let i = 0; i < totalCells; i++) {
    const dayNum = i - startingDay + 1;
    if (dayNum < 1 || dayNum > totalDays) {
      cells.push(<div key={`empty-${i}`} className="lunar-day empty" />);
      continue;
    }
    const iso = `${year}-${pad(month + 1)}-${pad(dayNum)}`;
    const data = merged[iso];
    const isSelected =
      dayNum === selectedDate.getDate() &&
      month === selectedDate.getMonth() &&
      year === selectedDate.getFullYear();
    const isToday =
      dayNum === today.getDate() &&
      month === today.getMonth() &&
      year === today.getFullYear();

    const illumLabel = data?.illumination != null ? `${Math.round(data.illumination)}%` : "–";
    const phaseLabel = data?.phaseLabel || data?.phase || "";
    const riseSetLabel = data?.moonrise || data?.moonset
      ? `↑ ${data?.moonrise || "—"} • ↓ ${data?.moonset || "—"}`
      : "—";
    const signSymbol =
      data?.signSymbol ||
      (data?.sign && data.sign.trim().split(" ")[0]) ||
      "·";
    const season = data?.seasonEvent ?? null;
    const seasonTitle = season ? `${season.label} • ${season.time}` : "";

    cells.push(
      <button
        key={`day-${i}`}
        className={`lunar-day ${isSelected ? "selected" : ""} ${isToday ? "today" : ""}`}
        onClick={() => onSelectDate(new Date(year, month, dayNum))}
        title={`${phaseLabel || "Fase lunar"}${illumLabel !== "–" ? ` • ${illumLabel}` : ""}${riseSetLabel !== "—" ? ` • ${riseSetLabel}` : ""}${season ? ` • ${seasonTitle}` : ""}`}
      >
        <div className="lunar-day-header">
          <span className="lunar-day-number">{dayNum}</span>
          {season && (
            <span className="lunar-season-emoji" aria-hidden="true">
              {season.emoji}
            </span>
          )}
        </div>
        <div className="lunar-emoji-row">
          <span className="lunar-phase-emoji">{data?.emoji || "🌑"}</span>
        </div>
        <div className="lunar-sign-row">
          <span className="lunar-sign-symbol">{signSymbol || "•"}</span>
        </div>
        <span className="lunar-day-tooltip">
          {phaseLabel || "Fase lunar"}
          {illumLabel !== "–" ? ` • ${illumLabel}` : ""}
          {` • ${riseSetLabel}`}
          {season ? ` • ${season.emoji} ${seasonTitle}` : ""}
        </span>
      </button>
    );
  }

  return (
    <div className="lunar-calendar">
      <div className="lunar-month-header">
        <button className="lunar-nav-btn lunar-prev" onClick={handlePrevMonth} title="Mês anterior">
          ‹
        </button>
        <div className="lunar-month-title">{formatMonthTitle(selectedDate)}</div>
        <button className="lunar-nav-btn lunar-next" onClick={handleNextMonth} title="Próximo mês">
          ›
        </button>
      </div>
      <div className="lunar-grid">{cells}</div>
    </div>
  );
}
