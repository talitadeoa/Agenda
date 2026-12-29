import test from "node:test";
import assert from "node:assert/strict";

import {
  buildPanelActiveProjects,
  buildPanelDayTasks,
  buildPanelMood,
  buildPanelPending,
  buildPanelRoutines,
  buildPanelWeekDays,
  PANEL_CONTEXT_DEFAULT_WIDTH,
  PANEL_CONTEXT_MAX_WIDTH,
  PANEL_CONTEXT_MIN_WIDTH,
  resolvePanelContextDefaultWidth,
  resolvePanelDocumentTitle,
  resolvePanelGreeting,
  resolvePanelTimePeriod,
  selectPanelPinnedPages,
  selectPanelRecentPages,
  shiftPanelWeek,
} from "../app/routes/painel/panelViewModel.ts";
import { resolvePanelQuote } from "../app/routes/painel/dailyQuote.ts";
import { fixtureFactory } from "./helpers/fixtures.js";
import { compactCss, read } from "./helpers/source.js";
import { testGroup } from "./helpers/test.js";

const note = fixtureFactory({
  id: "n",
  text: "x",
  isCheckbox: true,
  completed: false,
});

const routine = fixtureFactory({
  id: "r",
  text: "Rotina",
  type: "daily",
  days: [0, 1, 2, 3, 4, 5, 6],
});

const project = fixtureFactory({
  id: "p",
  name: "Projeto",
  description: "",
  area: "Casa",
  color: 0,
  archived: false,
  createdAt: "2026-01-01T00:00:00Z",
  updatedAt: "2026-01-01T00:00:00Z",
});

testGroup("panel-view-model: semana: 7 dias começando no domingo, isToday e isSelected (+2)", [
  ["semana: 7 dias começando no domingo, isToday e isSelected", () => {
  const days = buildPanelWeekDays("2026-12-16", "2026-12-16");

  assert.equal(days.length, 7);
  assert.deepEqual(
    days.map((day) => day.date),
    [
      "2026-12-13",
      "2026-12-14",
      "2026-12-15",
      "2026-12-16",
      "2026-12-17",
      "2026-12-18",
      "2026-12-19",
    ],
  );
  assert.equal(days[0].weekdayShort, "Dom");
  assert.equal(days[6].weekdayShort, "Sáb");
  assert.equal(days[3].dayNumber, 16);
  assert.equal(days[3].weekdayShort, "Qua");
  assert.deepEqual(
    days.map((day) => day.isToday),
    [false, false, false, true, false, false, false],
  );
  assert.deepEqual(
    days.map((day) => day.isSelected),
    [false, false, false, true, false, false, false],
  );

  const otherWeek = buildPanelWeekDays("2026-12-16", "2026-12-10");
  assert.equal(otherWeek.every((day) => !day.isToday), true);
  assert.equal(otherWeek[3].isSelected, true);
  assert.equal(otherWeek[3].isToday, false);
}],
  ["semana: shiftPanelWeek soma e subtrai preservando o dia da semana", () => {
  assert.equal(shiftPanelWeek("2026-12-16", 1), "2026-12-23");
  assert.equal(shiftPanelWeek("2026-12-16", -1), "2026-12-09");
  assert.equal(shiftPanelWeek("2026-12-16", 0), "2026-12-16");
}],
  ["título da aba no painel usa o primeiro nome da conta logada", () => {
  assert.equal(resolvePanelDocumentTitle("Talita"), "Agenda de Talita");
  assert.equal(resolvePanelDocumentTitle("  Talita Araújo  "), "Agenda de Talita");
  assert.equal(resolvePanelDocumentTitle("Maria"), "Agenda de Maria");
  assert.equal(resolvePanelDocumentTitle(""), "Agenda");
  assert.equal(resolvePanelDocumentTitle(null), "Agenda");
}],
]);

