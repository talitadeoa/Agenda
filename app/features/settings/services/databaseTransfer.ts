import type {
  BacklogItem,
  DayMood,
  DayMoodHistoryEntry,
  Meta,
  NoteBlock,
  Project,
  Routine,
} from "@shared/types";

export const CSV_COLUMNS = [
  "type",
  "id",
  "text",
  "completed",
  "isCheckbox",
  "routineId",
  "noteDate",
  "routineType",
  "routineDays",
  "routineWeekInterval",
  "routineMonthlyDay",
  "routineStartDate",
  "parentId",
  "routineMonthDays",
  "routineLastDayOfMonth",
  "routineMoonPhase",
  "metaPeriod",
  "metaStartDate",
  "metaEndDate",
  "metaTexture",
  "metaActive",
  "startTime",
  "endTime",
  "dayMoodDate",
  "dayMoodEmoji",
  "dayMoodNote",
  "dayMoodUpdatedAt",
  "dayMoodSelectedAt",
  "routineStartTime",
  "routineEndTime",
  "routineWeekdayTimes",
  "projectId",
  "projectSection",
  "projectScheduledDate",
  "projectName",
  "projectDescription",
  "projectArea",
  "projectColor",
  "projectArchived",
  "sourceId",
] as const;

type CsvColumn = (typeof CSV_COLUMNS)[number];

export interface DatabaseExportInput {
  routines: Routine[];
  backlog: BacklogItem[];
  notesByDate: Record<string, NoteBlock[]>;
  metas?: Meta[];
  dayMoods?: DayMood[];
  dayMoodHistory?: DayMoodHistoryEntry[];
  projects?: Project[];
}

export interface DatabaseImportResult {
  routines: Routine[];
  backlog: BacklogItem[];
  notesByDate: Record<string, NoteBlock[]>;
  metas: Meta[];
  dayMoods: DayMood[];
  dayMoodHistory: DayMoodHistoryEntry[];
  projects: Project[];
  /**
   * `false` em backups antigos (sem as colunas de emoji): nesse caso a
   * importação não toca nos emojis locais.
   */
  hasDayMoodColumns?: boolean;
  /** `false` em backups antigos (sem a entidade projects). */
  hasProjectColumns?: boolean;
}

function escapeCsv(value: string) {
  if (
    value.includes('"') ||
    value.includes(",") ||
    value.includes("\n") ||
    value.includes("\r")
  ) {
    return `"${value.replace(/\"/g, '""')}"`;
  }

  return value;
}

function parseCsv(text: string) {
  const rows: string[][] = [];
  let row: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (char === '"' && next === '"') {
        current += '"';
        i++;
      } else if (char === '"') {
        inQuotes = false;
      } else {
        current += char;
      }
      continue;
    }

    if (char === '"') {
      inQuotes = true;
      continue;
    }

    if (char === ",") {
      row.push(current);
      current = "";
      continue;
    }

    if (char === "\n") {
      row.push(current);
      rows.push(row);
      row = [];
      current = "";
      continue;
    }

    if (char === "\r") {
      if (next === "\n") {
        continue;
      }
      row.push(current);
      rows.push(row);
      row = [];
      current = "";
      continue;
    }

    current += char;
  }

  if (current.length > 0 || row.length > 0) {
    row.push(current);
    rows.push(row);
  }

  return rows;
}

function parseBoolean(value: string) {
  const normalized = value.trim().toLowerCase();
  return normalized === "true" || normalized === "1" || normalized === "yes";
}

function buildCsvRow(values: Array<string | undefined>) {
  return values.map((value) => escapeCsv(value ?? "")).join(",");
}

/** Monta a linha pelo nome da coluna (o header é a fonte da verdade). */
function buildCsvRowFromRecord(
  record: Partial<Record<CsvColumn, string | undefined>>,
) {
  return buildCsvRow(CSV_COLUMNS.map((column) => record[column]));
}

