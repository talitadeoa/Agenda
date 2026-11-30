import test from "node:test";
import assert from "node:assert/strict";

import { selectFutureRoutineNoteIds } from "../app/features/notes/domain/routineOccurrencePolicy.ts";

const routineNote = (id, date, parentId = null) => ({
  id,
  date,
  text: "rotina",
  isCheckbox: true,
  completed: false,
  routineId: "r1",
  parentId,
});

const plainNote = (id, date) => ({
  id,
  date,
  text: "tarefa",
  isCheckbox: true,
  completed: false,
  parentId: null,
});

test("seleciona apenas ocorrências de rotina em dias futuros", () => {
  const today = "2026-11-23";
  const notes = [
    routineNote("passado", "2026-11-20"),
    routineNote("hoje", "2026-11-23"),
    routineNote("futuro-1", "2026-11-24"),
    routineNote("futuro-2", "2027-03-10"),
    routineNote("filha-futura", "2027-03-10", "futuro-2"),
    plainNote("tarefa-futura", "2027-03-10"),
  ];

  assert.deepEqual(selectFutureRoutineNoteIds(notes, today), [
    "futuro-1",
    "futuro-2",
    "filha-futura",
  ]);
});

test("não seleciona nada quando só existe passado e hoje", () => {
  const notes = [
    routineNote("passado", "2026-11-20"),
    routineNote("hoje", "2026-11-23"),
    plainNote("tarefa", "2027-01-01"),
  ];

  assert.deepEqual(selectFutureRoutineNoteIds(notes, "2026-11-23"), []);
});

test("remove ocorrências de rotina futuras e preserva as demais notas", async () => {
  const { dropFutureRoutineNotes } = await import(
    "../app/features/notes/domain/routineOccurrencePolicy.ts"
  );

  const notes = [
    routineNote("passado", "2026-11-20"),
    routineNote("hoje", "2026-11-23"),
    routineNote("futuro", "2026-11-30"),
    plainNote("tarefa-futura", "2026-11-30"),
  ];

  assert.deepEqual(
    dropFutureRoutineNotes(notes, "2026-11-23").map((note) => note.id),
    ["passado", "hoje", "tarefa-futura"],
  );
});
