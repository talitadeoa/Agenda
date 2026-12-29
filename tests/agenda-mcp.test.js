import test from "node:test";
import assert from "node:assert/strict";
import { Readable } from "node:stream";

import handler from "../api/mcp.js";
import {
  extractBearerToken,
  handleMcpRequest,
  isAuthorized,
} from "../scripts/agenda-mcp-http.mjs";

import {
  TABLES,
  TOOLS,
  assertColumns,
  attachProjectTaskSchedules,
  buildNoteTree,
  buildQuery,
  buildSearchOr,
  callTool,
  computeAgendaStats,
  computeProjectProgress,
  describeSchema,
  encodeFilter,
  findProjectTaskScheduleCandidates,
  mainMoonPhaseForDate,
  normalizeScheduleDate,
  planProjectTaskSchedule,
  readResource,
  resolveBacklogTask,
  resolveStatsWindow,
  sanitizeProjectImageUrl,
  tableDef,
  todayLocal,
} from "../scripts/agenda-mcp.mjs";
import { testGroup } from "./helpers/test.js";

const WRITE_TOOLS = [
  "agenda_create",
  "agenda_update",
  "agenda_delete",
  "agenda_add_task",
  "agenda_toggle_task",
  "agenda_create_project",
  "agenda_update_project",
  "agenda_set_project_image",
  "agenda_schedule_project_task",
  "agenda_set_farol",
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
  "agenda_stats",
  "agenda_today",
  "agenda_farol",
];

testGroup("agenda-mcp: every table declares writable columns inside its readable columns (+2)", [
  ["every table declares writable columns inside its readable columns", () => {
  for (const [name, def] of Object.entries(TABLES)) {
    assert.ok(def.columns.includes("id"), `${name} deve expor id`);
    for (const column of def.writable) {
      assert.ok(def.columns.includes(column), `${name}.${column} nao esta em columns`);
    }
  }
}],
  ["user_id is never writable", () => {
  for (const [name, def] of Object.entries(TABLES)) {
    assert.ok(!def.writable.includes("user_id"), `${name} nao pode gravar user_id`);
  }
}],
  ["assertColumns accepts writable columns and rejects the rest", () => {
  assert.doesNotThrow(() => assertColumns("notes", { text: "oi", date: "2026-11-24" }, "write"));
  assert.throws(() => assertColumns("notes", { user_id: "x" }, "write"), /não permitida/);
  assert.throws(() => assertColumns("notes", { nope: 1 }, "write"), /não permitida/);
}],
]);

testGroup("agenda-mcp: tableDef rejects unknown tables listing the valid ones (+2)", [
  ["tableDef rejects unknown tables listing the valid ones", () => {
  assert.equal(tableDef("notes"), TABLES.notes);
  assert.throws(() => tableDef("tarefas"), /Tabela inválida: tarefas/);
}],
  ["encodeFilter covers plain, null, array and operator filters", () => {
  assert.equal(encodeFilter("date", "2026-11-24"), "date=eq.2026-11-24");
  assert.equal(encodeFilter("id", null), "id=is.null");
  assert.equal(encodeFilter("id", ["a", "b"]), 'id=in.("a","b")');
  assert.equal(encodeFilter("completed", false), "completed=eq.false");
  assert.equal(
    encodeFilter("text", { op: "ilike", value: "*reunião*" }),
    "text=ilike.*reunião*",
  );
  assert.equal(encodeFilter("parent_id", { op: "is", value: null }), "parent_id=is.null");
}],
  ["encodeFilter rejects unknown operators", () => {
  assert.throws(() => encodeFilter("text", { op: "drop", value: "x" }), /Operador inválido/);
}],
]);

testGroup("agenda-mcp: buildQuery validates columns, clamps limit and keeps order (+2)", [
  ["buildQuery validates columns, clamps limit and keeps order", () => {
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
}],
  ["write tools require confirm=true in their schema", () => {
  const byName = new Map(TOOLS.map((tool) => [tool.name, tool]));
  for (const name of WRITE_TOOLS) {
    const tool = byName.get(name);
    assert.ok(tool, `${name} deve existir`);
    assert.ok(tool.inputSchema.properties.confirm, `${name} deve expor confirm`);
    assert.ok(tool.inputSchema.required.includes("confirm"), `${name} deve exigir confirm`);
  }
}],
  ["read tools do not ask for confirm", () => {
  const byName = new Map(TOOLS.map((tool) => [tool.name, tool]));
  for (const name of READ_TOOLS) {
    const tool = byName.get(name);
    assert.ok(tool, `${name} deve existir`);
    assert.ok(!tool.inputSchema.properties.confirm, `${name} nao deve pedir confirm`);
  }
}],
]);

