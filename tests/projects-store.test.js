import test from "node:test";
import assert from "node:assert/strict";

import {
  sanitizeBacklogItem,
  sanitizeNoteBlock,
  sanitizeProject,
} from "../app/shared/utils/validation.ts";
import { toDbProjectRow, mapDbProjectRow } from "../app/api/projects.ts";
import { toProjectFromRealtimeRow } from "../app/api/projects.ts";
import {
  projectsReducer,
} from "../app/features/projects/store/reducer.ts";
import { projectsActions } from "../app/features/projects/store/actions.ts";
import { initialProjectsState } from "../app/features/projects/store/state.ts";
import {
  selectProjects,
  selectProjectsLoaded,
  selectSelectedProjectId,
} from "../app/features/projects/store/selectors.ts";

const PROJECT_ID = "11111111-1111-4111-8111-111111111111";
const USER_ID = "e0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11";

function project(overrides = {}) {
  return {
    id: PROJECT_ID,
    name: "Projeto",
    description: "",
    area: "",
    color: 0,
    archived: false,
    createdAt: "2026-12-01T10:00:00.000Z",
    updatedAt: "2026-12-01T10:00:00.000Z",
    ...overrides,
  };
}

test("sanitizeProject aplica defaults e trima os textos", () => {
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
});

test("sanitizeProject aceita link http(s) de imagem e descarta outros valores", () => {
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
});

test("sanitizeProject cai para o nome padrão quando falta nome", () => {
  assert.equal(sanitizeProject({ name: "   " }).name, "Novo projeto");
});

test("sanitizeProject normaliza cor fora da faixa e absorve número cru", () => {
  assert.equal(sanitizeProject({ color: 3 }).color, 3);
  assert.equal(sanitizeProject({ color: 9 }).color, 0);
  assert.equal(sanitizeProject({ color: -1 }).color, 0);
  assert.equal(sanitizeProject({ color: 2.5 }).color, 0);
});

test("toDbProjectRow mapeia domínio para colunas e injeta user_id", () => {
  const db = toDbProjectRow(
    project({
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
});

test("mapDbProjectRow lê colunas snake_case do banco", () => {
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
});

test("toProjectFromRealtimeRow mapeia o payload e preserva a ordem", () => {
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
});

test("projectsReducer cobre set, seleção, load e replaceState", () => {
  const setState = projectsReducer(
    initialProjectsState,
    projectsActions.setProjects([project()]),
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
});

test("projectsReducer devolve a mesma referência para ação desconhecida", () => {
  const next = projectsReducer(initialProjectsState, { type: "unknown" });
  assert.equal(next, initialProjectsState);
});

test("sanitizeBacklogItem guarda projectId e section quando são válidos", () => {
  const item = sanitizeBacklogItem({
    text: "Comprar tinta",
    projectId: PROJECT_ID,
    section: "  Esta semana ",
  });

  assert.equal(item.projectId, PROJECT_ID);
  assert.equal(item.section, "Esta semana");
});

test("sanitizeBacklogItem descarta projectId inválido e section vazia", () => {
  const item = sanitizeBacklogItem({
    text: "Solta",
    projectId: "não-é-uuid",
    section: "   ",
  });

  assert.equal(item.projectId, undefined);
  assert.equal(item.section, undefined);
});

test("excluir projeto devolve as tarefas para as Pendências (sem órfãs)", async () => {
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
});

test("sanitizeBacklogItem preserva order válido e descarta inválido", () => {
  assert.equal(sanitizeBacklogItem({ text: "T", order: 0 }).order, 0);
  assert.equal(sanitizeBacklogItem({ text: "T", order: 4 }).order, 4);
  assert.equal(sanitizeBacklogItem({ text: "T", order: -1 }).order, undefined);
  assert.equal(sanitizeBacklogItem({ text: "T", order: 1.5 }).order, undefined);
  assert.equal(sanitizeBacklogItem({ text: "T", order: Number.NaN }).order, undefined);
  assert.equal(
    sanitizeBacklogItem({ text: "T", order: "2" }).order,
    undefined,
  );
});

test("sanitizeNoteBlock preserva projectId e sourceId quando são uuids válidos", () => {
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
});
