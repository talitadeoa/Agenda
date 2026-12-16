import test from "node:test";
import assert from "node:assert/strict";

import {
  buildProjectProgressSummaries,
  buildProjectTaskReorder,
  computeProjectProgress,
  detachProjectTasks,
  filterProjects,
  groupProjectsByArea,
  groupTasksBySection,
  selectProjectTasks,
  sortProjectTasks,
  sortProjectsByOrder,
  splitProjectTasks,
} from "../app/features/projects/domain/projectProgress.ts";

const PROJECT_A = "11111111-1111-4111-8111-111111111111";
const PROJECT_B = "22222222-2222-4222-8222-222222222222";

function project(overrides = {}) {
  return {
    id: PROJECT_A,
    name: "Projeto A",
    description: "",
    area: "",
    color: 0,
    archived: false,
    order: 0,
    createdAt: "2026-12-01T10:00:00.000Z",
    updatedAt: "2026-12-01T10:00:00.000Z",
    ...overrides,
  };
}

function task(id, projectId, overrides = {}) {
  return {
    id,
    text: `Tarefa ${id}`,
    completed: false,
    projectId,
    ...overrides,
  };
}

test("computeProjectProgress deriva concluídas e fração das tarefas", () => {
  const progress = computeProjectProgress([
    task("t1", PROJECT_A, { completed: true }),
    task("t2", PROJECT_A),
    task("t3", PROJECT_A, { completed: true }),
    task("t4", PROJECT_A),
  ]);

  assert.equal(progress.total, 4);
  assert.equal(progress.completed, 2);
  assert.equal(progress.ratio, 0.5);
});

test("projeto vazio devolve ratio null, nunca 100%", () => {
  const progress = computeProjectProgress([]);
  assert.equal(progress.total, 0);
  assert.equal(progress.completed, 0);
  assert.equal(progress.ratio, null);
});

test("selectProjectTasks ignora tarefas de outros projetos e sem projeto", () => {
  const tasks = [
    task("t1", PROJECT_A),
    task("t2", PROJECT_B),
    task("t3", undefined),
  ];

  assert.deepEqual(
    selectProjectTasks(tasks, PROJECT_A).map((item) => item.id),
    ["t1"],
  );
  assert.deepEqual(selectProjectTasks(tasks, null), []);
});

test("buildProjectProgressSummaries monta resumo pronto por projeto", () => {
  const summaries = buildProjectProgressSummaries(
    [project(), project({ id: PROJECT_B, name: "Projeto B" })],
    [task("t1", PROJECT_A, { completed: true }), task("t2", PROJECT_A)],
  );

  assert.equal(summaries.length, 2);
  assert.deepEqual(
    summaries.map((summary) => ({
      id: summary.project.id,
      completed: summary.completed,
      total: summary.total,
      ratio: summary.ratio,
    })),
    [
      { id: PROJECT_A, completed: 1, total: 2, ratio: 0.5 },
      { id: PROJECT_B, completed: 0, total: 0, ratio: null },
    ],
  );
});

test("groupProjectsByArea agrupa preservando ordem e deixa o grupo vazio por último", () => {
  const groups = groupProjectsByArea([
    project({ id: "p1", name: "Solto", area: "" }),
    project({ id: "p2", name: "Casa 1", area: "Casa" }),
    project({ id: "p3", name: "Trabalho", area: "Trabalho" }),
    project({ id: "p4", name: "Casa 2", area: "Casa" }),
  ]);

  assert.deepEqual(
    groups.map((group) => ({
      area: group.area,
      names: group.projects.map((item) => item.name),
    })),
    [
      { area: "Casa", names: ["Casa 1", "Casa 2"] },
      { area: "Trabalho", names: ["Trabalho"] },
      { area: "Projetos", names: ["Solto"] },
    ],
  );
});

test("sortProjectsByOrder ordena por order e depois por nome", () => {
  const sorted = sortProjectsByOrder([
    project({ id: "p1", name: "Zeta", order: 2 }),
    project({ id: "p2", name: "Alfa", order: 0 }),
    project({ id: "p3", name: "Beta", order: 0 }),
  ]);

  assert.deepEqual(
    sorted.map((item) => item.name),
    ["Alfa", "Beta", "Zeta"],
  );
});

test("filterProjects procura nome, área, descrição e texto das tarefas", () => {
  const projects = [
    project({ id: "p1", name: "Reforma", area: "Casa", description: "" }),
    project({ id: "p2", name: "Blog", area: "Trabalho", description: "escrever semanalmente" }),
  ];
  const tasks = [task("t1", "p1", { text: "comprar tinta azul" })];

  assert.deepEqual(
    filterProjects(projects, "tinta", tasks).map((item) => item.id),
    ["p1"],
  );
  assert.deepEqual(
    filterProjects(projects, "semanalmente", tasks).map((item) => item.id),
    ["p2"],
  );
  assert.equal(filterProjects(projects, "", tasks).length, 2);
});

