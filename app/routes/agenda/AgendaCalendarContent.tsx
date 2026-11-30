import type { LunarDayInfo } from "@shared/types";
import { Calendar, LunarCalendar, MoonModeToggle } from "~/components";
import { useTheme } from "@features/settings";

interface AgendaCalendarContentProps {
  calendarMode: "classic" | "lunar";
  onCalendarModeChange: (mode: "classic" | "lunar") => void;
  selectedDate: Date;
  onSelectDate: (date: Date) => void;
  dateHasNotes: (date: Date) => boolean;
  lunarData: Record<string, LunarDayInfo>;
}

export function AgendaCalendarContent({
  calendarMode,
  onCalendarModeChange,
  selectedDate,
  onSelectDate,
  dateHasNotes,
  lunarData,
}: AgendaCalendarContentProps) {
  const { showMoonPhase } = useTheme();
  const isLunar = showMoonPhase && calendarMode === "lunar";
  const toggleLunarMode = () =>
    onCalendarModeChange(calendarMode === "lunar" ? "classic" : "lunar");

  return (
    <>
      {!isLunar ? (
        <Calendar
          selectedDate={selectedDate}
          onSelectDate={onSelectDate}
          dateHasNotes={dateHasNotes}
          modeToggle={
            showMoonPhase ? (
              <MoonModeToggle
                isLunar={calendarMode === "lunar"}
                onToggle={toggleLunarMode}
              />
            ) : undefined
          }
        />
      ) : (
        <>
          {showMoonPhase && (
            <div className="calendar-mode-toggle">
              <MoonModeToggle
                isLunar={calendarMode === "lunar"}
                onToggle={toggleLunarMode}
              />
            </div>
          )}
          <LunarCalendar
            selectedDate={selectedDate}
            lunarData={lunarData}
            onSelectDate={onSelectDate}
          />
        </>
      )}
    </>
  );
}
