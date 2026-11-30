import type { CheckboxStyle, LunarDayInfo, NoteBlock } from "@shared/types";
import { formatDateForURL, parseDateFromURL } from "@shared/utils/dateUtils";
import { isLunationNote } from "@shared/utils/lunarUtils";
import { getSeasonEventForDate } from "@api/seasons";
import { WEEKDAY_LABELS_SHORT } from "@shared/constants";
import { NoteBlockComponent } from "../NoteBlock";
import { CollapsibleNoteList } from "../CollapsibleNoteList";

interface CalendarWeekViewProps {
  weekDates: string[];
  selectedDateStr: string;
  notesByDate: Record<string, NoteBlock[]>;
  loading: boolean;
  onSelectDate: (date: Date) => void;
  onAddNote: (
    dateStr: string,
    afterId?: string,
    isCheckbox?: boolean,
    initial?: { parentId?: string },
  ) => Promise<string | null>;
  onUpdateNote: (
    dateStr: string,
    noteId: string,
    updates: Partial<NoteBlock>,
  ) => void;
  onRemoveNote: (dateStr: string, noteId: string) => void;
  onMoveToBacklog: (dateStr: string, noteId: string) => void;
  onEditSchedule?: (note: NoteBlock, dateStr?: string) => void;
  focusedNoteId: string | null;
  onFocused: () => void;
  checkboxStyle: CheckboxStyle;
  showMoonPhase?: boolean;
  lunarData?: Record<string, LunarDayInfo>;
}

function isPrincipalLunarPhase(phaseLabel?: string | null): boolean {
  if (!phaseLabel) return false;
  const label = phaseLabel.toLowerCase();
  return (
    label.includes("lua nova") ||
    label.includes("lua cheia") ||
    label.includes("quarto crescente") ||
    label.includes("quarto minguante")
  );
}

export function CalendarWeekView({
  weekDates,
  selectedDateStr,
  notesByDate,
  loading,
  onSelectDate,
  onAddNote,
  onUpdateNote,
  onRemoveNote,
  onMoveToBacklog,
  onEditSchedule,
  focusedNoteId,
  onFocused,
  checkboxStyle,
  showMoonPhase = false,
  lunarData = {},
}: CalendarWeekViewProps) {
  const todayStr = formatDateForURL(new Date());

  const principalDayIndex = showMoonPhase
    ? weekDates.findIndex((dateStr) => {
        const lunarInfo = lunarData[dateStr];
        return isPrincipalLunarPhase(lunarInfo?.phaseLabel);
      })
    : -1;

  return (
    <div className="calendar-week-grid">
      {weekDates.map((dateStr, idx) => {
        const date = parseDateFromURL(dateStr);
        const isToday = dateStr === todayStr;
        const isSelected = dateStr === selectedDateStr;
        const notes = notesByDate[dateStr] ?? [];
        const lunarInfo = lunarData[dateStr];
        const showLunar = principalDayIndex === idx && Boolean(lunarInfo?.emoji);
        const season = getSeasonEventForDate(dateStr);

        return (
          <div
            key={dateStr}
            className={`calendar-week-column ${isToday ? "today" : ""} ${isSelected ? "selected" : ""}`}
          >
            <div
              className="calendar-week-column-header"
              onClick={() => onSelectDate(date)}
            >
              <button
                type="button"
                className="calendar-week-day"
                onClick={(event) => {
                  event.stopPropagation();
                  onSelectDate(date);
                }}
                title={`Selecionar ${date.getDate()}`}
              >
                <span className="calendar-week-day-name">{WEEKDAY_LABELS_SHORT[date.getDay()]}</span>
                <span className="calendar-week-day-number">{date.getDate()}</span>
                {season && (
                  <span
                    className="calendar-week-day-season"
                    title={`${season.label} • ${season.time}`}
                  >
                    {season.emoji}
                  </span>
                )}
                {showLunar && (
                  <span className="calendar-week-day-moon" title={lunarInfo?.phaseLabel ?? undefined}>
                    {lunarInfo?.emoji}
                    {lunarInfo?.signSymbol ? ` ${lunarInfo.signSymbol}` : ""}
                  </span>
                )}
              </button>
              <button
                type="button"
                className="calendar-week-column-add"
                title="Adicionar tarefa"
                aria-label={`Adicionar tarefa em ${date.getDate()}`}
                onClick={(event) => {
                  event.stopPropagation();
                  void onAddNote(dateStr, undefined, true);
                }}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="12" y1="5" x2="12" y2="19" />
                  <line x1="5" y1="12" x2="19" y2="12" />
                </svg>
              </button>
            </div>

            <div
              className="calendar-week-column-body"
              onClick={(e) => {
                if (e.target === e.currentTarget) {
                  onSelectDate(date);
                }
              }}
            >
              {notes.length === 0 ? (
                <p className="calendar-week-column-empty">
                  {loading ? "Carregando…" : "Sem notas"}
                </p>
              ) : (
                <div className="calendar-week-column-notes">
                  <CollapsibleNoteList
                    notes={notes}
                    renderNote={(note, disclosure) => (
                      <NoteBlockComponent
                        note={note}
                        onUpdate={(updates) => onUpdateNote(dateStr, note.id, updates)}
                        onAddAfter={(isCheckbox) => {
                          void onAddNote(dateStr, note.id, isCheckbox);
                          return "";
                        }}
                        onAddChild={
                          note.isCheckbox && !note.parentId && !note.routineId
                            ? () => {
                                if (!disclosure.isExpanded) {
                                  disclosure.onToggleExpanded();
                                }
                                if (disclosure.hasChildren) return;
                                void onAddNote(dateStr, note.id, true, {
                                  parentId: note.id,
                                });
                              }
                            : undefined
                        }
                        onRemove={() => onRemoveNote(dateStr, note.id)}
                        onMoveToBacklog={() => onMoveToBacklog(dateStr, note.id)}
                        onEditSchedule={
                          onEditSchedule
                            ? () => onEditSchedule(note, dateStr)
                            : undefined
                        }
                        hasChildren={disclosure.hasChildren}
                        isExpanded={disclosure.isExpanded}
                        onToggleExpanded={disclosure.onToggleExpanded}
                        shouldFocus={focusedNoteId === note.id}
                        onFocused={onFocused}
                        checkboxStyle={checkboxStyle}
                        isLunation={isLunationNote(note.id, dateStr)}
                      />
                    )}
                  />
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
