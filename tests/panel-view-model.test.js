import test from "node:test";
import assert from "node:assert/strict";

import {
  buildPanelMetas,
  buildPanelMood,
  buildPanelTaskGroup,
  buildPanelToday,
  createPanelProjects,
} from "../app/routes/painel/panelViewModel.ts";

function note(overrides) {
  return {
    id: overrides.id ?? "n",
    text: "x",
    isCheckbox: true,
    completed: false,
    ...overrides,
  };
}

function meta(overrides) {
  return {
    id: overrides.id ?? "m",
    text: "Meta",
    period: "forever",
    texture: "aurora",
    active: true,
    ...overrides,
  };
}

test("hoje: dia, rotinas e pendências usam a mesma regra do dia", () => {
  const today = buildPanelToday({
    date: "2026-12-16",
    notes: [
      note({ id: "a", text: "A", completed: true }),
      note({ id: "b", text: "B" }),
      note({ id: "a-child", parentId: "a", text: "A1" }),
      note({ id: "r", routineId: "r1", text: "Meditar", completed: true }),
      note({ id: "r-sub", routineId: "r1", parentId: "r", text: "Respirar" }),
    ],
    backlog: [
      { id: "1", text: "Pendência", completed: false },
      { id: "2", text: "Feita", completed: true },
    ],
  });

  assert.equal(today.date, "2026-12-16");
  assert.equal(today.day.completedCount, 1);
  assert.equal(today.day.totalCheckboxes, 2);
  assert.equal(today.routines.completedCount, 1);
  assert.equal(today.routines.totalCheckboxes, 1);
  assert.equal(today.backlogOpen, 1);
  assert.equal(today.backlogTotal, 2);
});

test("hoje: pendências contam só itens soltos (tarefa de projeto fica no projeto)", () => {
  const today = buildPanelToday({
    date: "2026-12-16",
    notes: [],
    backlog: [
      { id: "1", text: "Solta", completed: false },
      { id: "2", text: "Do projeto", completed: false, projectId: "p1" },
      { id: "3", text: "Concluída solta", completed: true },
    ],
  });

  assert.equal(today.backlogOpen, 1);
  assert.equal(today.backlogTotal, 2);
});

test("hoje: pendência de projeto não aparece nem quando o projeto está aberto", () => {
  const today = buildPanelToday({
    date: "2026-12-16",
    notes: [],
    backlog: [{ id: "1", text: "Do projeto", completed: false, projectId: "p1" }],
  });

  assert.deepEqual(
    { open: today.backlogOpen, total: today.backlogTotal },
    { open: 0, total: 0 },
  );
});

test("tarefas: abertas antes das concluídas, #importante primeiro, subtarefa como contagem", () => {
  const group = buildPanelTaskGroup([
    note({ id: "a", text: "Comprar pão" }),
    note({ id: "b", text: "Enviar proposta #importante" }),
    note({ id: "c", text: "Feita", completed: true }),
    note({ id: "a1", parentId: "a", text: "Pão integral", completed: true }),
    note({ id: "a2", parentId: "a", text: "Manteiga" }),
    note({ id: "blank", text: "  " }),
  ]);

  assert.deepEqual(
    group.open.map((task) => task.id),
    ["b", "a"],
  );
  assert.deepEqual(
    group.completed.map((task) => task.id),
    ["c"],
  );
  assert.deepEqual(group.open[1], {
    id: "a",
    text: "Comprar pão",
    subtaskCompleted: 1,
    subtaskTotal: 2,
  });
});

test("tarefas: nota sem checkbox e ocorrência de rotina ficam de fora", () => {
  const group = buildPanelTaskGroup([
    note({ id: "note", text: "Nota", isCheckbox: false }),
    note({ id: "routine", text: "Rotina", routineId: "r" }),
    note({ id: "task", text: "Tarefa" }),
  ]);

  assert.deepEqual(
    group.open.map((task) => task.id),
    ["task"],
  );
});

test("metas: só ativas e não expiradas, na ordem do usuário", () => {
  const today = "2026-12-16";
  const metas = buildPanelMetas(
    [
      meta({ id: "later", order: 2 }),
      meta({ id: "first", order: 1 }),
      meta({ id: "inactive", active: false }),
      meta({
        id: "expired",
        period: "custom",
        startDate: "2026-01-01",
        endDate: "2026-02-01",
      }),
    ],
    today,
  );

  assert.deepEqual(
    metas.map((item) => item.id),
    ["first", "later"],
  );
  assert.match(metas[0].status, /Infinito/);
});

test("projetos: adaptador achata o resumo, tira arquivados e ordena", () => {
  const panelProjects = createPanelProjects([
    {
      project: {
        id: "later",
        name: "Zeladoria",
        color: 1,
        area: "",
        archived: false,
        order: 2,
      },
      completed: 0,
      total: 1,
      ratio: 0,
    },
    {
      project: {
        id: "p1",
        name: "Reforma",
        color: 2,
        area: "Casa",
        archived: false,
        order: 1,
      },
      completed: 3,
      total: 5,
      ratio: 0.6,
    },
    {
      project: {
        id: "old",
        name: "Arquivado",
        color: 0,
        area: "",
        archived: true,
      },
      completed: 1,
      total: 1,
      ratio: 1,
    },
    {
      project: {
        id: "p2",
        name: "Sem tarefas",
        color: 0,
        area: "",
        archived: false,
        order: 3,
      },
      completed: 0,
      total: 0,
      ratio: null,
    },
  ]);

  assert.deepEqual(
    panelProjects.map((project) => project.id),
    ["p1", "later", "p2"],
  );
  assert.deepEqual(panelProjects[0], {
    id: "p1",
    name: "Reforma",
    color: 2,
    area: "Casa",
    completedTasks: 3,
    totalTasks: 5,
    ratio: 0.6,
  });
  assert.equal(panelProjects[2].ratio, null);
  assert.equal(panelProjects[2].totalTasks, 0);
});

test("humor: usa o emoji mais frequente e a nota mais recente com texto", () => {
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
});

test("humor: sem registros no período não quebra", () => {
  const mood = buildPanelMood({
    todayEmoji: null,
    todayNote: "",
    frequency: [],
    recentNotes: [],
  });

  assert.equal(mood.todayEmoji, null);
  assert.equal(mood.topEmoji, null);
  assert.equal(mood.recentNote, null);
});

test("humor: emoji vazio não conta como humor registrado", () => {
  const mood = buildPanelMood({
    todayEmoji: "",
    todayNote: "Nota sem emoji",
    frequency: [],
    recentNotes: [],
  });

  assert.equal(mood.todayEmoji, null);
  assert.equal(mood.todayNote, "Nota sem emoji");
});
