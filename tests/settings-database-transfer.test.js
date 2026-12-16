import test from "node:test";
import assert from "node:assert/strict";

import {
  CSV_COLUMNS,
  buildDatabaseExportCsv,
  parseDatabaseImportCsv,
} from "../app/features/settings/services/databaseTransfer.ts";

test("buildDatabaseExportCsv generates header and serializes all entities", () => {
  const csv = buildDatabaseExportCsv({
    routines: [
      {
        id: "r1",
        text: "Treino, força",
        type: "weekly",
        weekInterval: 2,
        startDate: "2026-02-01",
      },
    ],
    backlog: [
      {
        id: "b1",
        text: 'Comprar "café"',
        completed: true,
      },
    ],
    notesByDate: {
      "2026-02-25": [
        {
          id: "n1",
          text: "Linha 1\nLinha 2",
          completed: false,
          isCheckbox: true,
          routineId: "r1",
          parentId: "p1",
        },
      ],
    },
  });

  assert.ok(csv.startsWith(CSV_COLUMNS.join(",")));
  assert.ok(csv.includes("routine,r1"));
  assert.ok(csv.includes("backlog,b1"));
  assert.ok(csv.includes("note,n1"));
  assert.ok(csv.includes(",p1"));
  assert.ok(csv.includes('"Treino, força"'));
  assert.ok(csv.includes('"Comprar ""café"""'));
  assert.ok(csv.includes('"Linha 1\nLinha 2"'));
});

test("parseDatabaseImportCsv reconstructs routines, backlog and notesByDate", () => {
  const csv = [
    CSV_COLUMNS.join(","),
    'routine,r1,"Rotina semanal",,,,,weekly,,2,,2026-02-01,',
    "backlog,b1,Comprar leite,true,,,,,,,,,",
    "note,n1,Anotacao,false,true,r1,2026-02-25,,,,,,",
    "note,n2,Tarefa,true,true,,2026-02-25,,,,,,",
    "note,n3,Subtarefa,false,true,,2026-02-25,,,,,,n1",
  ].join("\n");

  const parsed = parseDatabaseImportCsv(csv);

  assert.deepEqual(parsed.routines, [
    {
      id: "r1",
      text: "Rotina semanal",
      type: "weekly",
      days: undefined,
      weekInterval: 2,
      monthlyDay: 0,
      startDate: "2026-02-01",
    },
  ]);

  assert.deepEqual(parsed.backlog, [
    {
      id: "b1",
      text: "Comprar leite",
      completed: true,
    },
  ]);

  assert.deepEqual(parsed.notesByDate, {
    "2026-02-25": [
      {
        id: "n1",
        text: "Anotacao",
        completed: false,
        isCheckbox: true,
        routineId: "r1",
        parentId: undefined,
      },
      {
        id: "n2",
        text: "Tarefa",
        completed: true,
        isCheckbox: true,
        routineId: undefined,
        parentId: undefined,
      },
      {
        id: "n3",
        text: "Subtarefa",
        completed: false,
        isCheckbox: true,
        routineId: undefined,
        parentId: "n1",
      },
    ],
  });
});

test("CSV export/import keeps lunar phase and monthly multi-days", () => {
  const csv = buildDatabaseExportCsv({
    routines: [
      { id: "r1", text: "Luar", type: "lunar", moonPhase: "last-quarter" },
      { id: "r2", text: "Contas", type: "monthly", monthDays: [5, 20], lastDayOfMonth: true },
    ],
    backlog: [],
    notesByDate: {},
  });

  const parsed = parseDatabaseImportCsv(csv);
  const lunar = parsed.routines.find((routine) => routine.id === "r1");
  const monthly = parsed.routines.find((routine) => routine.id === "r2");

  assert.equal(lunar.moonPhase, "last-quarter");
  assert.deepEqual(monthly.monthDays, [5, 20]);
  assert.equal(monthly.lastDayOfMonth, true);
});