testGroup("agenda-mcp: every tool has a description and an object schema (+2)", [
  ["every tool has a description and an object schema", () => {
  for (const tool of TOOLS) {
    assert.equal(typeof tool.description, "string");
    assert.ok(tool.description.length > 10, `${tool.name} sem descricao util`);
    assert.equal(tool.inputSchema.type, "object");
  }
}],
  ["read tools declare readOnlyHint and write tools declare destructive only on delete", () => {
  const byName = new Map(TOOLS.map((tool) => [tool.name, tool]));
  for (const name of READ_TOOLS) {
    assert.equal(byName.get(name).annotations?.readOnlyHint, true, `${name} deve ser readOnlyHint`);
  }
  for (const name of WRITE_TOOLS) {
    assert.equal(byName.get(name).annotations?.readOnlyHint, false, `${name} nao e readOnly`);
  }
  assert.equal(byName.get("agenda_delete").annotations?.destructiveHint, true);
  assert.equal(byName.get("agenda_create").annotations?.destructiveHint, false);
}],
  ["buildSearchOr keeps special characters inside quoted ilike values", () => {
  assert.equal(buildSearchOr(["text"], "reunião"), '(text.ilike."*reunião*")');
  assert.equal(
    buildSearchOr(["text", "note"], 'a,b)("x"\n'),
    '(text.ilike."*a,b)(\\"x\\"*",note.ilike."*a,b)(\\"x\\"*")',
  );
  assert.equal(buildSearchOr(["text"], "a\nb"), '(text.ilike."*a b*")');
}],
]);

testGroup("agenda-mcp: describeSchema exposes columns, writable and notes per table (+2)", [
  ["describeSchema exposes columns, writable and notes per table", () => {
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
}],
  ["buildNoteTree nests subtasks under their parents", () => {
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
}],
  ["computeProjectProgress derives completed/total and null ratio for empty projects", () => {
  assert.deepEqual(computeProjectProgress([]), { completed: 0, total: 0, ratio: null });
  assert.deepEqual(
    computeProjectProgress([{ completed: true }, { completed: false }]),
    { completed: 1, total: 2, ratio: 0.5 },
  );
}],
]);

testGroup("agenda-mcp: dry_run previews writes without touching the network or requiring confirm (+2)", [
  ["dry_run previews writes without touching the network or requiring confirm", async () => {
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
}],
  ["projects expose image_url as writable and sanitize http(s) links", () => {
  assert.ok(TABLES.projects.columns.includes("image_url"));
  assert.ok(TABLES.projects.writable.includes("image_url"));
  assert.equal(
    sanitizeProjectImageUrl("https://exemplo.com/foto.jpg"),
    "https://exemplo.com/foto.jpg",
  );
  assert.equal(sanitizeProjectImageUrl("javascript:alert(1)"), "");
  assert.equal(sanitizeProjectImageUrl("data:image/png;base64,abc"), "");
  assert.equal(sanitizeProjectImageUrl("https://exemplo.com/a b.jpg"), "");
  assert.equal(sanitizeProjectImageUrl(""), "");
  assert.equal(sanitizeProjectImageUrl(null), "");
}],
  ["project tools preview writes with dry_run and validate fields without network", async () => {
  const created = await callTool("agenda_create_project", {
    name: "Reforma",
    area: "Casa",
    color: 2,
    image_url: "https://exemplo.com/capa.jpg",
    confirm: false,
    dry_run: true,
  });
  assert.equal(created.dry_run, true);
  assert.equal(created.action, "create");
  assert.equal(created.table, "projects");
  assert.equal(created.data.name, "Reforma");
  assert.equal(created.data.image_url, "https://exemplo.com/capa.jpg");

  const updated = await callTool("agenda_update_project", {
    project_name: "Reforma",
    archived: true,
    color: 4,
    confirm: false,
    dry_run: true,
  });
  assert.equal(updated.action, "update");
  assert.equal(updated.project_name, "Reforma");
  assert.deepEqual(updated.data, { color: 4, archived: true });

  const removed = await callTool("agenda_set_project_image", {
    id: "p1",
    image_url: "",
    confirm: false,
    dry_run: true,
  });
  assert.equal(removed.data.image_url, "");

  const changed = await callTool("agenda_set_project_image", {
    id: "p1",
    image_url: " https://exemplo.com/nova.png ",
    confirm: false,
    dry_run: true,
  });
  assert.equal(changed.data.image_url, "https://exemplo.com/nova.png");

  await assert.rejects(
    callTool("agenda_set_project_image", {
      id: "p1",
      image_url: "javascript:alert(1)",
      confirm: false,
      dry_run: true,
    }),
    /image_url inválida/,
  );
  await assert.rejects(
    callTool("agenda_update_project", {
      id: "p1",
      color: 9,
      confirm: false,
      dry_run: true,
    }),
    /color deve ser/,
  );
  await assert.rejects(
    callTool("agenda_update_project", {
      id: "p1",
      confirm: false,
      dry_run: true,
    }),
    /Nada para atualizar/,
  );
}],
]);

