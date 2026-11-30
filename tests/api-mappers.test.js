import test from "node:test";
import assert from "node:assert/strict";

import { mapDbNoteToNoteBlock, toDbRow } from "../app/api/notes.ts";
import { toDbBacklogRow } from "../app/api/backlog.ts";
import { toDbPageRow } from "../app/api/pages.ts";
import { toDbRoutineRow, toRoutineFrequencyConfig } from "../app/api/routines.ts";

const IDS = {
  note: "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11",
  backlog: "b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11",
  page: "c0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11",
  routine: "d0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11",
  user: "e0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11",
  parent: "f0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11",
};

test("notes mapper converts db row to domain and domain to db row", () => {
  const domain = mapDbNoteToNoteBlock({
    id: IDS.note,
    text: "Task",
    is_checkbox: true,
    completed: false,
    routine_id: null,
    parent_id: IDS.parent,
  });

  assert.deepEqual(domain, {
    id: IDS.note,
    text: "Task",
    isCheckbox: true,
    completed: false,
    parentId: IDS.parent,
  });

  const db = toDbRow(
    {
      id: IDS.note,
      text: "Task",
      isCheckbox: true,
      completed: true,
      routineId: IDS.routine,
      parentId: IDS.parent,
    },
    2,
    IDS.user,
    "2026-02-21",
  );

  assert.deepEqual(db, {
    id: IDS.note,
    user_id: IDS.user,
    date: "2026-02-21",
    text: "Task",
    is_checkbox: true,
    completed: true,
    completed_at: null,
    order: 2,
    routine_id: IDS.routine,
    parent_id: IDS.parent,
    start_time: null,
    end_time: null,
  });
});

test("notes mapper preserves time blocking schedule", () => {
  const domain = mapDbNoteToNoteBlock({
    id: IDS.note,
    text: "Bloco",
    is_checkbox: true,
    completed: false,
    start_time: "09:15:00",
    end_time: "10:45:00",
  });

  assert.equal(domain.startTime, "09:15");
  assert.equal(domain.endTime, "10:45");

  const db = toDbRow(
    {
      id: IDS.note,
      text: "Bloco",
      isCheckbox: true,
      completed: false,
      startTime: "09:15",
      endTime: "10:45",
    },
    0,
    IDS.user,
    "2026-02-21",
  );

  assert.equal(db.start_time, "09:15");
  assert.equal(db.end_time, "10:45");
});

test("toDbBacklogRow maps and sanitizes backlog items", () => {
  const db = toDbBacklogRow(
    {
      id: IDS.backlog,
      text: "  <b>Do this</b>  ",
      completed: 1,
    },
    IDS.user,
  );

  assert.deepEqual(db, {
    id: IDS.backlog,
    user_id: IDS.user,
    text: "Do this",
    completed: true,
    completed_at: null,
    subtasks: [],
  });
});

test("toDbPageRow maps page timestamps and user id", () => {
  const db = toDbPageRow(
    {
      id: IDS.page,
      title: "Page",
      content: "<script>alert(1)</script>Hello",
      createdAt: "2026-02-21T00:00:00.000Z",
      updatedAt: "2026-02-21T01:00:00.000Z",
    },
    IDS.user,
  );

  assert.equal(db.id, IDS.page);
  assert.equal(db.user_id, IDS.user);
  assert.equal(db.title, "Page");
  assert.equal(db.created_at, "2026-02-21T00:00:00.000Z");
  assert.equal(db.updated_at, "2026-02-21T01:00:00.000Z");
  assert.ok(typeof db.content === "string");
  assert.ok(!db.content.includes("<script>"));
});

test("routine mappers generate frequency config and db row", () => {
  const frequency = toRoutineFrequencyConfig({
    id: IDS.routine,
    text: "Gym",
    type: "weekly",
    weekInterval: 3,
  });
  assert.deepEqual(frequency, { days: [], weekInterval: 3 });

  const db = toDbRoutineRow(
    {
      id: IDS.routine,
      text: "Gym",
      type: "monthly",
      monthlyDay: 15,
      startDate: "2026-02-01",
    },
    IDS.user,
  );

  assert.equal(db.id, IDS.routine);
  assert.equal(db.user_id, IDS.user);
  assert.equal(db.text, "Gym");
  assert.equal(db.type, "monthly");
  assert.equal(db.start_date, "2026-02-01");
  assert.deepEqual(db.frequency_config, { monthDays: [15], lastDayOfMonth: false });
});