export function buildDatabaseExportCsv({
  routines,
  backlog,
  notesByDate,
  metas = [],
  dayMoods = [],
  dayMoodHistory = [],
  projects = [],
}: DatabaseExportInput): string {
  const rows: string[] = [CSV_COLUMNS.join(",")];

  routines.forEach((routine) => {
    const monthDays = routine.monthDays?.length
      ? routine.monthDays
      : routine.monthlyDay
        ? [routine.monthlyDay]
        : [];

    rows.push(
      buildCsvRowFromRecord({
        type: "routine",
        id: routine.id,
        text: routine.text,
        routineType: routine.type,
        routineDays: routine.days ? JSON.stringify(routine.days) : "",
        routineWeekInterval: routine.weekInterval?.toString(),
        routineMonthlyDay: routine.monthlyDay?.toString(),
        routineStartDate: routine.startDate,
        routineMonthDays: monthDays.length ? JSON.stringify(monthDays) : "",
        routineLastDayOfMonth: routine.lastDayOfMonth ? "true" : "",
        routineMoonPhase: routine.moonPhase ?? "",
        routineStartTime: routine.startTime ?? "",
        routineEndTime: routine.endTime ?? "",
        routineWeekdayTimes: routine.weekdayTimes
          ? JSON.stringify(routine.weekdayTimes)
          : "",
      }),
    );
  });

  backlog.forEach((item) => {
    rows.push(
      buildCsvRowFromRecord({
        type: "backlog",
        id: item.id,
        text: item.text,
        completed: item.completed ? "true" : "false",
        projectId: item.projectId ?? "",
        projectSection: item.section ?? "",
        projectScheduledDate: item.scheduledDate ?? "",
      }),
    );
  });

  projects.forEach((project) => {
    rows.push(
      buildCsvRowFromRecord({
        type: "project",
        id: project.id,
        text: project.name,
        projectName: project.name,
        projectDescription: project.description,
        projectArea: project.area,
        projectColor: String(project.color ?? 0),
        projectArchived: project.archived ? "true" : "false",
      }),
    );
  });

  metas.forEach((meta) => {
    rows.push(
      buildCsvRow([
        "meta",
        meta.id,
        meta.text,
        "",
        "",
        "",
        "",
        "",
        "",
        "",
        "",
        "",
        "",
        "",
        "",
        "",
        meta.period,
        meta.startDate ?? "",
        meta.endDate ?? "",
        meta.texture ?? "",
        meta.active ? "true" : "false",
      ]),
    );
  });

  Object.entries(notesByDate).forEach(([dateKey, notes]) => {
    notes.forEach((note) => {
      rows.push(
        buildCsvRowFromRecord({
          type: "note",
          id: note.id,
          text: note.text,
          completed: note.completed ? "true" : "false",
          isCheckbox: note.isCheckbox ? "true" : "false",
          routineId: note.routineId || "",
          noteDate: dateKey,
          parentId: note.parentId || "",
          startTime: note.startTime ?? "",
          endTime: note.endTime ?? "",
          projectId: note.projectId ?? "",
          sourceId: note.sourceId ?? "",
        }),
      );
    });
  });

  dayMoods.forEach((day) => {
    rows.push(
      buildCsvRowFromRecord({
        type: "dayMood",
        id: day.id,
        text: day.note,
        dayMoodDate: day.date,
        dayMoodEmoji: day.emoji,
        dayMoodNote: day.note,
        dayMoodUpdatedAt: day.updatedAt,
      }),
    );
  });

  dayMoodHistory.forEach((entry) => {
    rows.push(
      buildCsvRowFromRecord({
        type: "dayMoodHistory",
        id: entry.id,
        text: entry.note,
        dayMoodDate: entry.date,
        dayMoodEmoji: entry.emoji,
        dayMoodNote: entry.note,
        dayMoodSelectedAt: entry.selectedAt,
      }),
    );
  });

  return rows.join("\n");
}

/** Horários por dia vindos do CSV (JSON). Backup antigo = sem a coluna. */
function parseRoutineWeekdayTimes(raw: string): Routine["weekdayTimes"] {
  if (!raw) return undefined;

  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return undefined;
    }

    const entries: Array<[number, { startTime: string; endTime?: string }]> = [];
    for (const [rawDay, rawTime] of Object.entries(parsed)) {
      const day = Number(rawDay);
      if (!Number.isInteger(day) || day < 0 || day > 6) continue;
      if (!rawTime || typeof rawTime !== "object") continue;

      const time = rawTime as Record<string, unknown>;
      const startTime =
        typeof time.startTime === "string" ? time.startTime.trim() : "";
      if (!startTime) continue;
      const endTime =
        typeof time.endTime === "string" ? time.endTime.trim() : "";

      entries.push([day, { startTime, ...(endTime ? { endTime } : {}) }]);
    }

    return entries.length > 0 ? Object.fromEntries(entries) : undefined;
  } catch {
    return undefined;
  }
}

