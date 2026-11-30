import test from "node:test";
import assert from "node:assert/strict";

import {
  buildRoutineNotes,
  buildRoutineTemplatesForDate,
  syncRoutineNotesForDate,
  syncRoutineTemplateNotes,
} from "../app/features/notes/domain/routineGeneration.ts";

const ROUTINE_ID = "d0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11";
const OTHER_ROUTINE_ID = "d0eebc99-9c0b-4ef8-bb6d-6bb9bd380b22";
const SUB_A = "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11";
const SUB_B = "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380b11";
const DAY = "2026-11-27";

const ROUTINE = {
  id: ROUTINE_ID,
  text: "Academia",
  type: "daily",
  days: [1, 2, 3, 4, 5],
  subtasks: [
    { id: SUB_A, text: "Aquecer" },
    { id: SUB_B, text: "Alongar" },
  ],
};

test("buildRoutineNotes é idempotente: gerar de novo devolve os mesmos ids", () => {
  const first = buildRoutineNotes(ROUTINE, DAY);
  const second = buildRoutineNotes(ROUTINE, DAY);

  assert.deepEqual(
    first.map((note) => note.id),
    second.map((note) => note.id),
  );
  assert.equal(new Set(first.map((note) => note.id)).size, first.length);
});

test("buildRoutineNotes do mesmo dia nunca gera ids aleatórios", () => {
  const id = buildRoutineNotes(ROUTINE, DAY)[0].id;
  for (let i = 0; i < 5; i++) {
    assert.equal(buildRoutineNotes(ROUTINE, DAY)[0].id, id);
  }
  // Formato UUID derivado da semente (não do `generateId` aleatório).
  assert.match(id, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
});

test("dias diferentes têm ocorrências diferentes", () => {
  const today = buildRoutineNotes(ROUTINE, DAY);
  const tomorrow = buildRoutineNotes(ROUTINE, "2026-11-28");

  assert.notDeepEqual(
    today.map((note) => note.id),
    tomorrow.map((note) => note.id),
  );
});

test("rotinas diferentes no mesmo dia têm ocorrências diferentes", () => {
  const a = buildRoutineNotes(ROUTINE, DAY);
  const b = buildRoutineNotes(
    { ...ROUTINE, id: OTHER_ROUTINE_ID, text: "Estudo" },
    DAY,
  );

  assert.notEqual(a[0].id, b[0].id);
  assert.ok(!b.some((note) => a.some((other) => other.id === note.id)));
});

test("subtarefas usam o id do template, não um id novo", () => {
  const notes = buildRoutineNotes(ROUTINE, DAY);
  const parent = notes[0];
  const children = notes.slice(1);

  assert.equal(children.length, 2);
  assert.ok(children.every((child) => child.parentId === parent.id));
  // Ids determinísticos e distintos entre subtarefas.
  assert.equal(new Set(children.map((child) => child.id)).size, 2);
});

test("syncRoutineNotesForDate é estável: rodar duas vezes não duplica", () => {
  const templates = buildRoutineTemplatesForDate(
    [ROUTINE],
    DAY,
    () => true,
  );

  const first = syncRoutineNotesForDate(templates, []);
  assert.equal(first.notes.filter((note) => !note.parentId).length, 1);

  const second = syncRoutineNotesForDate(templates, first.notes);
  assert.equal(second.changed, false);
  assert.equal(second.notes, first.notes);
});

test("syncRoutineNotesForDate colapsa duplicatas antigas em uma ocorrência", () => {
  const templates = buildRoutineTemplatesForDate([ROUTINE], DAY, () => true);

  // Base legada: três pais da mesma rotina no mesmo dia, cada um com uma
  // subtarefa diferente (e um sem subtarefa nenhuma).
  const current = [
    {
      id: "legacy-1",
      text: "Academia",
      isCheckbox: true,
      completed: false,
      routineId: ROUTINE_ID,
    },
    {
      id: "legacy-2",
      text: "",
      isCheckbox: true,
      completed: false,
      routineId: ROUTINE_ID,
    },
    {
      id: "legacy-3",
      text: "Academia",
      isCheckbox: true,
      completed: false,
      routineId: ROUTINE_ID,
    },
    {
      id: "legacy-sub-a",
      text: "Aquecer",
      isCheckbox: true,
      completed: true,
      routineId: ROUTINE_ID,
      parentId: "legacy-3",
    },
  ];

  const result = syncRoutineNotesForDate(templates, current);

  const parents = result.notes.filter(
    (note) => note.routineId === ROUTINE_ID && !note.parentId,
  );
  assert.equal(parents.length, 1);
  assert.equal(parents[0].id, "legacy-1");

  const children = result.notes.filter(
    (note) => note.routineId === ROUTINE_ID && note.parentId,
  );
  assert.equal(children.length, 2);
  assert.ok(children.every((child) => child.parentId === "legacy-1"));

  // A subtarefa concluída que vivia no pai descartado foi reaproveitada.
  const aquecer = children.find((child) => child.text === "Aquecer");
  assert.equal(aquecer.id, "legacy-sub-a");
  assert.equal(aquecer.completed, true);

  assert.ok(result.removedIds.includes("legacy-2"));
  assert.ok(result.removedIds.includes("legacy-3"));
});

test("syncRoutineTemplateNotes não recria subtarefas ao reconciliar duas vezes", () => {
  const templates = buildRoutineTemplatesForDate([ROUTINE], DAY, () => true);

  const once = syncRoutineNotesForDate(templates, []);
  const twice = syncRoutineNotesForDate(templates, once.notes);
  const thrice = syncRoutineNotesForDate(templates, twice.notes);

  assert.equal(once.notes.length, 3);
  assert.deepEqual(
    thrice.notes.map((note) => note.id),
    once.notes.map((note) => note.id),
  );
});

test("subtarefa nova no template ganha id estável e não vaza para o dia seguinte", () => {
  const templates = buildRoutineTemplatesForDate([ROUTINE], DAY, () => true);
  const updatedTemplate = buildRoutineTemplatesForDate(
    [
      {
        ...ROUTINE,
        subtasks: [...ROUTINE.subtasks, { id: SUB_B, text: "Correr" }],
      },
    ],
    DAY,
    () => true,
  );
  const current = syncRoutineNotesForDate(templates, []).notes;

  const first = syncRoutineNotesForDate(updatedTemplate, current);
  const second = syncRoutineNotesForDate(updatedTemplate, first.notes);
  const third = syncRoutineNotesForDate(updatedTemplate, second.notes);

  assert.equal(third.changed, false);
  assert.equal(
    third.notes.filter((note) => note.parentId).length,
    3,
  );
});

test("templates não incluem rotina que não ocorre no dia", () => {
  const routines = [
    ROUTINE,
    {
      id: OTHER_ROUTINE_ID,
      text: "Mensal",
      type: "monthly",
      monthDays: [1],
    },
  ];

  const templates = buildRoutineTemplatesForDate(
    routines,
    DAY,
    (routine) => routine.id === ROUTINE_ID,
  );

  assert.equal(templates.filter((note) => !note.parentId).length, 1);
  assert.equal(templates[0].routineId, ROUTINE_ID);
});

// ─── Colapso de duplicatas legadas (qualquer dia carregado) ────────────────
const { collapseRoutineOccurrences } = await import(
  "../app/features/notes/domain/routineOccurrenceDedupe.ts"
);

function legacyParent(id, overrides = {}) {
  return {
    id,
    text: "Academia",
    isCheckbox: true,
    completed: false,
    routineId: ROUTINE_ID,
    ...overrides,
  };
}

test("collapseRoutineOccurrences mantém uma ocorrência e apaga as outras", () => {
  const result = collapseRoutineOccurrences([
    legacyParent("p1"),
    legacyParent("p2", { text: "" }),
    legacyParent("p3"),
  ]);

  assert.equal(result.changed, true);
  assert.deepEqual(
    result.notes.map((note) => note.id),
    ["p1"],
  );
  assert.deepEqual(result.removedIds.sort(), ["p2", "p3"]);
});

test("collapseRoutineOccurrences prefere o pai com texto e mais subtarefas", () => {
  const result = collapseRoutineOccurrences([
    legacyParent("sem-texto", { text: "" }),
    legacyParent("vazio"),
    legacyParent("cheio"),
    {
      id: "cheio-sub",
      text: "Aquecer",
      isCheckbox: true,
      completed: false,
      routineId: ROUTINE_ID,
      parentId: "cheio",
    },
  ]);

  assert.deepEqual(
    result.notes.map((note) => note.id),
    ["cheio", "cheio-sub"],
  );
  assert.deepEqual(result.removedIds.sort(), ["sem-texto", "vazio"]);
});

test("collapseRoutineOccurrences herda subtarefas únicas dos pais descartados", () => {
  const result = collapseRoutineOccurrences([
    legacyParent("keeper"),
    {
      id: "keeper-sub",
      text: "Aquecer",
      isCheckbox: true,
      completed: false,
      routineId: ROUTINE_ID,
      parentId: "keeper",
    },
    legacyParent("dup"),
    {
      id: "dup-sub-aquecer",
      text: "Aquecer",
      isCheckbox: true,
      completed: true,
      routineId: ROUTINE_ID,
      parentId: "dup",
    },
    {
      id: "dup-sub-alongar",
      text: "Alongar",
      isCheckbox: true,
      completed: true,
      routineId: ROUTINE_ID,
      parentId: "dup",
    },
    {
      id: "dup-sub-vazia",
      text: "   ",
      isCheckbox: true,
      completed: false,
      routineId: ROUTINE_ID,
      parentId: "dup",
    },
  ]);

  // A subtarefa vazia pertence ao pai que ficou (o "dup"), então permanece.

  // Vence o pai com mais subtarefas; a subtarefa repetida ("Aquecer") do
  // perdedor não é duplicada.
  const parents = result.notes.filter((note) => !note.parentId);
  assert.equal(parents.length, 1);
  assert.equal(parents[0].id, "dup");

  const children = result.notes.filter((note) => note.parentId);
  assert.deepEqual(
    children.map((child) => child.id),
    ["dup-sub-aquecer", "dup-sub-alongar", "dup-sub-vazia"],
  );
  assert.ok(children.every((child) => child.parentId === parents[0].id));
  assert.ok(result.removedIds.includes("keeper-sub"));
  assert.ok(result.removedIds.includes("keeper"));
});

test("collapseRoutineOccurrences reaproveita subtarefa única do pai descartado", () => {
  const result = collapseRoutineOccurrences([
    legacyParent("keeper"),
    {
      id: "keeper-sub",
      text: "Aquecer",
      isCheckbox: true,
      completed: false,
      routineId: ROUTINE_ID,
      parentId: "keeper",
    },
    legacyParent("dup"),
    {
      id: "dup-sub-alongar",
      text: "Alongar",
      isCheckbox: true,
      completed: true,
      routineId: ROUTINE_ID,
      parentId: "dup",
    },
  ]);

  // Empate em quantidade de subtarefas: fica o primeiro da lista.
  const parents = result.notes.filter((note) => !note.parentId);
  assert.equal(parents.length, 1);
  assert.equal(parents[0].id, "keeper");

  const children = result.notes.filter((note) => note.parentId);
  // A subtarefa herdada entra no bloco do pai oficial, sem duplicar.
  assert.deepEqual(
    children.map((child) => [child.id, child.parentId]),
    [
      ["keeper-sub", "keeper"],
      ["dup-sub-alongar", "keeper"],
    ],
  );
});

test("collapseRoutineOccurrences preserva notas que não são rotina", () => {
  const notes = [
    { id: "livre", text: "Comprar pão", isCheckbox: true, completed: false },
    legacyParent("p1"),
    legacyParent("p2"),
  ];

  const result = collapseRoutineOccurrences(notes);
  assert.deepEqual(
    result.notes.map((note) => note.id),
    ["livre", "p1"],
  );
});

test("collapseRoutineOccurrences é no-op quando não há duplicata", () => {
  const notes = buildRoutineNotes(ROUTINE, DAY);
  const result = collapseRoutineOccurrences(notes);

  assert.equal(result.changed, false);
  assert.equal(result.notes, notes);
  assert.deepEqual(result.removedIds, []);
});

test("collapseRoutineOccurrences não mexe em rotinas diferentes", () => {
  const notes = [
    ...buildRoutineNotes(ROUTINE, DAY),
    ...buildRoutineNotes({ ...ROUTINE, id: OTHER_ROUTINE_ID, text: "Estudo" }, DAY),
  ];

  const result = collapseRoutineOccurrences(notes);
  assert.equal(result.changed, false);
  assert.equal(result.notes.length, notes.length);
});

// ─── Materialização do dia (qualquer dia carregado) ────────────────────────
const { appendMissingRoutineOccurrences } = await import(
  "../app/features/notes/domain/routineOccurrencePolicy.ts"
);

test("appendMissingRoutineOccurrences adiciona o dia vazio uma única vez", () => {
  const templates = buildRoutineTemplatesForDate([ROUTINE], DAY, () => true);
  const once = appendMissingRoutineOccurrences([], templates);
  const twice = appendMissingRoutineOccurrences(once, templates);

  assert.equal(once.length, 3);
  assert.equal(twice, once);
});

test("appendMissingRoutineOccurrences não recria rotina já no dia", () => {
  const templates = buildRoutineTemplatesForDate([ROUTINE], DAY, () => true);
  const current = [
    {
      id: "editada-pelo-usuario",
      text: "Academia (editada)",
      isCheckbox: true,
      completed: true,
      routineId: ROUTINE_ID,
    },
  ];

  const merged = appendMissingRoutineOccurrences(current, templates);
  assert.equal(merged, current);
});