testGroup("agenda-mcp: normalizeScheduleDate accepts real dates and treats empty as clear (+2)", [
  ["normalizeScheduleDate accepts real dates and treats empty as clear", () => {
  assert.equal(normalizeScheduleDate("2027-01-05"), "2027-01-05");
  assert.equal(normalizeScheduleDate(" 2027-01-05 "), "2027-01-05");
  assert.equal(normalizeScheduleDate(""), null);
  assert.equal(normalizeScheduleDate(null), null);
  assert.equal(normalizeScheduleDate(undefined), null);
  assert.throws(() => normalizeScheduleDate("05/01/2027"), /date inválida/);
  assert.throws(() => normalizeScheduleDate("2027-02-30"), /data real/);
}],
  ["resolveBacklogTask resolves by id, exact text and case-insensitive fallback", () => {
  const tasks = [
    { id: "t1", text: "Prazos", project_id: "p1" },
    { id: "t2", text: "Revisar", project_id: "p1" },
    { id: "t3", text: "Outro", project_id: "p2" },
  ];
  assert.equal(resolveBacklogTask(tasks, { taskId: "t2" }).id, "t2");
  assert.equal(resolveBacklogTask(tasks, { text: " prazos " }).id, "t1");
  assert.equal(resolveBacklogTask(tasks, { text: "REVISAR" }).id, "t2");
  assert.throws(() => resolveBacklogTask(tasks, { taskId: "x" }), /não encontrada/);
  assert.throws(() => resolveBacklogTask(tasks, { text: "nada" }), /Nenhuma tarefa/);
  assert.throws(
    () =>
      resolveBacklogTask(
        [
          { id: "a", text: "Igual", project_id: "p1" },
          { id: "b", text: "Igual", project_id: "p1" },
        ],
        { text: "igual" },
      ),
    /Mais de uma tarefa/,
  );
}],
  ["attachProjectTaskSchedules maps scheduled_date from parent source_id notes", () => {
  const tasks = [
    { id: "t1", text: "a" },
    { id: "t2", text: "b" },
  ];
  const notes = [
    { id: "n1", parent_id: null, source_id: "t1", date: "2027-01-05" },
    { id: "n2", parent_id: null, source_id: "t1", date: "2027-02-05" },
    { id: "n3", parent_id: "n1", source_id: "t1", date: "2027-01-05" },
    { id: "n4", parent_id: null, source_id: null, date: "2027-01-06" },
  ];
  const attached = attachProjectTaskSchedules(tasks, notes);
  assert.deepEqual(attached[0], {
    ...tasks[0],
    scheduled_date: "2027-01-05",
    scheduled_note_id: "n1",
  });
  assert.deepEqual(attached[1], {
    ...tasks[1],
    scheduled_date: null,
    scheduled_note_id: null,
  });
}],
]);

