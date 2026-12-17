import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
} from "react";
import type { BacklogItem, CheckboxStyle, NoteBlock, Routine } from "@shared/types";
import { usePrincipalPhases } from "@features/calendar";
import type { MobileWeekLayout } from "@features/mobile/store";
import { emojiByStage, phaseLabels } from "@shared/constants";
import { NoteBlockComponent, CollapsibleNoteList, TimeBlockingView } from "~/components";
import { isLunationNote } from "@shared/utils/lunarUtils";
import { getSeasonEventForDate } from "@api/seasons";
import {
  formatDateForURL,
  formatWeekRangeLabelCompact,
  parseDateFromURL,
  shiftDateString,
  type UpcomingWindow,
} from "@shared/utils/dateUtils";

type TimeBlockingViewProps = ComponentProps<typeof TimeBlockingView>;

interface WeekSheetProps {
  isOpen: boolean;
  /**
   * Formato da semana: grade de horários (`time-blocking`, padrão) ou lista
   * de dias (`list`, a visualização semanal anterior).
   */
  layout: MobileWeekLayout;
  /** Alterna o formato sem fechar a folha (botão ao lado do calendário). */
  onToggleLayout: () => void;
  selectedDate: Date;
  upcoming: UpcomingWindow;
  /** Notas por dia da lista de dias (sem as prévias de rotina). */
  notesByDate: Record<string, NoteBlock[]>;
  /**
   * Notas por dia da grade de horários: inclui as prévias de rotina dos dias
   * ainda sem ocorrência materializada (mesmo mapa do Time blocking desktop).
   */
  blockNotesByDate?: Record<string, NoteBlock[]>;
  loading: boolean;
  showMoonPhase: boolean;
  weekFocusedNoteId: string | null;
  onNavigateToDate: (date: Date) => void;
  /**
   * Navega mantendo a folha aberta: o deslize horizontal anda dia a dia e as
   * setas do cabeçalho pulam a semana. `onNavigateToDate` fecha a folha e vai
   * ao dia (usado pelo "Ir para o dia" e pela lista de dias).
   */
  onNavigateDaysInWeek: (date: Date) => void;
  onWeekNoteFocused: () => void;
  onAddWeekNote: (
    dateStr: string,
    afterId?: string,
    isCheckbox?: boolean,
    initial?: {
      parentId?: string;
      text?: string;
      startTime?: string;
      endTime?: string;
      projectId?: string;
    },
  ) => Promise<string | null>;
  onUpdateWeekNote: (
    dateStr: string,
    noteId: string,
    updates: Partial<NoteBlock>,
  ) => void;
  onRemoveWeekNote: (dateStr: string, noteId: string) => void;
  onMoveWeekNoteToBacklog: (dateStr: string, noteId: string) => void;
  backlogItems: BacklogItem[];
  onOpenBacklogForDate: (dateStr: string) => void;
  onOpenCalendar: () => void;
  onClose: () => void;
  checkboxStyle?: CheckboxStyle;

  // Time blocking (grade de horários da semana)
  weekDates: string[];
  onGoToToday: () => void;
  onMoveWeekNoteSchedule?: TimeBlockingViewProps["onMoveNote"];
  onScheduleRoutine?: TimeBlockingViewProps["onScheduleRoutine"];
  onUpdateRoutineText?: TimeBlockingViewProps["onUpdateRoutineText"];
  onUpdateRoutine?: TimeBlockingViewProps["onUpdateRoutine"];
  onRemoveRoutine?: TimeBlockingViewProps["onRemoveRoutine"];
  onCreateSubtask?: TimeBlockingViewProps["onCreateSubtask"];
  onAddRoutine?: TimeBlockingViewProps["onAddRoutine"];
}

interface UpcomingSection {
  key: string;
  label: string;
  compact: boolean;
  dates: string[];
}

function formatDayLabel(dateStr: string): string {
  const date = parseDateFromURL(dateStr);
  const weekday = date
    .toLocaleDateString("pt-BR", { weekday: "short" })
    .replace(".", "")
    .slice(0, 3);
  return `${weekday}, ${date.getDate()}`;
}

