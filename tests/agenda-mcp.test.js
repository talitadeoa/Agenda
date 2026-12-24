import test from "node:test";
import assert from "node:assert/strict";

import {
  TABLES,
  TOOLS,
  assertColumns,
  buildNoteTree,
  buildQuery,
  buildSearchOr,
  callTool,
  computeProjectProgress,
  describeSchema,
  encodeFilter,
  readResource,
  tableDef,
  todayLocal,
} from "../scripts/agenda-mcp.mjs";

const WRITE_TOOLS = [
  "agenda_create",
  "agenda_update",
  "agenda_delete",
  "agenda_add_task",
  "agenda_toggle_task",
];

const READ_TOOLS = [
  "agenda_context",
  "agenda_schema",
  "agenda_list",
  "agenda_get",
  "agenda_search",
  "agenda_search_all",
  "agenda_day",
  "agenda_project",
  "agenda_today",
];

test("every table declares writable columns inside its readable columns", () => {
  for (const [name, def] of Object.entries(TABLES)) {
    assert.ok(def.columns.includes("id"), `${name} deve expor id`);
    for (const column of def.writable) {
      assert.ok(def.columns.includes(column), `${name}.${column} nao esta em columns`);
    }
  }
});

test("user_id is never writable", () => {
  for (const [name, def] of Object.entries(TABLES)) {
    assert.ok(!def.writable.includes("user_id"), `${name} nao pode gravar user_id`);
  }
});

test("assertColumns accepts writable columns and rejects the rest", () => {
  assert.doesNotThrow(() => assertColumns("notes", { text: "oi", date: "2026-11-24" }, "write"));
  assert.throws(() => assertColumns("notes", { user_id: "x" }, "write"), /não permitida/);
  assert.throws(() => assertColumns("notes", { nope: 1 }, "write"), /não permitida/);
});

test("tableDef rejects unknown tables listing the valid ones", () => {
  assert.equal(tableDef("notes"), TABLES.notes);
  assert.throws(() => tableDef("tarefas"), /Tabela inválida: tarefas/);
});

test("encodeFilter covers plain, null, array and operator filters", () => {
  assert.equal(encodeFilter("date", "2026-11-24"), "date=eq.2026-11-24");
  assert.equal(encodeFilter("id", null), "id=is.null");
  assert.equal(encodeFilter("id", ["a", "b"]), 'id=in.("a","b")');
  assert.equal(encodeFilter("completed", false), "completed=eq.false");
  assert.equal(
    encodeFilter("text", { op: "ilike", value: "*reunião*" }),
    "text=ilike.*reunião*",
  );
  assert.equal(encodeFilter("parent_id", { op: "is", value: null }), "parent_id=is.null");
});

test("encodeFilter rejects unknown operators", () => {
  assert.throws(() => encodeFilter("text", { op: "drop", value: "x" }), /Operador inválido/);
});

test("buildQuery validates columns, clamps limit and keeps order", () => {
  const query = buildQuery("notes", {
    filters: { date: "2026-11-24" },
    select: "id,text",
    order: "date.desc",
    limit: 900,
  });
  assert.equal(query.get("select"), "id,text");
  assert.equal(query.get("date"), "eq.2026-11-24");
  assert.equal(query.get("order"), "date.desc");
  assert.equal(query.get("limit"), "500");

  assert.throws(() => buildQuery("notes", { filters: { nope: 1 } }), /Filtro inválido/);
});

test("write tools require confirm=true in their schema", () => {
  const byName = new Map(TOOLS.map((tool) => [tool.name, tool]));
  for (const name of WRITE_TOOLS) {
    const tool = byName.get(name);
    assert.ok(tool, `${name} deve existir`);
    assert.ok(tool.inputSchema.properties.confirm, `${name} deve expor confirm`);
    assert.ok(tool.inputSchema.required.includes("confirm"), `${name} deve exigir confirm`);
  }
});

test("read tools do not ask for confirm", () => {
  const byName = new Map(TOOLS.map((tool) => [tool.name, tool]));
  for (const name of READ_TOOLS) {
    const tool = byName.get(name);
    assert.ok(tool, `${name} deve existir`);
    assert.ok(!tool.inputSchema.properties.confirm, `${name} nao deve pedir confirm`);
  }
});