testGroup("panel-view-model: saudação: faixas de horário e normalização de horas fora de 0..23 (+2)", [
  ["saudação: faixas de horário e normalização de horas fora de 0..23", () => {
  assert.equal(resolvePanelGreeting(5), "Bom dia");
  assert.equal(resolvePanelGreeting(11), "Bom dia");
  assert.equal(resolvePanelGreeting(12), "Boa tarde");
  assert.equal(resolvePanelGreeting(17), "Boa tarde");
  assert.equal(resolvePanelGreeting(18), "Boa noite");
  assert.equal(resolvePanelGreeting(4), "Boa noite");
  assert.equal(resolvePanelGreeting(24), "Boa noite");
  assert.equal(resolvePanelGreeting(25), "Boa noite");
  assert.equal(resolvePanelGreeting(29), "Bom dia");
}],
  ["arte da saudação: período do dia por faixa de horário", () => {
  assert.equal(resolvePanelTimePeriod(4), "night");
  assert.equal(resolvePanelTimePeriod(5), "dawn");
  assert.equal(resolvePanelTimePeriod(6), "dawn");
  assert.equal(resolvePanelTimePeriod(7), "morning");
  assert.equal(resolvePanelTimePeriod(11), "morning");
  assert.equal(resolvePanelTimePeriod(12), "afternoon");
  assert.equal(resolvePanelTimePeriod(16), "afternoon");
  assert.equal(resolvePanelTimePeriod(17), "dusk");
  assert.equal(resolvePanelTimePeriod(18), "dusk");
  assert.equal(resolvePanelTimePeriod(19), "night");
  assert.equal(resolvePanelTimePeriod(23), "night");
  assert.equal(resolvePanelTimePeriod(24), "night");
  assert.equal(resolvePanelTimePeriod(29), "dawn");
  assert.equal(resolvePanelTimePeriod(Number.NaN), "night");
}],
  ["rotinas: ocorrência materializada vs previsão, filtro, ordem e horários", () => {
  const routines = [
    routine({ id: "later", text: "Alongar", order: 2, startTime: "18:00" }),
    routine({
      id: "materialized",
      text: "Rotina original",
      order: 1,
      startTime: "06:00",
      endTime: "06:30",
      subtasks: [
        { id: "s1", text: "Passo 1" },
        { id: "s2", text: "   " },
      ],
    }),
    routine({
      id: "hidden",
      text: "Oculta",
      order: 0,
      days: [1],
    }),
    routine({ id: "blank", text: "   ", order: 0 }),
  ];

  const notes = [
    note({
      id: "occ",
      routineId: "materialized",
      text: "  Rotina do dia  ",
      completed: true,
      startTime: "09:00",
      endTime: "10:00",
    }),
    note({
      id: "occ-child-1",
      routineId: "materialized",
      parentId: "occ",
      text: "Feita",
      completed: true,
    }),
    note({
      id: "occ-child-2",
      routineId: "materialized",
      parentId: "occ",
      text: "Aberta",
      completed: false,
    }),
    note({
      id: "occ-child-blank",
      routineId: "materialized",
      parentId: "occ",
      text: "  ",
      completed: false,
    }),
  ];

  const items = buildPanelRoutines({
    routines,
    notes,
    dateStr: "2026-12-16",
    isVisible: (item, date) =>
      date.getDay() === 3 && (item.days?.includes(date.getDay()) ?? true),
  });

  assert.deepEqual(
    items.map((item) => item.id),
    ["materialized", "later"],
  );

  assert.deepEqual(items[0], {
    id: "materialized",
    noteId: "occ",
    text: "Rotina do dia",
    completed: true,
    interactive: true,
    timeLabel: "09:00–10:00",
    subtasks: [
      { id: "occ-child-1", text: "Feita", completed: true, interactive: true },
      { id: "occ-child-2", text: "Aberta", completed: false, interactive: true },
    ],
    subtaskCompleted: 1,
    subtaskTotal: 2,
  });

  assert.deepEqual(items[1], {
    id: "later",
    noteId: null,
    text: "Alongar",
    completed: false,
    interactive: false,
    timeLabel: "18:00–18:30",
    subtasks: [],
    subtaskCompleted: 0,
    subtaskTotal: 0,
  });
}],
]);

