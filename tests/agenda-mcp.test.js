import test from "node:test";
import assert from "node:assert/strict";

import {
  TABLES,
  TOOLS,
  assertColumns,
  buildQuery,
  encodeFilter,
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

const READ_TOOLS = ["agenda_context", "agenda_list", "agenda_get", "agenda_search", "agenda_today"];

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

test("todayLocal returns an ISO date in America/Sao_Paulo", () => {
  const today = todayLocal();
  assert.match(today, /^\d{4}-\d{2}-\d{2}$/);
  const expected = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(
    new Date(),
  );
  assert.equal(today, expected);
});
