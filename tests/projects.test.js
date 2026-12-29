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
import {
  sanitizeBacklogItem,
  sanitizeNoteBlock,
  sanitizeProject,
} from "../app/shared/utils/validation.ts";
import {
  mapDbProjectRow,
  toDbProjectRow,
  toProjectFromRealtimeRow,
} from "../app/api/projects.ts";
import { projectsReducer } from "../app/features/projects/store/reducer.ts";
import { projectsActions } from "../app/features/projects/store/actions.ts";
import { initialProjectsState } from "../app/features/projects/store/state.ts";
import {
  selectProjects,
  selectProjectsLoaded,
  selectSelectedProjectId,
} from "../app/features/projects/store/selectors.ts";
import { fixtureFactory } from "./helpers/fixtures.js";
import { testGroup } from "./helpers/test.js";

const PROJECT_A = "11111111-1111-4111-8111-111111111111";
const PROJECT_B = "22222222-2222-4222-8222-222222222222";

const project = fixtureFactory({
  id: PROJECT_A,
  name: "Projeto A",
  description: "",
  area: "",
  color: 0,
  archived: false,
  order: 0,
  createdAt: "2026-12-01T10:00:00.000Z",
  updatedAt: "2026-12-01T10:00:00.000Z",
});

function task(id, projectId, overrides = {}) {
  return {
    id,
    text: `Tarefa ${id}`,
    completed: false,
    projectId,
    ...overrides,
  };
}

testGroup("projects: computeProjectProgress deriva concluídas e fração das tarefas (+2)", [
  ["computeProjectProgress deriva concluídas e fração das tarefas", () => {
  const progress = computeProjectProgress([
    task("t1", PROJECT_A, { completed: true }),
    task("t2", PROJECT_A),
    task("t3", PROJECT_A, { completed: true }),
    task("t4", PROJECT_A),
  ]);

  assert.equal(progress.total, 4);
  assert.equal(progress.completed, 2);
  assert.equal(progress.ratio, 0.5);
}],
  ["projeto vazio devolve ratio null, nunca 100%", () => {
  const progress = computeProjectProgress([]);
  assert.equal(progress.total, 0);
  assert.equal(progress.completed, 0);
  assert.equal(progress.ratio, null);
}],
  ["selectProjectTasks ignora tarefas de outros projetos e sem projeto", () => {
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
}],
]);

testGroup("projects: buildProjectProgressSummaries monta resumo pronto por projeto (+2)", [
  ["buildProjectProgressSummaries monta resumo pronto por projeto", () => {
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
}],
  ["groupProjectsByArea agrupa preservando ordem e deixa o grupo vazio por último", () => {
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
}],
  ["sortProjectsByOrder ordena por order e depois por nome", () => {
  const sorted = sortProjectsByOrder([
    project({ id: "p1", name: "Zeta", order: 2 }),
    project({ id: "p2", name: "Alfa", order: 0 }),
    project({ id: "p3", name: "Beta", order: 0 }),
  ]);

  assert.deepEqual(
    sorted.map((item) => item.name),
    ["Alfa", "Beta", "Zeta"],
  );
}],
]);