testGroup("panel-view-model: rotinas: previsão usa subtarefas da rotina e horário só com início (+2)", [
  ["rotinas: previsão usa subtarefas da rotina e horário só com início", () => {
  const items = buildPanelRoutines({
    routines: [
      routine({
        id: "forecast",
        text: "Leitura",
        startTime: "07:00",
        subtasks: [
          { id: "a", text: "Capítulo 1" },
          { id: "b", text: "Capítulo 2" },
          { id: "blank", text: "  " },
        ],
      }),
    ],
    notes: [
      note({
        id: "occ-no-start",
        routineId: "forecast",
        text: "Ocorrência sem horário",
      }),
    ],
    dateStr: "2026-12-16",
    isVisible: () => true,
  });

  assert.equal(items.length, 1);
  assert.equal(items[0].interactive, true);
  assert.equal(items[0].noteId, "occ-no-start");
  assert.equal(items[0].text, "Ocorrência sem horário");
  // Ocorrência sem startTime cai no horário da rotina.
  assert.equal(items[0].timeLabel, "07:00–07:30");
  assert.equal(items[0].subtaskTotal, 0);

  const forecastOnly = buildPanelRoutines({
    routines: [
      routine({
        id: "forecast2",
        text: "Leitura",
        startTime: "07:00",
        subtasks: [
          { id: "a", text: "Capítulo 1" },
          { id: "blank", text: "  " },
        ],
      }),
    ],
    notes: [],
    dateStr: "2026-12-16",
    isVisible: () => true,
  });

  assert.equal(forecastOnly[0].interactive, false);
  assert.equal(forecastOnly[0].noteId, null);
  assert.equal(forecastOnly[0].subtaskCompleted, 0);
  assert.equal(forecastOnly[0].subtaskTotal, 1);
  assert.deepEqual(forecastOnly[0].subtasks, [
    { id: "a", text: "Capítulo 1", completed: false, interactive: false },
  ]);
  assert.equal(forecastOnly[0].timeLabel, "07:00–07:30");

  const noEnd = buildPanelRoutines({
    routines: [
      routine({
        id: "no-end",
        text: "Sem fim",
        startTime: "08:00",
        weekdayTimes: { 3: { startTime: "08:00" } },
      }),
    ],
    notes: [],
    dateStr: "2026-12-16",
    isVisible: () => true,
  });
  // routineSchedule completa o fim padrão; ocorrência com só início mostra só início.
  assert.equal(noEnd[0].timeLabel, "08:00–08:30");

  const occurrenceOnlyStart = buildPanelRoutines({
    routines: [routine({ id: "occ-only-start", text: "Rotina" })],
    notes: [
      note({
        id: "occ",
        routineId: "occ-only-start",
        text: "Rotina",
        startTime: "08:15",
      }),
    ],
    dateStr: "2026-12-16",
    isVisible: () => true,
  });
  assert.equal(occurrenceOnlyStart[0].timeLabel, "08:15");
}],
  ["tarefas: abertas antes das concluídas, campos e subtarefas", () => {
  const group = buildPanelDayTasks([
    note({
      id: "a",
      text: "  Comprar pão  ",
      startTime: "10:00",
      endTime: "11:00",
      sourceId: "s1",
    }),
    note({ id: "b", text: "Enviar proposta" }),
    note({ id: "c", text: "Feita", completed: true }),
    note({ id: "d", text: "Outra feita", completed: true }),
    note({ id: "a1", parentId: "a", text: "Pão integral", completed: true }),
    note({ id: "a2", parentId: "a", text: "Manteiga", completed: false }),
    note({ id: "a3", parentId: "a", text: "  ", completed: false }),
    note({ id: "project-task", text: "Do projeto", projectId: "p1" }),
    note({ id: "blank", text: "  " }),
    note({ id: "note", text: "Nota", isCheckbox: false }),
    note({ id: "routine", text: "Rotina", routineId: "r" }),
    note({ id: "child-task", parentId: "x", text: "Filha solta" }),
  ]);

  assert.deepEqual(
    group.open.map((task) => task.id),
    ["a", "b"],
  );
  assert.deepEqual(
    group.completed.map((task) => task.id),
    ["c", "d"],
  );

  const taskA = group.open[0];
  assert.equal(taskA.text, "Comprar pão");
  assert.equal(taskA.completed, false);
  assert.equal(taskA.startTime, "10:00");
  assert.equal(taskA.endTime, "11:00");
  assert.equal(taskA.sourceId, "s1");
  assert.deepEqual(taskA.subtasks, [
    { id: "a1", text: "Pão integral", completed: true },
    { id: "a2", text: "Manteiga", completed: false },
  ]);
  assert.equal(taskA.subtaskCompleted, 1);
  assert.equal(taskA.subtaskTotal, 2);

  assert.equal(group.open[1].startTime, undefined);
}],
  ["tarefas: nota vazia em foco continua visível para receber edição", () => {
  const group = buildPanelDayTasks(
    [
      note({ id: "new-task", text: "" }),
      note({ id: "parent", text: "Comprar pão" }),
      note({ id: "new-sub", parentId: "parent", text: "" }),
      note({ id: "other-empty", text: "" }),
    ],
    "new-task",
  );

  assert.deepEqual(
    group.open.map((task) => task.id),
    ["new-task", "parent"],
  );
  assert.equal(group.open[0].text, "");
  assert.deepEqual(group.open[1].subtasks, []);

  const groupWithFocusedSubtask = buildPanelDayTasks(
    [
      note({ id: "parent", text: "Comprar pão" }),
      note({ id: "new-sub", parentId: "parent", text: "" }),
    ],
    "new-sub",
  );
  assert.deepEqual(groupWithFocusedSubtask.open[0].subtasks, [
    { id: "new-sub", text: "", completed: false },
  ]);

  const groupWithDrafts = buildPanelDayTasks(
    [
      note({ id: "draft-task", text: "" }),
      note({ id: "parent", text: "Tarefa mãe" }),
      note({ id: "draft-sub", parentId: "parent", text: "" }),
    ],
    null,
    new Set(["draft-task", "draft-sub"]),
  );
  assert.deepEqual(
    groupWithDrafts.open.map((task) => task.id),
    ["draft-task", "parent"],
  );
  assert.deepEqual(groupWithDrafts.open[1].subtasks, [
    { id: "draft-sub", text: "", completed: false },
  ]);
}],
]);