testGroup("agenda-mcp: findProjectTaskScheduleCandidates finds linked notes and orphan same-text notes (+2)", [
  ["findProjectTaskScheduleCandidates finds linked notes and orphan same-text notes", () => {
  const task = { id: "t-new", project_id: "p1", text: "Prazos" };
  const parentNotes = [
    { id: "linked", parent_id: null, project_id: "p1", source_id: "t-new", text: "Outro" },
    { id: "orphan", parent_id: null, project_id: "p1", source_id: "t-old", text: "Prazos" },
    { id: "loose", parent_id: null, project_id: "p1", source_id: null, text: "Prazos" },
    { id: "other", parent_id: null, project_id: "p2", source_id: "t-old", text: "Prazos" },
    { id: "child", parent_id: "orphan", project_id: "p1", source_id: "t-old", text: "Prazos" },
  ];
  const { linked, orphans, candidates } = findProjectTaskScheduleCandidates({
    task,
    liveTaskIds: ["t-new", "t-other"],
    parentNotes,
  });
  assert.deepEqual(linked.map((note) => note.id), ["linked"]);
  assert.deepEqual(orphans.map((note) => note.id), ["orphan"]);
  assert.deepEqual(candidates.map((note) => note.id), ["linked", "orphan"]);
}],
  ["planProjectTaskSchedule creates linked parent and subtasks without duplicating", () => {
  const task = {
    id: "t1",
    project_id: "p1",
    text: "Live",
    completed: false,
    subtasks: [
      { id: "s1", text: "Testar", completed: true },
      { id: "s2", text: "  ", completed: false },
      { id: "s3", text: "Publicar", completed: false },
    ],
  };
  const plan = planProjectTaskSchedule({
    task,
    date: "2027-01-19",
    liveTaskIds: ["t1"],
    parentNotes: [],
    childNotes: [],
    newParentId: "n-new",
    newChildIds: ["c1", "c2"],
    order: 4,
  });
  assert.equal(plan.action, "create");
  assert.equal(plan.note_id, "n-new");
  assert.deepEqual(plan.parent_insert, {
    id: "n-new",
    date: "2027-01-19",
    text: "Live",
    is_checkbox: true,
    completed: false,
    completed_at: null,
    parent_id: null,
    project_id: "p1",
    source_id: "t1",
    order: 4,
  });
  assert.equal(plan.child_inserts.length, 2);
  assert.deepEqual(
    plan.child_inserts.map((child) => [
      child.id,
      child.parent_id,
      child.source_id,
      child.date,
      child.order,
      child.completed,
    ]),
    [
      ["c1", "n-new", null, "2027-01-19", 5, true],
      ["c2", "n-new", null, "2027-01-19", 6, false],
    ],
  );
  assert.deepEqual(plan.delete_parent_ids, []);
}],
  ["planProjectTaskSchedule moves parent and children dates together", () => {
  const task = { id: "t1", project_id: "p1", text: "Live" };
  const parentNotes = [
    { id: "n1", date: "2027-01-05", text: "Live", parent_id: null, project_id: "p1", source_id: "t1" },
  ];
  const childNotes = [
    { id: "c1", date: "2027-01-05", parent_id: "n1", project_id: "p1", source_id: null },
    { id: "c2", date: "2027-01-05", parent_id: "n1", project_id: "p1", source_id: "s3" },
  ];
  const plan = planProjectTaskSchedule({
    task,
    date: "2027-01-10",
    liveTaskIds: ["t1"],
    parentNotes,
    childNotes,
  });
  assert.equal(plan.action, "moved");
  assert.equal(plan.note_id, "n1");
  assert.deepEqual(plan.parent_update, { id: "n1", data: { date: "2027-01-10" } });
  assert.deepEqual(plan.child_updates, [
    { id: "c1", data: { date: "2027-01-10" } },
    { id: "c2", data: { date: "2027-01-10" } },
  ]);
  assert.deepEqual(plan.children, [
    { id: "c1", date: "2027-01-10" },
    { id: "c2", date: "2027-01-10" },
  ]);

  const same = planProjectTaskSchedule({
    task,
    date: "2027-01-05",
    liveTaskIds: ["t1"],
    parentNotes,
    childNotes,
  });
  assert.equal(same.action, "unchanged");
  assert.equal(same.parent_update, null);
  assert.deepEqual(same.child_updates, []);
}],
]);