testGroup("projects: filterProjects procura nome, área, descrição e texto das tarefas (+2)", [
  ["filterProjects procura nome, área, descrição e texto das tarefas", () => {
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
}],
  ["splitProjectTasks separa pendentes de concluídas na ordem original", () => {
  const tasks = [
    task("t1", PROJECT_A, { completed: true }),
    task("t2", PROJECT_A),
    task("t3", PROJECT_A, { completed: true }),
  ];

  const { pending, completed } = splitProjectTasks(tasks);
  assert.deepEqual(pending.map((item) => item.id), ["t2"]);
  assert.deepEqual(completed.map((item) => item.id), ["t1", "t3"]);
}],
  ["groupTasksBySection desenha tarefas soltas antes das seções nomeadas", () => {  const tasks = [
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
}],
]);

testGroup("projects: detachProjectTasks devolve só as tarefas do projeto, sem vínculo (+2)", [
  ["detachProjectTasks devolve só as tarefas do projeto, sem vínculo", () => {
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
}],
  ["selectProjectRoutines devolve só as rotinas do projeto", async () => {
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
}],
  ["sortProjectTasks respeita order e preserva a ordem de chegada em empate", () => {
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
}],
]);

testGroup("projects: selectProjectTasks devolve as tarefas do projeto na ordem manual (+1)", [
  ["selectProjectTasks devolve as tarefas do projeto na ordem manual", () => {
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
}],
  ["buildProjectTaskReorder move a tarefa e renumera 0..n-1", () => {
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
}],
]);

const PROJECT_ID = "11111111-1111-4111-8111-111111111111";
const USER_ID = "e0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11";

const storeProject = fixtureFactory({
  id: PROJECT_ID,
  name: "Projeto",
  description: "",
  area: "",
  color: 0,
  archived: false,
  createdAt: "2026-12-01T10:00:00.000Z",
  updatedAt: "2026-12-01T10:00:00.000Z",
});

testGroup("projects: sanitizeProject aplica defaults e trima os textos (+2)", [
  ["sanitizeProject aplica defaults e trima os textos", () => {
  const safe = sanitizeProject({
    name: "  <b>Reforma da sala</b>  ",
    description: "  trocar <i>piso</i> ",
    area: " Casa ",
  });

  assert.equal(safe.name, "Reforma da sala");
  assert.equal(safe.description, "trocar piso");
  assert.equal(safe.area, "Casa");
  assert.equal(safe.color, 0);
  assert.equal(safe.imageUrl, "");
  assert.equal(safe.archived, false);
  assert.ok(safe.id);
}],
  ["sanitizeProject aceita link http(s) de imagem e descarta outros valores", () => {
  assert.equal(
    sanitizeProject({ imageUrl: "  https://cdn.exemplo.com/capa.jpg?x=1 " })
      .imageUrl,
    "https://cdn.exemplo.com/capa.jpg?x=1",
  );
  assert.equal(
    sanitizeProject({ imageUrl: "http://exemplo.com/foto.png" }).imageUrl,
    "http://exemplo.com/foto.png",
  );
  assert.equal(
    sanitizeProject({ imageUrl: "javascript:alert(1)" }).imageUrl,
    "",
  );
  assert.equal(
    sanitizeProject({ imageUrl: "data:image/png;base64,abc" }).imageUrl,
    "",
  );
  assert.equal(sanitizeProject({ imageUrl: "não é link" }).imageUrl, "");
  assert.equal(sanitizeProject({ imageUrl: "   " }).imageUrl, "");
}],
  ["sanitizeProject cai para o nome padrão quando falta nome", () => {
  assert.equal(sanitizeProject({ name: "   " }).name, "Novo projeto");
}],
]);

testGroup("projects: sanitizeProject normaliza cor fora da faixa e absorve número cru (+2)", [
  ["sanitizeProject normaliza cor fora da faixa e absorve número cru", () => {
  assert.equal(sanitizeProject({ color: 3 }).color, 3);
  assert.equal(sanitizeProject({ color: 9 }).color, 0);
  assert.equal(sanitizeProject({ color: -1 }).color, 0);
  assert.equal(sanitizeProject({ color: 2.5 }).color, 0);
}],
  ["toDbProjectRow mapeia domínio para colunas e injeta user_id", () => {
  const db = toDbProjectRow(
    storeProject({
      name: "Blog",
      area: "Trabalho",
      color: 2,
      imageUrl: "https://cdn.exemplo.com/blog.jpg",
      archived: true,
      order: 4,
    }),
    USER_ID,
  );

  assert.deepEqual(db, {
    id: PROJECT_ID,
    user_id: USER_ID,
    name: "Blog",
    description: "",
    area: "Trabalho",
    color: 2,
    image_url: "https://cdn.exemplo.com/blog.jpg",
    archived: true,
    order: 4,
    created_at: "2026-12-01T10:00:00.000Z",
    updated_at: "2026-12-01T10:00:00.000Z",
  });
}],
  ["mapDbProjectRow lê colunas snake_case do banco", () => {
  const mapped = mapDbProjectRow({
    id: PROJECT_ID,
    user_id: USER_ID,
    name: "Blog",
    description: null,
    area: null,
    color: 2,
    image_url: "https://cdn.exemplo.com/blog.jpg",
    archived: true,
    order: 1,
    created_at: "2026-12-01T10:00:00.000Z",
    updated_at: "2026-12-02T10:00:00.000Z",
  });

  assert.equal(mapped.name, "Blog");
  assert.equal(mapped.description, "");
  assert.equal(mapped.area, "");
  assert.equal(mapped.color, 2);
  assert.equal(mapped.imageUrl, "https://cdn.exemplo.com/blog.jpg");
  assert.equal(mapped.archived, true);
  assert.equal(mapped.order, 1);
  assert.equal(mapped.updatedAt, "2026-12-02T10:00:00.000Z");
}],
]);

testGroup("projects: toProjectFromRealtimeRow mapeia o payload e preserva a ordem (+2)", [
  ["toProjectFromRealtimeRow mapeia o payload e preserva a ordem", () => {
  const mapped = toProjectFromRealtimeRow({
    id: PROJECT_ID,
    name: "Casa",
    area: "Casa",
    color: 1,
    image_url: "https://cdn.exemplo.com/casa.png",
    archived: false,
    order: 7,
    created_at: "2026-12-01T10:00:00.000Z",
    updated_at: "2026-12-01T10:00:00.000Z",
  });

  assert.equal(mapped.id, PROJECT_ID);
  assert.equal(mapped.area, "Casa");
  assert.equal(mapped.color, 1);
  assert.equal(mapped.imageUrl, "https://cdn.exemplo.com/casa.png");
  assert.equal(mapped.order, 7);
}],
  ["projectsReducer cobre set, seleção, load e replaceState", () => {
  const setState = projectsReducer(
    initialProjectsState,
    projectsActions.setProjects([storeProject()]),
  );
  assert.equal(selectProjects(setState).length, 1);

  const selected = projectsReducer(
    setState,
    projectsActions.setSelectedProjectId(PROJECT_ID),
  );
  assert.equal(selectSelectedProjectId(selected), PROJECT_ID);

  const loaded = projectsReducer(selected, projectsActions.setLoaded(true));
  assert.equal(selectProjectsLoaded(loaded), true);

  const replaced = projectsReducer(loaded, projectsActions.replaceState({
    projects: [],
    selectedProjectId: null,
    isLoaded: false,
  }));
  assert.deepEqual(replaced, initialProjectsState);
}],
  ["projectsReducer devolve a mesma referência para ação desconhecida", () => {
  const next = projectsReducer(initialProjectsState, { type: "unknown" });
  assert.equal(next, initialProjectsState);
}],
]);

testGroup("projects: sanitizeBacklogItem guarda projectId e section quando são válidos (+2)", [
  ["sanitizeBacklogItem guarda projectId e section quando são válidos", () => {
  const item = sanitizeBacklogItem({
    text: "Comprar tinta",
    projectId: PROJECT_ID,
    section: "  Esta semana ",
  });

  assert.equal(item.projectId, PROJECT_ID);
  assert.equal(item.section, "Esta semana");
}],
  ["sanitizeBacklogItem descarta projectId inválido e section vazia", () => {
  const item = sanitizeBacklogItem({
    text: "Solta",
    projectId: "não-é-uuid",
    section: "   ",
  });

  assert.equal(item.projectId, undefined);
  assert.equal(item.section, undefined);
}],
  ["excluir projeto devolve as tarefas para as Pendências (sem órfãs)", async () => {
  const { detachProjectTasks } = await import(
    "../app/features/projects/domain/projectProgress.ts"
  );

  const backlog = [
    { id: "t1", text: "Tarefa do projeto", completed: false, projectId: PROJECT_ID, section: "Esta semana" },
    { id: "t2", text: "Pendência solta", completed: false },
    { id: "t3", text: "Outro projeto", completed: false, projectId: "22222222-2222-4222-8222-222222222222" },
  ];

  const linked = detachProjectTasks(backlog, PROJECT_ID);
  assert.deepEqual(linked.map((task) => task.id), ["t1"]);

  // Aplicando o desvínculo, nenhuma tarefa fica apontando para o projeto.
  const next = backlog.map((task) => {
    const detached = linked.find((item) => item.id === task.id);
    return detached ? { ...detached } : task;
  });
  assert.equal(
    next.some((task) => task.projectId === PROJECT_ID),
    false,
  );
  // A tarefa desvinculada volta a ser uma pendência visível (sem projeto).
  assert.equal(next.find((task) => task.id === "t1").projectId, undefined);
}],
]);

testGroup("projects: sanitizeBacklogItem preserva order válido e descarta inválido (+1)", [
  ["sanitizeBacklogItem preserva order válido e descarta inválido", () => {
  assert.equal(sanitizeBacklogItem({ text: "T", order: 0 }).order, 0);
  assert.equal(sanitizeBacklogItem({ text: "T", order: 4 }).order, 4);
  assert.equal(sanitizeBacklogItem({ text: "T", order: -1 }).order, undefined);
  assert.equal(sanitizeBacklogItem({ text: "T", order: 1.5 }).order, undefined);
  assert.equal(sanitizeBacklogItem({ text: "T", order: Number.NaN }).order, undefined);
  assert.equal(
    sanitizeBacklogItem({ text: "T", order: "2" }).order,
    undefined,
  );
}],
  ["sanitizeNoteBlock preserva projectId e sourceId quando são uuids válidos", () => {
  const sourceId = "22222222-2222-4222-8222-222222222222";
  const note = sanitizeNoteBlock({
    text: "Nota",
    projectId: PROJECT_ID,
    sourceId,
  });

  assert.equal(note.projectId, PROJECT_ID);
  assert.equal(note.sourceId, sourceId);

  const invalido = sanitizeNoteBlock({
    text: "Nota",
    projectId: "não-é-uuid",
    sourceId: "também-não",
  });
  assert.equal(invalido.projectId, undefined);
  assert.equal(invalido.sourceId, undefined);
}],
]);