testGroup("panel-view-model: projetos no painel: só com tarefas visíveis, sem data e do dia selecionado (dia no topo), check e subtarefas (+2)", [
  ["projetos no painel: só com tarefas visíveis, sem data e do dia selecionado (dia no topo), check e subtarefas", () => {
  const projects = [
    project({ id: "later", name: "Zeladoria", order: 2, color: 3, area: "Casa" }),
    project({
      id: "p1",
      name: "Reforma",
      order: 1,
      color: 2,
      area: "Casa",
      imageUrl: "https://cdn.exemplo.com/reforma.jpg",
    }),
    project({ id: "empty", name: "Sem tarefas", order: 0 }),
    project({ id: "old", name: "Arquivado", order: 0, archived: true }),
  ];

  const tasks = [
    {
      id: "s1",
      text: " Tarefa 1 ",
      completed: false,
      projectId: "p1",
      order: 1,
      subtasks: [
        { id: "t3", text: "Sub 1", completed: true },
        { id: "t4", text: "Sub 2", completed: false },
        { id: "t5", text: "   ", completed: false },
      ],
    },
    {
      id: "s2",
      text: "Tarefa 2",
      completed: true,
      projectId: "p1",
      order: 2,
    },
    {
      id: "s3",
      text: "Hoje",
      completed: false,
      projectId: "p1",
      order: 3,
    },
    {
      id: "s4",
      text: "Outro dia",
      completed: false,
      projectId: "p1",
      order: 0,
    },
    { id: "s5", text: "Zeladoria 1", completed: false, projectId: "later" },
    { id: "s6", text: "Arquivado tarefa", completed: false, projectId: "old" },
    { id: "loose", text: "Tarefa solta", completed: false },
  ];

  const scheduleByTaskId = {
    s3: { date: "2026-12-16" },
    s4: { date: "2026-12-17" },
  };

  const active = buildPanelActiveProjects({
    projects,
    tasks,
    scheduleByTaskId,
    selectedDateStr: "2026-12-16",
  });

  assert.deepEqual(
    active.map((item) => item.id),
    ["p1", "later"],
  );

  assert.deepEqual(active[0], {
    id: "p1",
    name: "Reforma",
    color: 2,
    area: "Casa",
    imageUrl: "https://cdn.exemplo.com/reforma.jpg",
    tasks: [
      {
        id: "s3",
        text: "Hoje",
        completed: false,
        scheduledDate: "2026-12-16",
        isOnSelectedDate: true,
        subtasks: [],
        subtaskCompleted: 0,
        subtaskTotal: 0,
      },
      {
        id: "s1",
        text: "Tarefa 1",
        completed: false,
        isOnSelectedDate: false,
        subtasks: [
          { id: "t3", text: "Sub 1", completed: true },
          { id: "t4", text: "Sub 2", completed: false },
        ],
        subtaskCompleted: 1,
        subtaskTotal: 2,
      },
      {
        id: "s2",
        text: "Tarefa 2",
        completed: true,
        isOnSelectedDate: false,
        subtasks: [],
        subtaskCompleted: 0,
        subtaskTotal: 0,
      },
    ],
    completedTasks: 1,
    totalTasks: 3,
  });

  assert.deepEqual(
    active[1].tasks.map((task) => task.id),
    ["s5"],
  );
  assert.equal(active[1].completedTasks, 0);
  assert.equal(active[1].totalTasks, 1);

  const otherDay = buildPanelActiveProjects({
    projects,
    tasks,
    scheduleByTaskId,
    selectedDateStr: "2026-12-17",
  });
  assert.deepEqual(
    otherDay[0].tasks.map((task) => [task.id, task.isOnSelectedDate]),
    [
      ["s4", true],
      ["s1", false],
      ["s2", false],
    ],
  );

  const limited = buildPanelActiveProjects({
    projects,
    tasks,
    scheduleByTaskId,
    selectedDateStr: "2026-12-16",
    limit: 1,
  });
  assert.equal(limited[0].tasks.length, 1);
  assert.equal(limited[0].completedTasks, 1);
  assert.equal(limited[0].totalTasks, 3);
  assert.equal(limited[0].tasks[0].id, "s3");
  assert.equal(limited[1].tasks.length, 1);
  assert.equal(limited[1].completedTasks, 0);
  assert.equal(limited[1].totalTasks, 1);
}],
  ["pendências: só soltas (tarefas de projeto ficam de fora), ordena em lista única", () => {
  const projects = [
    project({ id: "p1", name: "Reforma", color: 2 }),
    project({ id: "p2", name: "Viagem", color: 4 }),
  ];
  const backlog = [
    { id: "done-plain", text: "Feita", completed: true },
    { id: "open-plain", text: "Solta aberta", completed: false },
    { id: "open-imp", text: "Importante #importante", completed: false },
    {
      id: "open-proj",
      text: "Do projeto",
      completed: false,
      projectId: "p1",
    },
    {
      id: "done-imp",
      text: "Feita importante #importante",
      completed: true,
      projectId: "p2",
    },
    {
      id: "missing-proj",
      text: "Projeto sumiu",
      completed: false,
      projectId: "nope",
    },
    { id: "blank", text: "   ", completed: false, projectId: "p1" },
  ];

  const state = buildPanelPending({ backlog, projects });

  assert.equal(state.totalCount, 3);
  assert.equal(state.openCount, 2);
  assert.equal(state.items.length, 3);
  assert.deepEqual(
    state.items.map((item) => item.id),
    ["open-plain", "open-imp", "done-plain"],
  );

  assert.equal(state.items.every((item) => item.projectName === null), true);
  assert.equal(state.items.every((item) => item.projectColor === null), true);
}],
  ["pendências: lista vazia devolve lista vazia e contadores zerados", () => {
  const state = buildPanelPending({ backlog: [], projects: [] });
  assert.deepEqual(state, {
    items: [],
    openCount: 0,
    totalCount: 0,
  });
}],
]);