interface DayHeading {
  label: string;
  dateLabel: string;
}

function formatDayHeading(
  dateStr: string,
  todayStr: string,
  tomorrowStr: string,
): DayHeading {
  const date = parseDateFromURL(dateStr);
  const weekday = date.toLocaleDateString("pt-BR", { weekday: "long" });
  const label =
    dateStr === todayStr
      ? "Hoje"
      : dateStr === tomorrowStr
        ? "Amanhã"
        : weekday.charAt(0).toUpperCase() + weekday.slice(1);
  const monthShort = date
    .toLocaleDateString("pt-BR", { month: "short" })
    .replace(".", "");
  return { label, dateLabel: `${date.getDate()} ${monthShort}` };
}

function formatMonthLabel(date: Date): string {
  return date.toLocaleDateString("pt-BR", { month: "long" });
}

function startOfDay(date: Date): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

function endOfDay(date: Date): Date {
  const d = new Date(date);
  d.setHours(23, 59, 59, 999);
  return d;
}

/**
 * Folha da semana no mobile. Duas visualizações da mesma semana:
 *
 * - **Time blocking** (padrão, aberta ao tocar na data): grade de horários com
 *   um dia por faixa — a segunda visualização da semana criada no desktop,
 *   adaptada para a largura do celular.
 * - **Lista**: a visualização semanal anterior (dias do mês em sequência), que
 *   ficou no ícone ao lado do botão do calendário.
 */