test("parseDatabaseImportCsv ignores malformed rows and handles empty input", () => {
  assert.deepEqual(parseDatabaseImportCsv(""), {
    routines: [],
    backlog: [],
    notesByDate: {},
    metas: [],
    dayMoods: [],
    dayMoodHistory: [],
    projects: [],
    hasDayMoodColumns: false,
    hasProjectColumns: false,
  });

  const csv = [
    CSV_COLUMNS.join(","),
    ",,,",
    "routine,,Sem id,,,,,daily,,,,",
    "backlog,b2,,false,,,,,,,,",
    "note,n1,,false,false,,2026-02-25,,,,,",
  ].join("\n");

  assert.deepEqual(parseDatabaseImportCsv(csv), {
    routines: [],
    backlog: [],
    notesByDate: {},
    metas: [],
    dayMoods: [],
    dayMoodHistory: [],
    projects: [],
    // O cabeçalho do CSV atual já traz as colunas de emoji e de projetos.
    hasDayMoodColumns: true,
    hasProjectColumns: true,
  });
});

test("CSV export/import round-trips day emojis and history", () => {
  const csv = buildDatabaseExportCsv({
    routines: [],
    backlog: [],
    notesByDate: {},
    dayMoods: [
      {
        id: "e1",
        date: "2026-11-27",
        emoji: "🌙",
        note: "dia calmo",
        updatedAt: "2026-11-27T10:00:00.000Z",
      },
    ],
    dayMoodHistory: [
      {
        id: "h1",
        date: "2026-11-27",
        emoji: "🌙",
        note: "",
        selectedAt: "2026-11-27T10:00:00.000Z",
      },
    ],
  });

  const parsed = parseDatabaseImportCsv(csv);

  assert.equal(parsed.hasDayMoodColumns, true);
  assert.deepEqual(parsed.dayMoods, [
    {
      id: "e1",
      date: "2026-11-27",
      emoji: "🌙",
      note: "dia calmo",
      updatedAt: "2026-11-27T10:00:00.000Z",
    },
  ]);
  assert.deepEqual(parsed.dayMoodHistory, [
    {
      id: "h1",
      date: "2026-11-27",
      emoji: "🌙",
      note: "",
      selectedAt: "2026-11-27T10:00:00.000Z",
    },
  ]);
});

test("parseDatabaseImportCsv accepts day emoji rows without note text", () => {
  const row = CSV_COLUMNS.map((column) => {
    if (column === "type") return "dayMood";
    if (column === "id") return "e1";
    if (column === "dayMoodDate") return "2026-11-27";
    if (column === "dayMoodEmoji") return "🌙";
    if (column === "dayMoodUpdatedAt") return "2026-11-27T10:00:00.000Z";
    return "";
  }).join(",");

  const csv = [CSV_COLUMNS.join(","), row].join("\n");

  assert.deepEqual(parseDatabaseImportCsv(csv).dayMoods, [
    {
      id: "e1",
      date: "2026-11-27",
      emoji: "🌙",
      note: "",
      updatedAt: "2026-11-27T10:00:00.000Z",
    },
  ]);
});

test("CSV export/import round-trips metas", () => {
  const csv = buildDatabaseExportCsv({
    routines: [],
    backlog: [],
    notesByDate: {},
    metas: [
      {
        id: "m1",
        text: "Ler 12 livros",
        period: "year",
        texture: "ocean",
        active: true,
      },
      {
        id: "m2",
        text: "Curso",
        period: "custom",
        startDate: "2026-03-01",
        endDate: "2026-04-15",
        texture: "sunset",
        active: false,
      },
    ],
  });

  const parsed = parseDatabaseImportCsv(csv);

  assert.deepEqual(parsed.metas, [
    {
      id: "m1",
      text: "Ler 12 livros",
      period: "year",
      startDate: undefined,
      endDate: undefined,
      texture: "ocean",
      active: true,
    },
    {
      id: "m2",
      text: "Curso",
      period: "custom",
      startDate: "2026-03-01",
      endDate: "2026-04-15",
      texture: "sunset",
      active: false,
    },
  ]);
});