testGroup("panel-view-model: pendências: rascunho vazio em foco continua visível e ordem é preservada (+2)", [
  ["pendências: rascunho vazio em foco continua visível e ordem é preservada", () => {
  const state = buildPanelPending({
    backlog: [
      { id: "draft", text: "", completed: false },
      {
        id: "with-subtask",
        text: "Sem tag no título",
        completed: false,
        subtasks: [{ id: "s1", text: "Subtarefa", completed: false }],
      },
      { id: "plain", text: "Comum", completed: false },
    ],
    projects: [],
    draftItemIds: new Set(["draft"]),
  });

  assert.deepEqual(
    state.items.map((item) => item.id),
    ["draft", "with-subtask", "plain"],
  );
  assert.equal(state.openCount, 3);
  assert.equal(state.totalCount, 3);
}],
  ["páginas fixadas: só pinned, ordem preservada", () => {
  const pages = [
    { id: "a", title: "A", content: "", pinned: true },
    { id: "b", title: "B", content: "", pinned: false },
    { id: "c", title: "C", content: "", pinned: true },
  ];

  assert.deepEqual(
    selectPanelPinnedPages(pages).map((page) => page.id),
    ["a", "c"],
  );
  assert.deepEqual(selectPanelPinnedPages([]), []);
}],
  ["páginas recentes: mais editadas primeiro, sem fixadas, com limite", () => {
  const pages = [
    {
      id: "old",
      title: "Antiga",
      content: "",
      pinned: false,
      createdAt: "2026-01-01T10:00:00.000Z",
      updatedAt: "2026-01-02T10:00:00.000Z",
    },
    {
      id: "new",
      title: "Nova",
      content: "",
      pinned: false,
      createdAt: "2026-01-01T10:00:00.000Z",
      updatedAt: "2026-01-05T10:00:00.000Z",
    },
    {
      id: "pinned",
      title: "Fixada",
      content: "",
      pinned: true,
      createdAt: "2026-01-01T10:00:00.000Z",
      updatedAt: "2026-01-06T10:00:00.000Z",
    },
    {
      id: "mid",
      title: "Meio",
      content: "",
      pinned: false,
      createdAt: "2026-01-01T10:00:00.000Z",
      updatedAt: "2026-01-03T10:00:00.000Z",
    },
  ];

  assert.deepEqual(
    selectPanelRecentPages(pages).map((page) => page.id),
    ["new", "mid", "old"],
  );
  assert.deepEqual(
    selectPanelRecentPages(pages, 2).map((page) => page.id),
    ["new", "mid"],
  );
  assert.deepEqual(selectPanelRecentPages([], 5), []);
}],
]);