test("splitProjectTasks separa pendentes de concluídas na ordem original", () => {
  const tasks = [
    task("t1", PROJECT_A, { completed: true }),
    task("t2", PROJECT_A),
    task("t3", PROJECT_A, { completed: true }),
  ];

  const { pending, completed } = splitProjectTasks(tasks);
  assert.deepEqual(pending.map((item) => item.id), ["t2"]);
  assert.deepEqual(completed.map((item) => item.id), ["t1", "t3"]);
});

test("groupTasksBySection desenha tarefas soltas antes das seções nomeadas", () => {  const tasks = [
    task("t1", PROJECT_A, { section: "Esta semana" }),
    task("t2", PROJECT_A),
    task("t3", PROJECT_A, { section: "Em breve" }),
    task("t4", PROJECT_A, { section: "Esta semana" }),
    task("t5", PROJECT_A, { completed: true }),
  ];

  const sections = groupTasksBySection(tasks);
  assert.deepEqual(
    sections.map((group) => ({
      section: group.section,
      ids: group.tasks.map((item) => item.id),
    })),
    [
      { section: "", ids: ["t2"] },
      { section: "Esta semana", ids: ["t1", "t4"] },
      { section: "Em breve", ids: ["t3"] },
    ],
  );
});

test("detachProjectTasks devolve só as tarefas do projeto, sem vínculo", () => {
  const tasks = [
    task("t1", PROJECT_A, { section: "Esta semana" }),
    task("t2", PROJECT_B),
    task("t3", undefined),
  ];

  const detached = detachProjectTasks(tasks, PROJECT_A);

  assert.deepEqual(detached, [
    { id: "t1", text: "Tarefa t1", completed: false },
  ]);
  // Não muta a entrada.
  assert.equal(tasks[0].projectId, PROJECT_A);
  assert.equal(tasks[0].section, "Esta semana");
});

test("selectProjectRoutines devolve só as rotinas do projeto", async () => {
  const { selectProjectRoutines } = await import(
    "../app/features/projects/domain/projectProgress.ts"
  );
  const routines = [
    { id: "r1", projectId: PROJECT_A },
    { id: "r2", projectId: PROJECT_B },
    { id: "r3" },
  ];

  assert.deepEqual(
    selectProjectRoutines(routines, PROJECT_A).map((routine) => routine.id),
    ["r1"],
  );
  assert.deepEqual(selectProjectRoutines(routines, null), []);
});

test("sortProjectTasks respeita order e preserva a ordem de chegada em empate", () => {
  const sorted = sortProjectTasks([
    task("t3", PROJECT_A, { order: 2 }),
    task("t1", PROJECT_A, { order: 0 }),
    task("t2", PROJECT_A, { order: 1 }),
  ]);
  assert.deepEqual(sorted.map((item) => item.id), ["t1", "t2", "t3"]);

  // Sem order (= 0) mantém a ordem de chegada, inclusive com empate no 0.
  const stable = sortProjectTasks([
    task("a", PROJECT_A),
    task("b", PROJECT_A, { order: 0 }),
    task("c", PROJECT_A, { order: 1 }),
  ]);
  assert.deepEqual(stable.map((item) => item.id), ["a", "b", "c"]);

  // Não muta a entrada.
  const input = [task("t2", PROJECT_A, { order: 1 }), task("t1", PROJECT_A, { order: 0 })];
  sortProjectTasks(input);
  assert.deepEqual(input.map((item) => item.id), ["t2", "t1"]);
});

test("selectProjectTasks devolve as tarefas do projeto na ordem manual", () => {
  const tasks = [
    task("t3", PROJECT_A, { order: 2 }),
    task("t1", PROJECT_A, { order: 0 }),
    task("t2", PROJECT_B, { order: 0 }),
    task("t4", PROJECT_A, { order: 1 }),
  ];
  assert.deepEqual(
    selectProjectTasks(tasks, PROJECT_A).map((item) => item.id),
    ["t1", "t4", "t3"],
  );
});

test("buildProjectTaskReorder move a tarefa e renumera 0..n-1", () => {
  const tasks = [
    task("t1", PROJECT_A, { order: 0 }),
    task("t2", PROJECT_A, { order: 1 }),
    task("t3", PROJECT_A, { order: 2 }),
  ];

  assert.deepEqual(buildProjectTaskReorder(tasks, "t1", "t3"), [
    { id: "t2", order: 0 },
    { id: "t3", order: 1 },
    { id: "t1", order: 2 },
  ]);
  assert.deepEqual(buildProjectTaskReorder(tasks, "t3", "t1"), [
    { id: "t3", order: 0 },
    { id: "t1", order: 1 },
    { id: "t2", order: 2 },
  ]);
  assert.deepEqual(buildProjectTaskReorder(tasks, "t1", "t1"), []);
  assert.deepEqual(buildProjectTaskReorder(tasks, "nao-existe", "t1"), []);
  assert.deepEqual(buildProjectTaskReorder(tasks, "t1", "nao-existe"), []);
});
