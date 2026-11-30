export type NotificationKind = "daily-tasks" | "routine" | "lunar";

export interface PlannedNotification {
  /** Estável: mesmo plano reexecutado produz o mesmo id. */
  id: string;
  kind: NotificationKind;
  dateStr: string;
  /** Horário local do device, "HH:mm". */
  time: string;
  title: string;
  body: string;
  routineId?: string;
}

export interface NotificationSettings {
  enabled: boolean;
  windowDays: number;
  dailyTasksTime: string;
  routineTime: string;
  lunarTime: string;
  lunarEnabled: boolean;
}