testGroup("agenda-mcp: planProjectTaskSchedule adopts orphan scheduled note instead of creating duplicate (+2)", [
  ["planProjectTaskSchedule adopts orphan scheduled note instead of creating duplicate", () => {
  const task = { id: "t-new", project_id: "p1", text: "Prazos" };
  const parentNotes = [
    { id: "orphan", date: "2027-01-05", text: "Prazos", parent_id: null, project_id: "p1", source_id: "t-old" },
    { id: "loose", date: "2027-01-06", text: "Prazos", parent_id: null, project_id: "p1", source_id: null },
  ];
  const childNotes = [{ id: "c1", date: "2027-01-05", parent_id: "orphan", project_id: "p1" }];
  const plan = planProjectTaskSchedule({
    task,
    date: "2027-02-01",
    liveTaskIds: ["t-new"],
    parentNotes,
    childNotes,
  });
  assert.equal(plan.action, "linked");
  assert.equal(plan.note_id, "orphan");
  assert.equal(plan.relinked_from, "t-old");
  assert.deepEqual(plan.parent_update, {
    id: "orphan",
    data: { date: "2027-02-01", source_id: "t-new" },
  });
  assert.deepEqual(plan.child_updates, [{ id: "c1", data: { date: "2027-02-01" } }]);
  assert.equal(plan.parent_insert, null);
  assert.deepEqual(plan.delete_parent_ids, []);
}],
  ["planProjectTaskSchedule dedupes repeated schedules preferring the target date", () => {
  const task = { id: "t1", project_id: "p1", text: "Live" };
  const parentNotes = [
    { id: "a", date: "2027-01-05", text: "Live", parent_id: null, project_id: "p1", source_id: "t1" },
    { id: "b", date: "2027-01-10", text: "Live", parent_id: null, project_id: "p1", source_id: "t1" },
  ];
  const childNotes = [{ id: "ca", date: "2027-01-05", parent_id: "a", project_id: "p1" }];
  const plan = planProjectTaskSchedule({
    task,
    date: "2027-01-10",
    liveTaskIds: ["t1"],
    parentNotes,
    childNotes,
  });
  assert.equal(plan.action, "updated");
  assert.equal(plan.note_id, "b");
  assert.equal(plan.parent_update, null);
  assert.deepEqual(plan.delete_parent_ids, ["a"]);
  assert.deepEqual(plan.delete_child_ids, ["ca"]);
}],
  ["planProjectTaskSchedule clears dates deleting parent and children notes", () => {
  const task = { id: "t1", project_id: "p1", text: "Live" };
  const parentNotes = [
    { id: "n1", date: "2027-01-05", text: "Live", parent_id: null, project_id: "p1", source_id: "t1" },
  ];
  const childNotes = [{ id: "c1", date: "2027-01-05", parent_id: "n1", project_id: "p1" }];
  const plan = planProjectTaskSchedule({
    task,
    date: "",
    liveTaskIds: ["t1"],
    parentNotes,
    childNotes,
  });
  assert.equal(plan.action, "clear");
  assert.equal(plan.date, null);
  assert.deepEqual(plan.delete_parent_ids, ["n1"]);
  assert.deepEqual(plan.delete_child_ids, ["c1"]);

  const none = planProjectTaskSchedule({
    task,
    date: null,
    liveTaskIds: ["t1"],
    parentNotes: [],
    childNotes: [],
  });
  assert.equal(none.action, "unchanged");
  assert.deepEqual(none.delete_parent_ids, []);

  assert.throws(
    () =>
      planProjectTaskSchedule({
        task: { id: "b1", project_id: null, text: "Solto" },
        date: "2027-01-05",
      }),
    /não pertence a um projeto/,
  );
}],
]);