testGroup("panel-view-model: humor: usa o emoji mais frequente e a nota mais recente com texto (+2)", [
  ["humor: usa o emoji mais frequente e a nota mais recente com texto", () => {
  const mood = buildPanelMood({
    todayEmoji: "🙂",
    todayNote: "  Dia bom  ",
    frequency: [
      { emoji: "😀", count: 2 },
      { emoji: "🙂", count: 5 },
    ],
    recentNotes: [
      { emoji: "🙂", note: "   " },
      { emoji: "😀", note: "Fechamos o projeto" },
    ],
  });

  assert.equal(mood.todayEmoji, "🙂");
  assert.equal(mood.todayNote, "Dia bom");
  assert.deepEqual(mood.topEmoji, { emoji: "🙂", count: 5 });
  assert.equal(mood.recentNote, "Fechamos o projeto");
}],
  ["humor: sem registros no período não quebra", () => {
  const mood = buildPanelMood({
    todayEmoji: null,
    todayNote: "",
    frequency: [],
    recentNotes: [],
  });

  assert.equal(mood.todayEmoji, null);
  assert.equal(mood.topEmoji, null);
  assert.equal(mood.recentNote, null);
}],
  ["humor: emoji vazio não conta como humor registrado", () => {
  const mood = buildPanelMood({
    todayEmoji: "",
    todayNote: "Nota sem emoji",
    frequency: [],
    recentNotes: [],
  });

  assert.equal(mood.todayEmoji, null);
  assert.equal(mood.todayNote, "Nota sem emoji");
}],
]);

