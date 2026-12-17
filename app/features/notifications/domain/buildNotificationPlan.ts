import type { Routine } from "@shared/types";
import { formatDateForURL, parseDateFromURL } from "@shared/utils/dateUtils";
import { matchesRoutine, routineScheduleOnDate } from "@features/routines/domain/routineSchedule";
import type { NotificationSettings, PlannedNotification } from "./types";

export interface BuildNotificationPlanInput {
  /** Data de referência (início da janela). */
  from: Date;
  settings: NotificationSettings;
  routines: Routine[];
  /** Tarefas não concluídas por data (YYYY-MM-DD). */
  taskCountByDate: Record<string, number>;
  /** Datas por fase lunar, ex.: { full: ["2026-03-03"] }. */
  lunarDatesByPhase: Record<string, string[]>;
}

const LUNAR_PHASE_LABELS: Record<string, string> = {
  new: "Lua nova",
  "first-quarter": "Quarto crescente",
  full: "Lua cheia",
  "last-quarter": "Quarto minguante",
};

function buildWindow(from: Date, windowDays: number): string[] {
  const dates: string[] = [];
  for (let offset = 0; offset < windowDays; offset++) {
    const day = new Date(from.getFullYear(), from.getMonth(), from.getDate() + offset);
    dates.push(formatDateForURL(day));
  }
  return dates;
}

/**
 * Monta a lista de notificações locais dos próximos `windowDays` dias.
 * Puro: sem I/O, sem `Date.now()`, sem Capacitor — recebe `from` e devolve a lista.
 */
export function buildNotificationPlan({
  from,
  settings,
  routines,
  taskCountByDate,
  lunarDatesByPhase,
}: BuildNotificationPlanInput): PlannedNotification[] {
  if (!settings.enabled || settings.windowDays <= 0) return [];

  const plan: PlannedNotification[] = [];

  for (const dateStr of buildWindow(from, settings.windowDays)) {
    const date = parseDateFromURL(dateStr);

    const taskCount = taskCountByDate[dateStr] ?? 0;
    if (taskCount > 0) {
      plan.push({
        id: `daily-tasks:${dateStr}`,
        kind: "daily-tasks",
        dateStr,
        time: settings.dailyTasksTime,
        title: "Tarefas de hoje",
        body: `${taskCount} ${taskCount === 1 ? "tarefa" : "tarefas"} para concluir`,
      });
    }

    for (const routine of routines) {
      if (routine.paused) continue;
      if (routine.type === "lunar") continue;
      if (!matchesRoutine(routine, date)) continue;

      plan.push({
        id: `routine:${dateStr}:${routine.id}`,
        kind: "routine",
        dateStr,
        // Horário do dia da semana quando a rotina tem horários por dia; senão
        // vale o horário padrão dos lembretes de rotina.
        time: routineScheduleOnDate(routine, dateStr)?.startTime ?? settings.routineTime,
        title: routine.text,
        body: "Rotina de hoje",
        routineId: routine.id,
      });
    }

    if (settings.lunarEnabled) {
      for (const [phase, dates] of Object.entries(lunarDatesByPhase)) {
        if (!dates.includes(dateStr)) continue;

        plan.push({
          id: `lunar:${dateStr}:${phase}`,
          kind: "lunar",
          dateStr,
          time: settings.lunarTime,
          title: LUNAR_PHASE_LABELS[phase] ?? "Fase da lua",
          body: "Hoje é dia de olhar o céu",
        });
      }
    }
  }

  return plan.sort(
    (a, b) =>
      a.dateStr.localeCompare(b.dateStr) ||
      a.time.localeCompare(b.time) ||
      a.id.localeCompare(b.id),
  );
}