testGroup("agenda-mcp: schedule tool validates date and task identity before network (+2)", [
  ["schedule tool validates date and task identity before network", async () => {
  await assert.rejects(
    callTool("agenda_schedule_project_task", {
      task_id: "x",
      date: "2026-02-30",
      confirm: false,
      dry_run: true,
    }),
    /date inválida/,
  );
  await assert.rejects(
    callTool("agenda_schedule_project_task", {
      date: "2027-01-05",
      confirm: false,
      dry_run: true,
    }),
    /Informe task_id ou text/,
  );
  await assert.rejects(
    callTool("agenda_schedule_project_task", {
      text: "x",
      date: "2027-01-05",
      confirm: false,
      dry_run: true,
    }),
    /Informe project_id ou project_name/,
  );
}],
  ["resolveStatsWindow resolves presets, offsets and custom ranges", () => {
  assert.deepEqual(
    resolveStatsWindow({ preset: "30d", offset: 0, today: "2026-12-25" }),
    { preset: "30d", startDate: "2026-11-26", endDate: "2026-12-25" },
  );
  assert.deepEqual(
    resolveStatsWindow({ preset: "30d", offset: 1, today: "2026-12-25" }),
    { preset: "30d", startDate: "2026-10-27", endDate: "2026-11-25" },
  );
  assert.deepEqual(
    resolveStatsWindow({ preset: "all", offset: 0, today: "2026-12-25" }),
    { preset: "all", startDate: null, endDate: "2026-12-25" },
  );
  assert.deepEqual(
    resolveStatsWindow({
      startDate: "2026-12-21",
      endDate: "2026-12-25",
      today: "2026-12-25",
    }),
    { preset: "custom", startDate: "2026-12-21", endDate: "2026-12-25" },
  );
  assert.throws(() => resolveStatsWindow({ preset: "nope" }), /preset inválido/);
}],
  ["computeAgendaStats returns digested tasks, routines and mood stats", () => {
  const stats = computeAgendaStats({
    notes: [
      {
        id: "n1",
        date: "2026-12-24",
        text: "Estudar violão",
        is_checkbox: true,
        completed: true,
        routine_id: null,
        parent_id: null,
      },
      {
        id: "n2",
        date: "2026-12-25",
        text: "Estudar violão",
        is_checkbox: true,
        completed: false,
        routine_id: null,
        parent_id: null,
      },
      {
        id: "n3",
        date: "2026-12-25",
        text: "Nota livre sem checkbox",
        is_checkbox: false,
        completed: false,
        routine_id: null,
        parent_id: null,
      },
      {
        id: "r1-parent",
        date: "2026-12-24",
        text: "Yoga",
        is_checkbox: true,
        completed: true,
        routine_id: "r1",
        parent_id: null,
      },
      {
        id: "r1-sub",
        date: "2026-12-24",
        text: "Alongar",
        is_checkbox: true,
        completed: true,
        routine_id: "r1",
        parent_id: "r1-parent",
      },
    ],
    routines: [
      {
        id: "r1",
        text: "Yoga",
        type: "daily",
        frequency_config: { days: [0, 1, 2, 3, 4, 5, 6] },
        subtasks: [{ id: "s1", text: "Alongar" }],
        start_date: "2026-12-01",
      },
    ],
    dayMoods: [
      {
        id: "m1",
        date: "2026-12-24",
        emoji: "🙂",
        note: "Dia produtivo",
        updated_at: "2026-12-24T20:00:00.000Z",
      },
    ],
    dayMoodHistory: [
      {
        id: "h1",
        date: "2026-12-24",
        emoji: "🙂",
        note: "Dia produtivo",
        selected_at: "2026-12-24T20:00:00.000Z",
      },
    ],
    startDate: "2026-12-21",
    endDate: "2026-12-25",
    granularity: "day",
  });

  assert.equal(stats.period.granularity, "day");
  assert.equal(stats.period.start_date, "2026-12-21");
  assert.equal(stats.period.end_date, "2026-12-25");
  assert.equal(stats.period.days_in_range, 5);

  assert.equal(stats.tasks.total_created, 2);
  assert.equal(stats.tasks.total_completed, 1);
  assert.equal(stats.tasks.completion_rate, 0.5);
  assert.equal(stats.tasks.by_bucket.length, 5);
  assert.equal(stats.tasks.completed_by_weekday.quinta, 1);
  assert.equal(stats.tasks.top_words[0].word, "estudar");
  assert.equal(stats.tasks.top_words[0].count, 2);

  assert.equal(stats.moon.productivity.length, 4);
  assert.deepEqual(
    stats.moon.productivity.map((entry) => entry.phase),
    ["nova", "crescente", "cheia", "minguante"],
  );
  assert.equal(
    stats.moon.productivity.reduce((sum, entry) => sum + entry.completed, 0),
    1,
  );
  assert.equal(
    stats.moon.words_by_phase.reduce(
      (sum, group) => sum + group.words.reduce((inner, word) => inner + word.count, 0),
      0,
    ),
    4,
  );
  const phase = mainMoonPhaseForDate("2026-12-24");
  assert.ok(["nova", "crescente", "cheia", "minguante"].includes(phase));
  assert.ok(stats.moon.all_words.some((word) => word.word === "estudar"));

  assert.equal(stats.routines.length, 1);
  assert.equal(stats.routines[0].text, "Yoga");
  assert.equal(stats.routines[0].completed, 1);
  assert.equal(stats.routines[0].expected, 5);
  assert.equal(stats.routines[0].rate, 0.2);
  assert.equal(stats.routines[0].subtask_completed, 1);
  assert.equal(stats.routines[0].subtask_expected, 5);
  assert.equal(stats.routine_subtasks[0].text, "Alongar");
  assert.equal(stats.routine_subtasks[0].total, 1);

  assert.equal(stats.mood.total_selections, 1);
  assert.equal(stats.mood.days_with_emoji, 1);
  assert.equal(stats.mood.unique_emojis, 1);
  assert.equal(stats.mood.frequency[0].emoji, "🙂");
  assert.equal(stats.mood.notes[0].note, "Dia produtivo");
  assert.equal(stats.mood.note_rate, 0.2);
}],
]);

