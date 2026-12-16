import { useState } from "react";
import type { Routine, RoutineWeekdayTime } from "@shared/types";
import { describeRoutine } from "@features/routines/domain/routineDescription";
import {
  applyRoutineScheduleChange,
  hasRoutineWeekdayTimes,
  resolveRoutineEndChange,
  resolveRoutineStartChange,
  routineSchedule,
  routineWeekdaySchedule,
} from "@features/routines/domain/routineSchedule";
import { useTheme } from "@features/settings";
import { useProjects } from "@features/projects";
import { WEEKDAY_LABELS_SHORT } from "@shared/constants";
import { LunarPhaseSelector } from "~/components/LunarPhaseSelector";

const MONTH_DAYS = Array.from({ length: 31 }, (_, i) => i + 1);
const WEEK_INTERVAL_MIN = 1;
const WEEK_INTERVAL_MAX = 100;

const TYPE_OPTIONS: { value: Routine["type"]; label: string }[] = [
  { value: "weekly", label: "Semanal" },
  { value: "monthly", label: "Mensal" },
  { value: "lunar", label: "Lunar 🌙" },
];

const normalizeWeekInterval = (value: number) =>
  Math.min(WEEK_INTERVAL_MAX, Math.max(WEEK_INTERVAL_MIN, value));

interface RoutineEditorProps {
  routine: Routine;
  onChange: (updates: Partial<Routine>) => void;
  /**
   * Mostra a seção de horário. No menu de rotinas ela é opcional; no diálogo do
   * Time blocking o horário vem do slot clicado, então a seção é omitida.
   */
  showSchedule?: boolean;
}

