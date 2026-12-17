import test from "node:test";
import assert from "node:assert/strict";

import {
  buildDatabaseExportCsv,
  parseDatabaseImportCsv,
} from "../app/features/settings/services/databaseTransfer.ts";
import { applyImportedDatabaseToStorage } from "../app/features/settings/store/modules/dataMaintenance.ts";

const PROJECT_ID = "11111111-1111-4111-8111-111111111111";
const SOURCE_ID = "33333333-3333-4333-8333-333333333333";

test("CSV exporta projetos e a ligação da tarefa com o projeto", () => {
  const csv = buildDatabaseExportCsv({
    routines: [],
    backlog: [
      {
        id: "b1",
        text: "Comprar tinta",
        completed: false,
        projectId: PROJECT_ID,
        section: "Esta semana",
      },
    ],
    projects: [
      {
        id: PROJECT_ID,
        name: "Reforma",
        description: "sala e cozinha",
        area: "Casa",
        color: 2,
        imageUrl: "https://cdn.exemplo.com/reforma.jpg",
        archived: false,
        createdAt: "2026-12-01T10:00:00.000Z",
        updatedAt: "2026-12-01T10:00:00.000Z",
      },
    ],
    notesByDate: {},
  });

  assert.ok(csv.includes("project,"));
  assert.ok(csv.includes("projectId,projectSection"));
  assert.ok(csv.includes("projectImageUrl"));
  assert.ok(csv.includes(",Reforma,"));
  assert.ok(csv.includes(PROJECT_ID));
});

test("CSV round-trip preserva projeto, área, cor e vínculo da tarefa", () => {
  const csv = buildDatabaseExportCsv({
    routines: [],
    backlog: [
      {
        id: "b1",
        text: "Comprar tinta",
        completed: false,
        projectId: PROJECT_ID,
        section: "Esta semana",
      },
    ],
    projects: [
      {
        id: PROJECT_ID,
        name: "Reforma",
        description: "sala e cozinha",
        area: "Casa",
        color: 2,
        imageUrl: "https://cdn.exemplo.com/reforma.jpg",
        archived: true,
        createdAt: "2026-12-01T10:00:00.000Z",
        updatedAt: "2026-12-01T10:00:00.000Z",
      },
    ],
    notesByDate: {},
  });

  const parsed = parseDatabaseImportCsv(csv);

  assert.equal(parsed.hasProjectColumns, true);
  assert.equal(parsed.projects.length, 1);
  assert.equal(parsed.projects[0].id, PROJECT_ID);
  assert.equal(parsed.projects[0].name, "Reforma");
  assert.equal(parsed.projects[0].area, "Casa");
  assert.equal(parsed.projects[0].color, 2);
  assert.equal(
    parsed.projects[0].imageUrl,
    "https://cdn.exemplo.com/reforma.jpg",
  );
  assert.equal(parsed.projects[0].archived, true);

  assert.equal(parsed.backlog.length, 1);
  assert.equal(parsed.backlog[0].projectId, PROJECT_ID);
  assert.equal(parsed.backlog[0].section, "Esta semana");
});

test("backup antigo (sem colunas de projeto) não quebra o parser", () => {
  const csv = [
    "type,id,text,completed",
    "backlog,b1,Comprar leite,false",
    "note,n1,Anotacao,false",
  ].join("\n");

  const parsed = parseDatabaseImportCsv(csv);
  assert.equal(parsed.hasProjectColumns, false);
  assert.deepEqual(parsed.projects, []);
  assert.equal(parsed.backlog.length, 1);
  assert.equal(parsed.backlog[0].projectId, undefined);
});

function createMemoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    get length() {
      return map.size;
    },
    key(index) {
      return [...map.keys()][index] ?? null;
    },
    getItem(key) {
      return map.has(key) ? map.get(key) : null;
    },
    setItem(key, value) {
      map.set(key, String(value));
    },
    removeItem(key) {
      map.delete(key);
    },
    toObject() {
      return Object.fromEntries(map.entries());
    },
  };
}

test("importar grava Agenda_projects quando o backup tem as colunas", () => {
  const storage = createMemoryStorage({ Agenda_projects: JSON.stringify([{ id: "antigo" }]) });

  applyImportedDatabaseToStorage(storage, {
    routines: [],
    backlog: [],
    notesByDate: {},
    dayMoods: [],
    dayMoodHistory: [],
    projects: [
      {
        id: PROJECT_ID,
        name: "Reforma",
        description: "",
        area: "Casa",
        color: 0,
        archived: false,
        createdAt: "",
        updatedAt: "",
      },
    ],
    hasDayMoodColumns: true,
    hasProjectColumns: true,
  });

  const saved = JSON.parse(storage.toObject().Agenda_projects);
  assert.equal(saved.length, 1);
  assert.equal(saved[0].name, "Reforma");
});

test("backup antigo preserva os projetos que já existem no dispositivo", () => {
  const existing = JSON.stringify([{ id: PROJECT_ID, name: "Reforma" }]);
  const storage = createMemoryStorage({ Agenda_projects: existing });

  applyImportedDatabaseToStorage(storage, {
    routines: [],
    backlog: [],
    notesByDate: {},
    dayMoods: [],
    dayMoodHistory: [],
    projects: [],
    hasDayMoodColumns: false,
    hasProjectColumns: false,
  });

  assert.equal(storage.toObject().Agenda_projects, existing);
});

test("CSV round-trip preserva projectId e sourceId da nota", () => {
  const csv = buildDatabaseExportCsv({
    routines: [],
    backlog: [],
    notesByDate: {
      "2026-12-16": [
        {
          id: "n1",
          text: "Tarefa do projeto",
          completed: false,
          isCheckbox: true,
          projectId: PROJECT_ID,
          sourceId: SOURCE_ID,
        },
      ],
    },
  });

  assert.ok(csv.includes("sourceId"));

  const parsed = parseDatabaseImportCsv(csv);
  const note = parsed.notesByDate["2026-12-16"][0];
  assert.equal(note.projectId, PROJECT_ID);
  assert.equal(note.sourceId, SOURCE_ID);

  // Importar para o armazenamento mantém os campos novos.
  const storage = createMemoryStorage();
  applyImportedDatabaseToStorage(storage, {
    ...parsed,
    hasDayMoodColumns: false,
    hasProjectColumns: false,
  });
  const saved = JSON.parse(storage.toObject()["Agenda_notes_2026-12-16"]);
  assert.equal(saved[0].projectId, PROJECT_ID);
  assert.equal(saved[0].sourceId, SOURCE_ID);
});

test("nota de backup antigo sem sourceId continua sem os campos", () => {
  const csv = [
    "type,id,text,completed,noteDate",
    "note,n1,Anotacao,false,2026-12-16",
  ].join("\n");

  const parsed = parseDatabaseImportCsv(csv);
  const note = parsed.notesByDate["2026-12-16"][0];
  assert.equal("projectId" in note, false);
  assert.equal("sourceId" in note, false);
});