test("every tool has a description and an object schema", () => {
  for (const tool of TOOLS) {
    assert.equal(typeof tool.description, "string");
    assert.ok(tool.description.length > 10, `${tool.name} sem descricao util`);
    assert.equal(tool.inputSchema.type, "object");
  }
});

test("read tools declare readOnlyHint and write tools declare destructive only on delete", () => {
  const byName = new Map(TOOLS.map((tool) => [tool.name, tool]));
  for (const name of READ_TOOLS) {
    assert.equal(byName.get(name).annotations?.readOnlyHint, true, `${name} deve ser readOnlyHint`);
  }
  for (const name of WRITE_TOOLS) {
    assert.equal(byName.get(name).annotations?.readOnlyHint, false, `${name} nao e readOnly`);
  }
  assert.equal(byName.get("agenda_delete").annotations?.destructiveHint, true);
  assert.equal(byName.get("agenda_create").annotations?.destructiveHint, false);
});

test("buildSearchOr keeps special characters inside quoted ilike values", () => {
  assert.equal(buildSearchOr(["text"], "reunião"), '(text.ilike."*reunião*")');
  assert.equal(
    buildSearchOr(["text", "note"], 'a,b)("x"\n'),
    '(text.ilike."*a,b)(\\"x\\"*",note.ilike."*a,b)(\\"x\\"*")',
  );
  assert.equal(buildSearchOr(["text"], "a\nb"), '(text.ilike."*a b*")');
});

test("describeSchema exposes columns, writable and notes per table", () => {
  const all = describeSchema();
  assert.ok(all.tables.notes);
  assert.deepEqual(all.tables.notes.columns, TABLES.notes.columns);
  assert.deepEqual(all.tables.notes.writable, TABLES.notes.writable);
  assert.ok(all.tables.notes.notes.length > 0);

  const single = describeSchema("projects");
  assert.equal(single.columns.includes("name"), true);
  assert.equal(all.tables.metas, undefined);
  assert.throws(() => describeSchema("metas"), /Tabela inválida/);
  assert.throws(() => describeSchema("tarefas"), /Tabela inválida/);
});

test("buildNoteTree nests subtasks under their parents", () => {
  const notes = [
    { id: "p1", text: "pai", parent_id: null },
    { id: "c1", text: "filha", parent_id: "p1" },
    { id: "p2", text: "outro pai", parent_id: null },
  ];
  const tree = buildNoteTree(notes);
  assert.deepEqual(
    tree.map((node) => [node.id, node.children.map((child) => child.id)]),
    [
      ["p1", ["c1"]],
      ["p2", []],
    ],
  );
});

test("computeProjectProgress derives completed/total and null ratio for empty projects", () => {
  assert.deepEqual(computeProjectProgress([]), { completed: 0, total: 0, ratio: null });
  assert.deepEqual(
    computeProjectProgress([{ completed: true }, { completed: false }]),
    { completed: 1, total: 2, ratio: 0.5 },
  );
});

test("dry_run previews writes without touching the network or requiring confirm", async () => {
  const preview = await callTool("agenda_create", {
    table: "notes",
    data: { text: "teste" },
    confirm: false,
    dry_run: true,
  });
  assert.equal(preview.dry_run, true);
  assert.equal(preview.action, "create");
  assert.equal(preview.table, "notes");
  assert.equal(preview.data.text, "teste");

  await assert.rejects(
    callTool("agenda_create", {
      table: "notes",
      data: { nope: 1 },
      confirm: false,
      dry_run: true,
    }),
    /não permitida/,
  );

  const togglePreview = await callTool("agenda_toggle_task", {
    id: "abc",
    confirm: false,
    dry_run: true,
  });
  assert.equal(togglePreview.completed, "(inverte)");
});

test("resources expose docs and schema", () => {
  const schema = readResource("agenda://schema");
  assert.equal(schema.mimeType, "application/json");
  assert.match(schema.text, /"notes"/);

  const agents = readResource("agenda://docs/agents");
  assert.equal(agents.mimeType, "text/markdown");
  assert.match(agents.text, /Agenda/);

  assert.throws(() => readResource("agenda://nope"), /Resource desconhecido/);
});

test("todayLocal returns an ISO date in America/Sao_Paulo", () => {
  const today = todayLocal();
  assert.match(today, /^\d{4}-\d{2}-\d{2}$/);
  const expected = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(
    new Date(),
  );
  assert.equal(today, expected);
});