export function RoutineEditor({
  routine,
  onChange,
  showSchedule = true,
}: RoutineEditorProps) {
  const { showMoonPhase } = useTheme();
  const { projects } = useProjects();
  const projectOptions = projects.filter((project) => !project.archived);

  /**
   * "Horário por dia" ligado sem nenhum horário definido ainda não deixa
   * rastro nos dados (mapa vazio = horário único), então a preferência de UI
   * vive aqui até o primeiro horário de um dia ser preenchido.
   */
  const [perDayPreference, setPerDayPreference] = useState<boolean | null>(null);

  // Mesma regra do menu de rotinas: sem a lua habilitada, a opção nem aparece.
  const typeOptions = showMoonPhase
    ? TYPE_OPTIONS
    : TYPE_OPTIONS.filter((option) => option.value !== "lunar");

  // "daily" é legado: semanal com todos os dias marcados cobre o mesmo caso.
  const displayType: Routine["type"] =
    routine.type === "daily" ? "weekly" : routine.type;

  const selectedDays = routine.days ?? [];
  const selectedMonthDays =
    routine.monthDays && routine.monthDays.length > 0
      ? routine.monthDays
      : routine.monthlyDay
        ? [routine.monthlyDay]
        : [];
  const weekInterval = normalizeWeekInterval(routine.weekInterval || 1);

  const toggleDay = (day: number) => {
    if (selectedDays.includes(day)) {
      if (selectedDays.length === 1) return;
      onChange({ days: selectedDays.filter((d) => d !== day) });
      return;
    }
    onChange({ days: [...selectedDays, day].sort((a, b) => a - b) });
  };

  const toggleMonthDay = (day: number) => {
    if (selectedMonthDays.includes(day)) {
      if (selectedMonthDays.length === 1 && !routine.lastDayOfMonth) return;
      onChange({ monthDays: selectedMonthDays.filter((d) => d !== day) });
      return;
    }
    onChange({ monthDays: [...selectedMonthDays, day].sort((a, b) => a - b) });
  };

  const changeType = (type: Routine["type"]) => {
    if (type === "monthly" && selectedMonthDays.length === 0 && !routine.lastDayOfMonth) {
      onChange({ type, monthDays: [1], lastDayOfMonth: false });
      return;
    }
    onChange({ type });
  };

  const schedule = routineSchedule(routine);
  const weekdayTimes = routine.weekdayTimes ?? {};
  const hasPerDayTimes = hasRoutineWeekdayTimes(routine);
  const perDayEnabled = hasPerDayTimes || perDayPreference === true;
  /** Dias que a rotina usa (recorrência semanal/quinzenal/diária). */
  const recurrenceDays =
    displayType === "weekly" || displayType === "biweekly"
      ? [...new Set(selectedDays)].sort((a, b) => a - b)
      : [];
  /** "Horário por dia" só faz sentido quando a recorrência tem dias. */
  const canUseWeekdayTimes = recurrenceDays.length > 0 || perDayEnabled;

  /**
   * Horário do bloco da rotina. É opcional: sem horário, as ocorrências caem
   * na régua "Sem horário" do Time blocking e podem ser agendadas lá.
   *
   * Com "horário por dia" ligado, o bloco de horário padrão some e cada dia da
   * recorrência ganha seu próprio par início/término (o que não for definido
   * herda o horário então corrente da rotina, para não surpreender).
   */
  const changeStartTime = (value: string) => {
    onChange(resolveRoutineStartChange(routine, value));
  };

  const changeEndTime = (value: string) => {
    onChange(resolveRoutineEndChange(routine, value));
  };

  const togglePerDayTimes = () => {
    if (perDayEnabled) {
      setPerDayPreference(false);
      onChange({ weekdayTimes: undefined });
      return;
    }
    setPerDayPreference(true);
    // Ligar: cada dia da recorrência herda o horário atual da rotina (inclusive
    // a duração), então nada muda de lugar até o usuário ajustar um dia.
    const seeded = recurrenceDays.reduce<Record<number, RoutineWeekdayTime>>(
      (accumulator, day) => {
        if (schedule) {
          accumulator[day] = {
            startTime: schedule.startTime,
            ...(schedule.endTime ? { endTime: schedule.endTime } : {}),
          };
        }
        return accumulator;
      },
      {},
    );
    if (Object.keys(seeded).length > 0) onChange({ weekdayTimes: seeded });
  };

  const changeWeekdayTime = (day: number, startValue: string, endValue: string) => {
    onChange(
      applyRoutineScheduleChange(routine, day, {
        startTime: startValue,
        endTime: endValue,
      }),
    );
  };

  const clearWeekdayTime = (day: number) => {
    const next = applyRoutineScheduleChange(routine, day, {});
    // Se era o último dia com horário próprio, o modo continua aberto: o
    // usuário está justamente escolhendo quais dias têm horário.
    if (!next.weekdayTimes) setPerDayPreference(true);
    onChange(next);
  };

  const weekdayTimeRows = recurrenceDays.map((day) => {
    const override = weekdayTimes[day];
    const daySchedule = routineWeekdaySchedule(routine, day);
    return (
      <div key={day} className="routine-weekday-time-row">
        <span className="routine-weekday-time-day">{WEEKDAY_LABELS_SHORT[day]}</span>
        <input
          type="time"
          step={900}
          className="input routine-time-input"
          aria-label={`Início de ${WEEKDAY_LABELS_SHORT[day]}`}
          value={daySchedule?.startTime ?? ""}
          onChange={(event) =>
            changeWeekdayTime(
              day,
              event.target.value,
              daySchedule?.endTime ?? "",
            )
          }
        />
        <input
          type="time"
          step={900}
          className="input routine-time-input"
          aria-label={`Término de ${WEEKDAY_LABELS_SHORT[day]}`}
          value={daySchedule?.endTime ?? ""}
          disabled={!daySchedule}
          onChange={(event) =>
            changeWeekdayTime(
              day,
              daySchedule?.startTime ?? "",
              event.target.value,
            )
          }
        />
        {override && (
          <button
            type="button"
            className="routine-weekday-time-clear"
            onClick={() => clearWeekdayTime(day)}
            aria-label={`Remover horário de ${WEEKDAY_LABELS_SHORT[day]}`}
            title="Voltar ao horário padrão"
          >
            Limpar
          </button>
        )}
      </div>
    );
  });

  const dayGrid = (
    <div className="routines-days-grid grid grid-cols-7 gap-1">
      {WEEKDAY_LABELS_SHORT.map((name, index) => (
        <button
          key={index}
          type="button"
          className={`routine-day-btn py-2 px-1 rounded text-xs font-semibold transition-all ${
            selectedDays.includes(index)
              ? "bg-theme-accent-primary text-white"
              : "bg-theme-surface-muted text-theme-text-secondary hover:bg-theme-hover"
          }`}
          aria-pressed={selectedDays.includes(index)}
          onClick={() => toggleDay(index)}
        >
          {name}
        </button>
      ))}
    </div>
  );

  return (
    <div className="routine-editor">
      <div className="routine-editor-field">
        <span className="routine-editor-label">Recorrência</span>
        <div className="routine-segment" role="group" aria-label="Tipo de recorrência">
          {typeOptions.map((option) => (
            <button
              key={option.value}
              type="button"
              className={`routine-segment-btn ${displayType === option.value ? "active" : ""}`}
              aria-pressed={displayType === option.value}
              onClick={() => changeType(option.value)}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      {(displayType === "weekly" || displayType === "biweekly") && (
        <div className="routine-editor-field">
          <span className="routine-editor-label">Dias</span>
          {dayGrid}
        </div>
      )}

      {displayType === "weekly" && (
        <div className="routine-editor-field">
          <span className="routine-editor-label">Repetir a cada</span>
          <div className="routine-stepper">
            <button
              type="button"
              className="routine-stepper-btn"
              aria-label="Menos uma semana"
              disabled={weekInterval <= WEEK_INTERVAL_MIN}
              onClick={() => onChange({ weekInterval: normalizeWeekInterval(weekInterval - 1) })}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
            </button>
            <span className="routine-stepper-value" aria-live="polite">
              {weekInterval}
            </span>
            <button
              type="button"
              className="routine-stepper-btn"
              aria-label="Mais uma semana"
              disabled={weekInterval >= WEEK_INTERVAL_MAX}
              onClick={() => onChange({ weekInterval: normalizeWeekInterval(weekInterval + 1) })}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
            </button>
            <span className="routine-stepper-unit">{weekInterval === 1 ? "semana" : "semanas"}</span>
          </div>
        </div>
      )}

      {displayType === "monthly" && (
        <div className="routine-editor-field">
          <span className="routine-editor-label">Dias do mês</span>
          <div className="routine-month-grid">
            {MONTH_DAYS.map((day) => (
              <button
                key={day}
                type="button"
                className={`routine-day-btn py-2 px-1 rounded text-xs font-semibold transition-all ${
                  selectedMonthDays.includes(day)
                    ? "bg-theme-accent-primary text-white"
                    : "bg-theme-surface-muted text-theme-text-secondary hover:bg-theme-hover"
                }`}
                aria-pressed={selectedMonthDays.includes(day)}
                onClick={() => toggleMonthDay(day)}
              >
                {day}
              </button>
            ))}
          </div>
          <label className="routine-lastday flex items-center gap-2 text-sm text-theme-text-primary">
            <input
              type="checkbox"
              className="routine-lastday-input"
              checked={!!routine.lastDayOfMonth}
              onChange={(e) => onChange({ lastDayOfMonth: e.target.checked })}
            />
            Último dia do mês
          </label>
        </div>
      )}

      {displayType === "lunar" && (
        <LunarPhaseSelector
          selectedPhase={routine.moonPhase}
          onSelectPhase={(phase) => onChange({ moonPhase: phase })}
        />
      )}

      {showSchedule && (
        <div className="routine-editor-field">
          <div className="routine-editor-label-row">
            <span className="routine-editor-label">Horário (opcional)</span>
            {canUseWeekdayTimes && (
              <button
                type="button"
                className={`routine-perday-toggle ${perDayEnabled ? "is-on" : ""}`}
                aria-pressed={perDayEnabled}
                onClick={togglePerDayTimes}
              >
                Horário por dia
              </button>
            )}
          </div>

          {perDayEnabled ? (
            <div className="routine-weekday-times">{weekdayTimeRows}</div>
          ) : (
            <div className="routine-time-row">
              <label className="routine-time-field">
                <span className="routine-time-label">Início</span>
                <input
                  type="time"
                  step={900}
                  className="input routine-time-input"
                  value={schedule?.startTime ?? ""}
                  onChange={(event) => changeStartTime(event.target.value)}
                />
              </label>
              <label className="routine-time-field">
                <span className="routine-time-label">Término</span>
                <input
                  type="time"
                  step={900}
                  className="input routine-time-input"
                  value={schedule?.endTime ?? ""}
                  disabled={!schedule}
                  onChange={(event) => changeEndTime(event.target.value)}
                />
              </label>
              {schedule && (
                <button
                  type="button"
                  className="routine-time-clear"
                  onClick={() => onChange({ startTime: undefined, endTime: undefined })}
                >
                  Remover horário
                </button>
              )}
            </div>
          )}

          <p className="routine-time-hint">
            {perDayEnabled
              ? "Cada dia da semana tem seu próprio horário no Time blocking. Limpar um dia devolve o dia ao horário padrão da rotina."
              : "Sem horário, a rotina fica em “Sem horário” no Time blocking. Agendar pelo menu ou pela grade fica salvo na rotina e vale para as próximas ocorrências."}
          </p>
        </div>
      )}

      <div className="routine-editor-field">
        <span className="routine-editor-label">Projeto (opcional)</span>
        <select
          className="input routine-project-select"
          aria-label="Projeto da rotina"
          value={routine.projectId ?? ""}
          onChange={(event) =>
            onChange({
              projectId: event.target.value || undefined,
            })
          }
        >
          <option value="">Sem projeto</option>
          {projectOptions.map((project) => (
            <option key={project.id} value={project.id}>
              {project.name}
            </option>
          ))}
        </select>
      </div>

      <div className="routine-summary">Repete {describeRoutine(routine)}</div>
    </div>
  );
}