function parseRoutineDays(daysRaw: string): number[] | undefined {
  if (!daysRaw) return undefined;

  try {
    const parsed = JSON.parse(daysRaw);
    if (Array.isArray(parsed)) {
      const days = parsed
        .map((day) => Number(day))
        .filter((day) => !Number.isNaN(day));
      return days.length > 0 ? days : undefined;
    }
    return undefined;
  } catch {
    const days = daysRaw
      .split(";")
      .map((day) => Number(day.trim()))
      .filter((day) => !Number.isNaN(day));

    return days.length > 0 ? days : undefined;
  }
}

function emptyImportResult(): DatabaseImportResult {
  return {
    routines: [],
    backlog: [],
    notesByDate: {},
    metas: [],
    dayMoods: [],
    dayMoodHistory: [],
    projects: [],
    hasDayMoodColumns: false,
    hasProjectColumns: false,
  };
}

export function parseDatabaseImportCsv(text: string): DatabaseImportResult {
  const cleaned = String(text ?? "").replace(/^\uFEFF/, "");
  if (!cleaned.trim()) return emptyImportResult();

  const rows = parseCsv(cleaned);
  if (rows.length === 0) return emptyImportResult();

  const header = rows[0].map((cell) => cell.trim());
  const headerMap = new Map(header.map((name, index) => [name, index]));
  const hasDayMoodColumns = headerMap.has("dayMoodDate");
  const hasProjectColumns = headerMap.has("projectName");
  const getCell = (row: string[], name: string) => {
    const index = headerMap.get(name);
    return index === undefined ? "" : (row[index] ?? "");
  };

  const routines: Routine[] = [];
  const backlog: BacklogItem[] = [];
  const notesByDate: Record<string, NoteBlock[]> = {};
  const metas: Meta[] = [];
  const dayMoods: DayMood[] = [];
  const dayMoodHistory: DayMoodHistoryEntry[] = [];
  const projects: Project[] = [];

  rows.slice(1).forEach((row) => {
    const type = getCell(row, "type").trim().toLowerCase();
    const id = getCell(row, "id");
    const textValue = getCell(row, "text");
    // Humor do dia pode não ter nota, então `text` vazio é válido.
    const isDayMoodType =
      type === "daymood" ||
      type === "day_mood" ||
      type === "daymoodhistory" ||
      type === "day_mood_history";
    if (!type || !id || (!textValue && !isDayMoodType)) return;

    if (type === "routine") {
      const routineType = (getCell(row, "routineType").trim() ||
        "daily") as Routine["type"];

      const weekInterval = Number(getCell(row, "routineWeekInterval"));
      const monthlyDay = Number(getCell(row, "routineMonthlyDay"));
      const monthDays = parseRoutineDays(getCell(row, "routineMonthDays").trim());
      const lastDayOfMonth = parseBoolean(getCell(row, "routineLastDayOfMonth"));
      const moonPhase = getCell(row, "routineMoonPhase").trim();
      const routineStartTime = getCell(row, "routineStartTime").trim();
      const routineEndTime = getCell(row, "routineEndTime").trim();
      const routineWeekdayTimes = getCell(row, "routineWeekdayTimes").trim();

      const routine: Routine = {
        id,
        text: textValue,
        type: routineType,
        days: parseRoutineDays(getCell(row, "routineDays").trim()),
        weekInterval: Number.isNaN(weekInterval) ? undefined : weekInterval,
        monthlyDay: Number.isNaN(monthlyDay) ? undefined : monthlyDay,
        startDate: getCell(row, "routineStartDate") || undefined,
      };

      if (monthDays) routine.monthDays = monthDays;
      if (lastDayOfMonth) routine.lastDayOfMonth = true;
      if (moonPhase) routine.moonPhase = moonPhase as Routine["moonPhase"];
      // Horário é opcional: backups antigos (sem as colunas) continuam iguais.
      if (routineStartTime) routine.startTime = routineStartTime;
      if (routineStartTime && routineEndTime) routine.endTime = routineEndTime;
      // Horários por dia (JSON no CSV) só entram quando o backup os tem.
      const weekdayTimes = parseRoutineWeekdayTimes(routineWeekdayTimes);
      if (weekdayTimes) routine.weekdayTimes = weekdayTimes;

      routines.push(routine);

      return;
    }

    if (type === "backlog") {
      const projectId = getCell(row, "projectId").trim();
      const section = getCell(row, "projectSection").trim();
      const scheduledDate = getCell(row, "projectScheduledDate").trim();

      backlog.push({
        id,
        text: textValue,
        completed: parseBoolean(getCell(row, "completed")),
        // Só quando o backup tem as colunas: projeto e seção são opcionais.
        ...(projectId ? { projectId } : {}),
        ...(section ? { section } : {}),
        ...(scheduledDate ? { scheduledDate } : {}),
      });

      return;
    }

    if (type === "project") {
      const color = Number(getCell(row, "projectColor"));

      projects.push({
        id,
        name: getCell(row, "projectName") || textValue,
        description: getCell(row, "projectDescription"),
        area: getCell(row, "projectArea"),
        color: (Number.isInteger(color) && color >= 0 && color < 6
          ? color
          : 0) as Project["color"],
        archived: parseBoolean(getCell(row, "projectArchived")),
        createdAt: "",
        updatedAt: "",
      });

      return;
    }
    if (type === "meta") {
      metas.push({
        id,
        text: textValue,
        period: (getCell(row, "metaPeriod").trim() ||
          "month") as Meta["period"],
        startDate: getCell(row, "metaStartDate") || undefined,
        endDate: getCell(row, "metaEndDate") || undefined,
        texture: getCell(row, "metaTexture").trim(),
        active: parseBoolean(getCell(row, "metaActive")),
      });

      return;
    }

    if (type === "note") {
      const noteDate = getCell(row, "noteDate");
      if (!noteDate) return;

      const startTime = getCell(row, "startTime").trim();
      const endTime = getCell(row, "endTime").trim();
      const projectId = getCell(row, "projectId").trim();
      const sourceId = getCell(row, "sourceId").trim();

      const note: NoteBlock = {
        id,
        text: textValue,
        completed: parseBoolean(getCell(row, "completed")),
        isCheckbox: parseBoolean(getCell(row, "isCheckbox")),
        routineId: getCell(row, "routineId") || undefined,
        parentId: getCell(row, "parentId") || undefined,
      };

      // Só adiciona as chaves quando existem: backups antigos não mudam de forma.
      if (startTime) note.startTime = startTime;
      if (endTime) note.endTime = endTime;
      if (projectId) note.projectId = projectId;
      if (sourceId) note.sourceId = sourceId;

      if (!notesByDate[noteDate]) notesByDate[noteDate] = [];
      notesByDate[noteDate].push(note);
      return;
    }

    if (type === "daymood" || type === "day_mood") {
      const dayDate = getCell(row, "dayMoodDate").trim();
      if (!dayDate) return;

      dayMoods.push({
        id,
        date: dayDate,
        emoji: getCell(row, "dayMoodEmoji").trim(),
        note: getCell(row, "dayMoodNote"),
        updatedAt: getCell(row, "dayMoodUpdatedAt").trim(),
      });
      return;
    }

    if (type === "daymoodhistory" || type === "day_mood_history") {
      const historyDate = getCell(row, "dayMoodDate").trim();
      const historyEmoji = getCell(row, "dayMoodEmoji").trim();
      const selectedAt = getCell(row, "dayMoodSelectedAt").trim();
      if (!historyDate || !historyEmoji || !selectedAt) return;

      dayMoodHistory.push({
        id,
        date: historyDate,
        emoji: historyEmoji,
        note: getCell(row, "dayMoodNote"),
        selectedAt,
      });
    }
  });

  return {
    routines,
    backlog,
    notesByDate,
    metas,
    dayMoods,
    dayMoodHistory,
    projects,
    hasDayMoodColumns,
    hasProjectColumns,
  };
}