testGroup("panel-view-model: citação: travada por índice e só muda ao avançar (+2)", [
  ["citação: travada por índice e só muda ao avançar", () => {
  const first = resolvePanelQuote(0);
  assert.deepEqual(resolvePanelQuote(0), first);
  assert.ok(first.text.length > 0);
  assert.ok(first.author.length > 0);
  assert.notDeepEqual(resolvePanelQuote(1), first);
  assert.ok(resolvePanelQuote(-1).text.length > 0);
}],
  ["divisor: deslogado dá 60% para tarefas e 40% para contexto, logado mantém o padrão", () => {
  assert.equal(
    resolvePanelContextDefaultWidth({
      layoutWidth: 1000,
      gap: 26,
      isAuthenticated: false,
    }),
    390,
  );
  assert.equal(
    resolvePanelContextDefaultWidth({
      layoutWidth: 1000,
      gap: 26,
      isAuthenticated: true,
    }),
    PANEL_CONTEXT_DEFAULT_WIDTH,
  );
  assert.equal(
    resolvePanelContextDefaultWidth({
      layoutWidth: 0,
      gap: 26,
      isAuthenticated: false,
    }),
    PANEL_CONTEXT_DEFAULT_WIDTH,
  );
  assert.equal(
    resolvePanelContextDefaultWidth({
      layoutWidth: 200,
      gap: 26,
      isAuthenticated: false,
    }),
    PANEL_CONTEXT_MIN_WIDTH,
  );
  assert.equal(
    resolvePanelContextDefaultWidth({
      layoutWidth: 5000,
      gap: 26,
      isAuthenticated: false,
    }),
    PANEL_CONTEXT_MAX_WIDTH,
  );
}],
  ["panel-beam.css é carregado no app", () => {
  const app = compactCss(read("app/app.css"));
  assert.match(app, /@import "\.\/styles\/panel-beam\.css";/);
}],
]);

testGroup("panel-view-model: Border Beam: só o card do painel ativo recebe o efeito, em todos os temas (+1)", [
  ["Border Beam: só o card do painel ativo recebe o efeito, em todos os temas", () => {
  const css = compactCss(read("app/styles/panel-beam.css"));

  assert.match(
    css,
    /\[data-panel-card\]\[data-panel-card-active="true"\]::before/,
  );
  assert.match(css, /padding: 1\.5px;/);
  assert.match(css, /background-size: 200% 100%;/);
  assert.match(css, /animation: panel-card-beam-sweep 9s linear infinite;/);
  assert.match(css, /@keyframes panel-card-beam-sweep/);
  assert.match(css, /prefers-reduced-motion: reduce/);

  // O seletor do beam não depende de data-theme: vale para claro e escuro.
  const beamStart = css.indexOf("[data-panel-card] {");
  assert.notEqual(beamStart, -1, "bloco do card do painel ausente");
  const beamEnd = css.indexOf("@media (prefers-reduced-motion", beamStart);
  assert.notEqual(beamEnd, -1, "media de reduced-motion do beam ausente");
  assert.equal(
    css.slice(beamStart, beamEnd).includes("data-theme"),
    false,
    "o beam deve valer em todos os temas",
  );
}],
  ["cards do painel marcam e o hook ativa/limpa o beam na interação", () => {
  for (const file of [
    "app/routes/painel/PanelSection.tsx",
    "app/routes/painel/PanelPending.tsx",
    "app/routes/painel/PanelDayTasks.tsx",
    "app/routes/painel/PanelRoutines.tsx",
  ]) {
    assert.equal(read(file).includes("data-panel-card"), true, file);
  }

  const view = read("app/routes/painel/PainelView.tsx");
  assert.equal(view.includes("usePanelCardInteraction"), true);

  const hook = read("app/routes/painel/usePanelCardInteraction.ts");
  assert.match(hook, /addEventListener\("pointerdown", handlePointerDown, true\)/);
  assert.match(hook, /addEventListener\("focusin", handleFocusIn, true\)/);
  assert.match(hook, /setAttribute\(ACTIVE_ATTRIBUTE, "true"\)/);
  assert.match(hook, /removeAttribute\(ACTIVE_ATTRIBUTE\)/);
  assert.match(hook, /setActiveCard\(findCard\(event\.target\)\)/);
}],
]);