export function WeekSheet({
  isOpen,
  layout,
  onToggleLayout,
  selectedDate,
  upcoming,
  notesByDate,
  blockNotesByDate,
  loading,
  showMoonPhase,
  weekFocusedNoteId,
  onNavigateToDate,
  onNavigateDaysInWeek,
  onWeekNoteFocused,
  onAddWeekNote,
  onUpdateWeekNote,
  onRemoveWeekNote,
  onMoveWeekNoteToBacklog,
  backlogItems,
  onOpenBacklogForDate,
  onOpenCalendar,
  onClose,
  checkboxStyle = "minimal",
  weekDates,
  onGoToToday,
  onMoveWeekNoteSchedule,
  onScheduleRoutine,
  onUpdateRoutineText,
  onUpdateRoutine,
  onRemoveRoutine,
  onCreateSubtask,
  onAddRoutine,
}: WeekSheetProps) {
  const selectedDateStr = formatDateForURL(selectedDate);
  const todayStr = formatDateForURL(new Date());
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const tomorrowStr = formatDateForURL(tomorrow);

  const bodyRef = useRef<HTMLDivElement>(null);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    setNow(new Date());
  }, [isOpen, layout, selectedDateStr]);

  const principalPhases = usePrincipalPhases(
    startOfDay(parseDateFromURL(upcoming.allDates[0] ?? todayStr)),
    endOfDay(
      parseDateFromURL(
        upcoming.allDates[upcoming.allDates.length - 1] ?? todayStr,
      ),
    ),
    showMoonPhase,
  );

  const sections = useMemo<UpcomingSection[]>(() => {
    if (layout === "time-blocking") return [];
    const list: UpcomingSection[] = [];
    const firstDateStr = upcoming.currentDates[0] ?? todayStr;
    const currentDate = parseDateFromURL(firstDateStr);

    list.push({
      key: `current-${firstDateStr}`,
      label: formatMonthLabel(currentDate),
      compact: false,
      dates: upcoming.currentDates,
    });

    for (const month of upcoming.months) {
      list.push({
        key: month.key,
        label: formatMonthLabel(month.date),
        compact: true,
        dates: month.dates.filter(
          (date) =>
            (notesByDate[date]?.length ?? 0) > 0 ||
            Boolean(principalPhases[date]) ||
            Boolean(getSeasonEventForDate(date)),
        ),
      });
    }

    return list;
  }, [layout, upcoming, notesByDate, principalPhases, todayStr]);

  // Center on the selected day when the list sheet opens.
  useEffect(() => {
    if (!isOpen || layout !== "list") return;
    const el = bodyRef.current?.querySelector<HTMLElement>(
      `[data-day="${selectedDateStr}"]`,
    );
    el?.scrollIntoView({ block: "start" });
  }, [isOpen, layout, selectedDateStr]);

  /** Na grade, abrir a folha posiciona a rolagem no dia selecionado. */
  const weekBodyRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!isOpen || layout !== "time-blocking") return;
    const scroller = weekBodyRef.current?.querySelector<HTMLElement>(
      ".time-blocking-scroll",
    );
    const band = weekBodyRef.current?.querySelector<HTMLElement>(
      `[data-date="${selectedDateStr}"]`,
    );
    if (!scroller || !band) return;
    // Distância entre a faixa e o topo da rolagem (imune ao transform da folha).
    const delta =
      band.getBoundingClientRect().top - scroller.getBoundingClientRect().top;
    scroller.scrollTop = Math.max(0, scroller.scrollTop + delta - 4);
  }, [isOpen, layout, selectedDateStr]);

  const renderDay = (dateStr: string, compact: boolean) => {
    const notes = notesByDate[dateStr] ?? [];
    const date = parseDateFromURL(dateStr);
    const isToday = dateStr === todayStr;
    const isSelected = dateStr === selectedDateStr;
    const phase = showMoonPhase ? principalPhases[dateStr] : undefined;
    const season = getSeasonEventForDate(dateStr);
    const heading = formatDayHeading(dateStr, todayStr, tomorrowStr);

    return (
      <div
        className={`mobile-week-day${compact ? " compact" : ""}${isToday ? " is-today" : ""}${isSelected ? " is-selected" : ""}`}
        key={dateStr}
        data-day={dateStr}
      >
        <div className="mobile-week-day-header">
          <div className="mobile-week-day-heading">
            <span className="mobile-week-day-label">
              {heading.label}
              <span className="mobile-week-day-date">{heading.dateLabel}</span>
            </span>
            {phase && (
              <span
                className="mobile-week-day-moon"
                title={`${phaseLabels[phase.stage]}${phase.signName ? ` · ${phase.signName}` : ""}`}
              >
                <span aria-hidden>{emojiByStage[phase.stage]}</span>
                {phase.signSymbol && (
                  <span className="mobile-week-day-sign" aria-hidden>
                    {phase.signSymbol}
                  </span>
                )}
              </span>
            )}
            {season && (
              <span
                className="mobile-week-day-season"
                title={`${season.label} • ${season.time}`}
              >
                {season.emoji}
              </span>
            )}
          </div>
          <div className="mobile-week-day-actions">
            <button
              type="button"
              className="mobile-week-add"
              aria-label={`Adicionar tarefa em ${formatDayLabel(dateStr)}`}
              title="Adicionar tarefa"
              onClick={() => {
                void onAddWeekNote(dateStr, undefined, true);
              }}
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
            </button>
            {backlogItems.length > 0 && (
              <button
                type="button"
                className="mobile-week-backlog"
                aria-label={`Adicionar pendência em ${formatDayLabel(dateStr)}`}
                title="Adicionar das Pendências"
                onClick={() => onOpenBacklogForDate(dateStr)}
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="22 12 16 12 14 15 10 15 8 12 2 12" />
                  <path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z" />
                </svg>
              </button>
            )}
            <button
              type="button"
              className="mobile-week-go"
              aria-label={`Ir para ${formatDayLabel(dateStr)}`}
              title="Ir para o dia"
              onClick={() => onNavigateToDate(date)}
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polyline points="9 18 15 12 9 6" />
              </svg>
            </button>
          </div>
        </div>

        <div className="mobile-week-day-body">
          {notes.length === 0 ? (
            <p className="mobile-week-empty">Sem tarefas</p>
          ) : (
            <div className="mobile-week-day-card">
              <div className="mobile-week-note-list">
                <CollapsibleNoteList
                  notes={notes}
                  renderNote={(note, disclosure) => (
                    <NoteBlockComponent
                      note={note}
                      onUpdate={(updates) => onUpdateWeekNote(dateStr, note.id, updates)}
                      onAddAfter={(isCheckbox) => {
                        void onAddWeekNote(dateStr, note.id, isCheckbox);
                        return "";
                      }}
                      onAddChild={
                        note.isCheckbox && !note.parentId && !note.routineId
                          ? () => {
                              if (!disclosure.isExpanded) {
                                disclosure.onToggleExpanded();
                              }
                              if (disclosure.hasChildren) return;
                              void onAddWeekNote(dateStr, note.id, true, {
                                parentId: note.id,
                              });
                            }
                          : undefined
                      }
                      onRemove={() => onRemoveWeekNote(dateStr, note.id)}
                      onMoveToBacklog={() => onMoveWeekNoteToBacklog(dateStr, note.id)}
                      hasChildren={disclosure.hasChildren}
                      isExpanded={disclosure.isExpanded}
                      onToggleExpanded={disclosure.onToggleExpanded}
                      shouldFocus={weekFocusedNoteId === note.id}
                      onFocused={onWeekNoteFocused}
                      checkboxStyle={checkboxStyle}
                      isLunation={isLunationNote(note.id, dateStr)}
                    />
                  )}
                />
              </div>
            </div>
          )}
        </div>
      </div>
    );
  };

  const isTimeBlocking = layout === "time-blocking";
  const headerLabel = isTimeBlocking
    ? formatWeekRangeLabelCompact(weekDates)
    : "Próximos";

  // A grade precisa de "Hoje" quando o dia aberto não é hoje (a lista de dias
  // já oferece a data de hoje na sequência).
  const showGoToToday = isTimeBlocking
    ? selectedDateStr !== formatDateForURL(now)
    : true;

  const handleGoToToday = useCallback(() => {
    onGoToToday();
  }, [onGoToToday]);

  /**
   * Navegação por dia na grade: o deslize horizontal anda ±1 dia e as setas do
   * cabeçalho pulam a semana (±7). Nos dois casos a folha continua aberta —
   * fechar era o efeito de `onNavigateToDate`, que existe para o "Ir para o
   * dia" e para a lista de dias.
   */
  const navigateByDays = useCallback(
    (days: number) => {
      onNavigateDaysInWeek(parseDateFromURL(shiftDateString(selectedDateStr, days)));
    },
    [onNavigateDaysInWeek, selectedDateStr],
  );

  const navigateWeek = useCallback(
    (direction: -1 | 1) => navigateByDays(7 * direction),
    [navigateByDays],
  );

  const navigateDay = useCallback(
    (direction: -1 | 1) => navigateByDays(direction),
    [navigateByDays],
  );

  const timeBlockingContent: ReactNode = (
    <TimeBlockingView
      variant="day"
      showToolbar={false}
      weekDates={weekDates}
      selectedDateStr={selectedDateStr}
      notesByDate={blockNotesByDate ?? notesByDate}
      dayNotesByDate={notesByDate}
      loading={loading}
      onSelectDate={onNavigateToDate}
      onNavigateWeek={navigateWeek}
      onNavigateDays={navigateDay}
      onGoToToday={handleGoToToday}
      onUpdateNote={onUpdateWeekNote}
      onAddNote={(dateStr, initial) => {
        void onAddWeekNote(dateStr, undefined, true, initial);
      }}
      onMoveNote={onMoveWeekNoteSchedule ?? (() => {})}
      onRemoveNote={onRemoveWeekNote}
      onScheduleRoutine={onScheduleRoutine}
      onUpdateRoutineText={onUpdateRoutineText}
      onUpdateRoutine={onUpdateRoutine}
      onRemoveRoutine={onRemoveRoutine}
      onCreateSubtask={onCreateSubtask}
      onAddRoutine={onAddRoutine}
    />
  );

  return (
    <section
      className={`mobile-week-sheet${isTimeBlocking ? " mobile-week-sheet--grid" : ""}`}
      aria-label={isTimeBlocking ? "Semana em time blocking" : "Próximos dias"}
      aria-hidden={!isOpen}
      inert={!isOpen}
      data-week-layout={layout}
    >
      <div className="mobile-week-sheet-header">
        <div className="mobile-week-sheet-title">
          {isTimeBlocking && (
            <button
              type="button"
              className="mobile-week-nav"
              aria-label="Semana anterior"
              title="Semana anterior"
              onClick={() => navigateWeek(-1)}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polyline points="15 18 9 12 15 6" />
              </svg>
            </button>
          )}
          <h3>{headerLabel}</h3>
          {isTimeBlocking && (
            <button
              type="button"
              className="mobile-week-nav"
              aria-label="Próxima semana"
              title="Próxima semana"
              onClick={() => navigateWeek(1)}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polyline points="9 18 15 12 9 6" />
              </svg>
            </button>
          )}
        </div>
        <div className="mobile-week-sheet-actions">
          {showGoToToday && (
            <button
              type="button"
              className="mobile-calendar-today"
              aria-label="Voltar para hoje"
              onClick={handleGoToToday}
            >
              Hoje
            </button>
          )}
          <button
            type="button"
            className="mobile-topbar-icon mobile-week-layout-toggle"
            aria-label={
              isTimeBlocking
                ? "Ver a semana em lista"
                : "Ver a semana em grade de horários"
            }
            aria-pressed={!isTimeBlocking}
            title={
              isTimeBlocking
                ? "Ver a semana em lista"
                : "Ver a semana em grade de horários"
            }
            onClick={onToggleLayout}
          >
            {isTimeBlocking ? (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="8" y1="6" x2="21" y2="6" />
                <line x1="8" y1="12" x2="21" y2="12" />
                <line x1="8" y1="18" x2="21" y2="18" />
                <line x1="3" y1="6" x2="3.01" y2="6" />
                <line x1="3" y1="12" x2="3.01" y2="12" />
                <line x1="3" y1="18" x2="3.01" y2="18" />
              </svg>
            ) : (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="4" width="18" height="17" rx="2" />
                <line x1="3" y1="9" x2="21" y2="9" />
                <line x1="8" y1="2" x2="8" y2="5" />
                <line x1="16" y1="2" x2="16" y2="5" />
                <line x1="7" y1="13" x2="11" y2="13" />
                <line x1="13" y1="13" x2="17" y2="13" />
                <line x1="7" y1="17" x2="11" y2="17" />
              </svg>
            )}
          </button>
          <button
            type="button"
            className="mobile-topbar-icon"
            aria-label="Abrir calendário"
            title="Abrir calendário"
            onClick={onOpenCalendar}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="4" width="18" height="18" rx="2" />
              <line x1="16" y1="2" x2="16" y2="6" />
              <line x1="8" y1="2" x2="8" y2="6" />
              <line x1="3" y1="10" x2="21" y2="10" />
            </svg>
          </button>
          <button
            type="button"
            className="mobile-topbar-icon"
            aria-label="Fechar"
            onClick={onClose}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>
      </div>

      {isTimeBlocking ? (
        <div className="mobile-week-sheet-body mobile-week-sheet-body--grid" ref={weekBodyRef}>
          {timeBlockingContent}
        </div>
      ) : (
        <div className="mobile-week-sheet-body" ref={bodyRef}>
          {loading && <p className="mobile-week-status">Carregando…</p>}
          {sections.map((section) => (
            <section
              className={`mobile-week-month${section.compact ? " compact" : ""}`}
              key={section.key}
            >
              {section.compact && (
                <h4 className="mobile-week-month-title">{section.label}</h4>
              )}
              {section.dates.length === 0 ? (
                <p className="mobile-week-month-empty">Sem tarefas</p>
              ) : (
                section.dates.map((dateStr) => renderDay(dateStr, section.compact))
              )}
            </section>
          ))}
        </div>
      )}
    </section>
  );
}