testGroup("agenda-mcp: resources expose docs and schema (+1)", [
  ["resources expose docs and schema", () => {
  const schema = readResource("agenda://schema");
  assert.equal(schema.mimeType, "application/json");
  assert.match(schema.text, /"notes"/);

  const agents = readResource("agenda://docs/agents");
  assert.equal(agents.mimeType, "text/markdown");
  assert.match(agents.text, /Agenda/);

  assert.throws(() => readResource("agenda://nope"), /Resource desconhecido/);
}],
  ["todayLocal returns an ISO date in America/Sao_Paulo", () => {
  const today = todayLocal();
  assert.match(today, /^\d{4}-\d{2}-\d{2}$/);
  const expected = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(
    new Date(),
  );
  assert.equal(today, expected);
}],
]);


const TOKEN = "token-de-teste";
const ENDPOINT = "https://agenda.example.com/mcp";

function post(body, headers = {}) {
  return new Request(ENDPOINT, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
      authorization: `Bearer ${TOKEN}`,
      ...headers,
    },
    body: JSON.stringify(body),
  });
}

function initializeRequest() {
  return post({
    jsonrpc: "2.0",
    id: 1,
    method: "initialize",
    params: {
      protocolVersion: "2025-06-18",
      capabilities: {},
      clientInfo: { name: "teste", version: "1.0.0" },
    },
  });
}

testGroup("agenda-mcp: extractBearerToken accepts Bearer case-insensitively and rejects other schemes (+2)", [
  ["extractBearerToken accepts Bearer case-insensitively and rejects other schemes", () => {
  assert.equal(extractBearerToken("Bearer abc"), "abc");
  assert.equal(extractBearerToken("bearer   abc  "), "abc");
  assert.equal(extractBearerToken("Basic abc"), "");
  assert.equal(extractBearerToken(undefined), "");
}],
  ["isAuthorized checks Authorization Bearer and X-API-Key", () => {
  const bearer = new Request(ENDPOINT, { headers: { authorization: `Bearer ${TOKEN}` } });
  const apiKey = new Request(ENDPOINT, { headers: { "x-api-key": TOKEN } });
  const wrong = new Request(ENDPOINT, { headers: { authorization: "Bearer nope" } });
  const none = new Request(ENDPOINT);

  assert.equal(isAuthorized(bearer, TOKEN), true);
  assert.equal(isAuthorized(apiKey, TOKEN), true);
  assert.equal(isAuthorized(wrong, TOKEN), false);
  assert.equal(isAuthorized(none, TOKEN), false);
  assert.equal(isAuthorized(bearer, ""), false);
}],
  ["remote handler fails closed without MCP_AUTH_TOKEN", async () => {
  const response = await handleMcpRequest(initializeRequest(), { token: "" });
  assert.equal(response.status, 503);
  assert.match((await response.json()).error, /MCP_AUTH_TOKEN/);
}],
]);

testGroup("agenda-mcp: remote handler rejects missing or wrong token with 401 and WWW-Authenticate (+2)", [
  ["remote handler rejects missing or wrong token with 401 and WWW-Authenticate", async () => {
  const missing = await handleMcpRequest(
    post({ jsonrpc: "2.0", id: 1, method: "initialize", params: {} }, { authorization: "" }),
    { token: TOKEN },
  );
  assert.equal(missing.status, 401);
  assert.match(missing.headers.get("www-authenticate") || "", /Bearer/);

  const wrong = await handleMcpRequest(
    post(
      { jsonrpc: "2.0", id: 1, method: "initialize", params: {} },
      { authorization: "Bearer errado" },
    ),
    { token: TOKEN },
  );
  assert.equal(wrong.status, 401);
}],
  ["remote handler rejects non-POST methods with 405 and Allow: POST", async () => {
  const get = new Request(ENDPOINT, {
    method: "GET",
    headers: { authorization: `Bearer ${TOKEN}`, accept: "text/event-stream" },
  });
  const response = await handleMcpRequest(get, { token: TOKEN });
  assert.equal(response.status, 405);
  assert.equal(response.headers.get("allow"), "POST");
}],
  ["remote handler answers initialize over stateless Streamable HTTP", async () => {
  const response = await handleMcpRequest(initializeRequest(), { token: TOKEN });
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") || "", /application\/json/);
  const payload = await response.json();
  assert.equal(payload.result.serverInfo.name, "agenda");
  assert.ok(payload.result.capabilities.tools);
}],
]);

test("remote handler exposes tools/list and requires auth for it too", async () => {
  const unauthorized = await handleMcpRequest(
    post({ jsonrpc: "2.0", id: 2, method: "tools/list", params: {} }, { authorization: "" }),
    { token: TOKEN },
  );
  assert.equal(unauthorized.status, 401);

  const response = await handleMcpRequest(
    post({ jsonrpc: "2.0", id: 2, method: "tools/list", params: {} }),
    { token: TOKEN },
  );
  assert.equal(response.status, 200);
  const payload = await response.json();
  const names = payload.result.tools.map((tool) => tool.name);
  assert.ok(names.includes("agenda_today"));
  assert.ok(names.includes("agenda_schema"));
});

function invokeVercelHandler({ method = "POST", body, headers = {} }) {
  return new Promise((resolve) => {
    const req = Readable.from(body ? [Buffer.from(body)] : []);
    Object.assign(req, {
      method,
      url: "/api/mcp",
      headers: { host: "agenda.example.com", ...headers },
    });
    const res = {
      statusCode: 0,
      headers: {},
      setHeader(key, value) {
        this.headers[key.toLowerCase()] = value;
      },
      end(payload) {
        resolve({
          status: this.statusCode,
          headers: this.headers,
          text: payload?.toString() || "",
        });
      },
    };
    handler(req, res);
  });
}

testGroup("agenda-mcp: Vercel Node handler bridges request/response and fails closed without token (+1)", [
  ["Vercel Node handler bridges request/response and fails closed without token", async () => {
  const previous = process.env.MCP_AUTH_TOKEN;
  delete process.env.MCP_AUTH_TOKEN;
  try {
    const response = await invokeVercelHandler({ body: "{}" });
    assert.equal(response.status, 503);
    assert.match(response.text, /MCP_AUTH_TOKEN/);
  } finally {
    if (previous !== undefined) process.env.MCP_AUTH_TOKEN = previous;
  }
}],
  ["Vercel Node handler answers initialize with bearer token", async () => {
  const previous = process.env.MCP_AUTH_TOKEN;
  process.env.MCP_AUTH_TOKEN = TOKEN;
  try {
    const response = await invokeVercelHandler({
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "initialize",
        params: {
          protocolVersion: "2025-06-18",
          capabilities: {},
          clientInfo: { name: "teste", version: "1.0.0" },
        },
      }),
      headers: {
        authorization: `Bearer ${TOKEN}`,
        "content-type": "application/json",
        accept: "application/json, text/event-stream",
      },
    });
    assert.equal(response.status, 200);
    assert.match(response.headers["content-type"] || "", /application\/json/);
    assert.match(response.text, /"name":"agenda"/);
  } finally {
    if (previous === undefined) delete process.env.MCP_AUTH_TOKEN;
    else process.env.MCP_AUTH_TOKEN = previous;
  }
}],
]);
