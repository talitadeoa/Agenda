import test from "node:test";
import assert from "node:assert/strict";

import {
  exchangeCodeForSession,
  getAuthSession,
  onAuthStateChange,
  signInWithOtp,
  signInWithPassword,
  signOutAuthUser,
} from "../app/api/auth.ts";
import {
  fetchCalendarPreviewByDates,
  fetchLunarNotesByRange,
  fetchNoteIndicatorTextsByRange,
  getLocalVisibleNotesByDate,
  localAdapter,
  mapDbNoteToNoteBlock,
  remoteAdapter,
  toDbRow,
} from "../app/api/notes.ts";
import {
  deleteBacklogItem,
  fetchBacklogByUser,
  insertBacklogItem,
  loadLocalBacklog,
  mapDbBacklogRow,
  saveLocalBacklog,
  toDbBacklogRow,
  updateBacklogItem,
} from "../app/api/backlog.ts";
import {
  deletePageById,
  fetchPagesByUser,
  insertPage,
  loadLocalPages,
  saveLocalPages,
  toDbPageRow,
  updatePageById,
} from "../app/api/pages.ts";
import {
  deleteRoutineById,
  fetchRoutinesByUser,
  insertRoutine,
  loadLocalRoutines,
  saveLocalRoutines,
  toDbRoutineRow,
  toRoutineFrequencyConfig,
  updateRoutineById,
} from "../app/api/routines.ts";
import { syncLocalDataToSupabase } from "../app/api/sync.ts";
import { __realtimeTestHooks } from "../app/core/realtime/useRealtimeChannel.ts";
import { STORAGE_KEYS } from "../app/shared/utils/localStorageSync.ts";
import { withMockWindow, withMockWindowAsync } from "./helpers/window.js";
import { testGroup } from "./helpers/test.js";

const MAPPER_IDS = {
  note: "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11",
  backlog: "b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11",
  page: "c0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11",
  routine: "d0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11",
  user: "e0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11",
  parent: "f0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11",
};

testGroup("api: notes mapper converts db row to domain and domain to db row (+2)", [
  ["notes mapper converts db row to domain and domain to db row", () => {
  const domain = mapDbNoteToNoteBlock({
    id: MAPPER_IDS.note,
    text: "Task",
    is_checkbox: true,
    completed: false,
    routine_id: null,
    parent_id: MAPPER_IDS.parent,
  });

  assert.deepEqual(domain, {
    id: MAPPER_IDS.note,
    text: "Task",
    isCheckbox: true,
    completed: false,
    parentId: MAPPER_IDS.parent,
  });

  const db = toDbRow(
    {
      id: MAPPER_IDS.note,
      text: "Task",
      isCheckbox: true,
      completed: true,
      routineId: MAPPER_IDS.routine,
      parentId: MAPPER_IDS.parent,
    },
    2,
    MAPPER_IDS.user,
    "2026-02-21",
  );

  assert.deepEqual(db, {
    id: MAPPER_IDS.note,
    user_id: MAPPER_IDS.user,
    date: "2026-02-21",
    text: "Task",
    is_checkbox: true,
    completed: true,
    completed_at: null,
    order: 2,
    routine_id: MAPPER_IDS.routine,
    parent_id: MAPPER_IDS.parent,
    start_time: null,
    end_time: null,
    project_id: null,
    source_id: null,
  });
}],
  ["notes mapper preserves time blocking schedule", () => {
  const domain = mapDbNoteToNoteBlock({
    id: MAPPER_IDS.note,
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
      id: MAPPER_IDS.note,
      text: "Bloco",
      isCheckbox: true,
      completed: false,
      startTime: "09:15",
      endTime: "10:45",
    },
    0,
    MAPPER_IDS.user,
    "2026-02-21",
  );

  assert.equal(db.start_time, "09:15");
  assert.equal(db.end_time, "10:45");
}],
  ["toDbBacklogRow maps and sanitizes backlog items", () => {
  const db = toDbBacklogRow(
    {
      id: MAPPER_IDS.backlog,
      text: "  <b>Do this</b>  ",
      completed: 1,
    },
    MAPPER_IDS.user,
  );

  assert.deepEqual(db, {
    id: MAPPER_IDS.backlog,
    user_id: MAPPER_IDS.user,
    text: "Do this",
    completed: true,
    completed_at: null,
    subtasks: [],
    project_id: null,
    section: null,
    order: 0,
  });
}],
]);

testGroup("api: toDbPageRow maps page timestamps and user id (+2)", [
  ["toDbPageRow maps page timestamps and user id", () => {
  const db = toDbPageRow(
    {
      id: MAPPER_IDS.page,
      title: "Page",
      content: "<script>alert(1)</script>Hello",
      createdAt: "2026-02-21T00:00:00.000Z",
      updatedAt: "2026-02-21T01:00:00.000Z",
    },
    MAPPER_IDS.user,
  );

  assert.equal(db.id, MAPPER_IDS.page);
  assert.equal(db.user_id, MAPPER_IDS.user);
  assert.equal(db.title, "Page");
  assert.equal(db.created_at, "2026-02-21T00:00:00.000Z");
  assert.equal(db.updated_at, "2026-02-21T01:00:00.000Z");
  assert.ok(typeof db.content === "string");
  assert.ok(!db.content.includes("<script>"));
}],
  ["routine mappers generate frequency config and db row", () => {
  const frequency = toRoutineFrequencyConfig({
    id: MAPPER_IDS.routine,
    text: "Gym",
    type: "weekly",
    weekInterval: 3,
  });
  assert.deepEqual(frequency, { days: [], weekInterval: 3 });

  const db = toDbRoutineRow(
    {
      id: MAPPER_IDS.routine,
      text: "Gym",
      type: "monthly",
      monthlyDay: 15,
      startDate: "2026-02-01",
    },
    MAPPER_IDS.user,
  );

  assert.equal(db.id, MAPPER_IDS.routine);
  assert.equal(db.user_id, MAPPER_IDS.user);
  assert.equal(db.text, "Gym");
  assert.equal(db.type, "monthly");
  assert.equal(db.start_date, "2026-02-01");
  assert.deepEqual(db.frequency_config, { monthDays: [15], lastDayOfMonth: false });
}],
  ["notes mapper preserva projectId e sourceId no round-trip", () => {
  const projectId = MAPPER_IDS.parent;
  const sourceId = MAPPER_IDS.backlog;

  const domain = mapDbNoteToNoteBlock({
    id: MAPPER_IDS.note,
    text: "Vinda do backlog",
    is_checkbox: false,
    completed: false,
    project_id: projectId,
    source_id: sourceId,
  });

  assert.equal(domain.projectId, projectId);
  assert.equal(domain.sourceId, sourceId);

  const db = toDbRow(domain, 0, MAPPER_IDS.user, "2026-12-16");
  assert.equal(db.project_id, projectId);
  assert.equal(db.source_id, sourceId);

  const roundTrip = mapDbNoteToNoteBlock(db);
  assert.equal(roundTrip.projectId, projectId);
  assert.equal(roundTrip.sourceId, sourceId);

  const semVinculo = mapDbNoteToNoteBlock({
    id: MAPPER_IDS.note,
    text: "Solta",
    is_checkbox: false,
    completed: false,
    project_id: null,
    source_id: null,
  });
  assert.equal(semVinculo.projectId, undefined);
  assert.equal(semVinculo.sourceId, undefined);
}],
]);

test("backlog mapper lê e grava order manual", () => {
  const mapped = mapDbBacklogRow({
    id: MAPPER_IDS.backlog,
    text: "Tarefa",
    completed: false,
    project_id: MAPPER_IDS.parent,
    section: "Esta semana",
    order: 3,
  });
  assert.equal(mapped.order, 3);

  const semOrder = mapDbBacklogRow({
    id: MAPPER_IDS.backlog,
    text: "Tarefa",
    completed: false,
  });
  assert.equal(semOrder.order, undefined);

  const db = toDbBacklogRow(
    { id: MAPPER_IDS.backlog, text: "Tarefa", completed: false, order: 2 },
    MAPPER_IDS.user,
  );
  assert.equal(db.order, 2);
});

const IDS = {
  user: "e0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11",
  noteA: "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11",
  noteB: "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a12",
  routineA: "d0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11",
  routineB: "d0eebc99-9c0b-4ef8-bb6d-6bb9bd380a12",
  backlog: "b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11",
  page: "c0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11",
};

function withCapturedConsole(method, fn) {
  const original = console[method];
  const calls = [];
  console[method] = (...args) => {
    calls.push(args);
  };

  const run = async () => fn(calls);
  return run().finally(() => {
    console[method] = original;
  });
}

testGroup("api: auth API returns stable fallback responses when Supabase is unavailable (+2)", [
  ["auth API returns stable fallback responses when Supabase is unavailable", async () => {
  assert.equal(onAuthStateChange(() => {}), null);

  const session = await getAuthSession();
  assert.equal(session.data.session, null);
  assert.equal(session.error?.message, "Supabase is not initialized");

  const signIn = await signInWithPassword("test@example.com", "12345678");
  assert.equal(signIn.data.session, null);
  assert.equal(signIn.error?.message, "Supabase is not initialized");

  const signInOtp = await signInWithOtp("test@example.com", "https://example.com/callback");
  assert.equal(signInOtp.data.user, null);
  assert.equal(signInOtp.error?.message, "Supabase is not initialized");

  const signOut = await signOutAuthUser();
  assert.equal(signOut.error?.message, "Supabase is not initialized");

  const exchange = await exchangeCodeForSession("code");
  assert.equal(exchange.data.session, null);
  assert.equal(exchange.error?.message, "Supabase is not initialized");
}],
  ["notes remote API handles unavailable Supabase without throwing", async () => {
  assert.equal(remoteAdapter.isAvailable(), false);

  await withCapturedConsole("error", async () => {
    const loaded = await remoteAdapter.load(IDS.user, "2026-02-21");
    assert.deepEqual(loaded, []);

    const inserted = await remoteAdapter.insertOne(
      { id: IDS.noteA, text: "Task", isCheckbox: true, completed: false },
      0,
      IDS.user,
      "2026-02-21",
    );
    assert.equal(inserted, false);

    const updated = await remoteAdapter.updateFields(IDS.noteA, IDS.user, {
      text: "Updated",
    });
    assert.equal(updated, false);

    const removed = await remoteAdapter.deleteOne(IDS.noteA, IDS.user);
    assert.equal(removed, false);

    const removedByRoutine = await remoteAdapter.deleteByRoutineId(
      IDS.routineA,
      IDS.user,
    );
    assert.equal(removedByRoutine, false);

    const updatedByRoutine = await remoteAdapter.updateTextByRoutineId(
      IDS.routineA,
      IDS.user,
      "Updated text",
    );
    assert.equal(updatedByRoutine, false);

    const indicators = await fetchNoteIndicatorTextsByRange(
      IDS.user,
      "2026-02-01",
      "2026-02-28",
    );
    assert.deepEqual(indicators, {});

    const lunar = await fetchLunarNotesByRange(IDS.user, "2026-02-01", "2026-02-28");
    assert.deepEqual(lunar, {});

    const preview = await fetchCalendarPreviewByDates(IDS.user, ["2026-02-21"]);
    assert.deepEqual(preview, {});
  });
}],
  ["notes local adapter updates and deletes routine-linked notes across dates", () => {
  withMockWindow(() => {
    localAdapter.save("2026-02-21", [
      {
        id: IDS.noteA,
        text: "A",
        isCheckbox: true,
        completed: false,
        routineId: IDS.routineA,
      },
      {
        id: IDS.noteB,
        text: "B",
        isCheckbox: true,
        completed: false,
        routineId: IDS.routineB,
      },
    ]);

    localAdapter.save("2026-02-22", [
      {
        id: "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a13",
        text: "C",
        isCheckbox: false,
        completed: false,
        routineId: IDS.routineA,
      },
    ]);

    // A partir de 2026-02-22, o texto da rotina é atualizado.
    localAdapter.updateTextByRoutineId(
      IDS.routineA,
      "Routine updated",
      "2026-02-22",
    );

    // Dias antes do fromDate permanecem intactos.
    const day1AfterUpdate = localAdapter.load("2026-02-21");
    const day2AfterUpdate = localAdapter.load("2026-02-22");

    assert.equal(day1AfterUpdate[0].text, "A");
    assert.equal(day1AfterUpdate[1].text, "B");
    assert.equal(day2AfterUpdate[0].text, "Routine updated");

    // A deleção apaga as ocorrências da rotina em todos os dias, inclusive no
    // passado, para não sobrar histórico de rotina inexistente.
    localAdapter.deleteByRoutineId(IDS.routineA);

    const day1AfterDelete = localAdapter.load("2026-02-21");
    const day2AfterDelete = localAdapter.load("2026-02-22");

    assert.deepEqual(
      day1AfterDelete.map((note) => note.id),
      [IDS.noteB],
    );
    assert.equal(day2AfterDelete.length, 0);
  });
}],
]);

testGroup("api: getLocalVisibleNotesByDate returns only non-routine notes with non-empty text (+2)", [
  ["getLocalVisibleNotesByDate returns only non-routine notes with non-empty text", () => {
  withMockWindow(() => {
    localAdapter.save("2026-02-23", [
      {
        id: IDS.noteA,
        text: "   ",
        isCheckbox: true,
        completed: false,
      },
      {
        id: IDS.noteB,
        text: "Nota útil",
        isCheckbox: false,
        completed: false,
      },
      {
        id: "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a13",
        text: "Gerada por rotina",
        isCheckbox: true,
        completed: false,
        routineId: IDS.routineA,
      },
      {
        id: "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a14",
        text: "Tarefa sem rotina",
        isCheckbox: true,
        completed: true,
      },
    ]);

    assert.deepEqual(getLocalVisibleNotesByDate("2026-02-23"), [
      {
        id: IDS.noteB,
        text: "Nota útil",
        isCheckbox: false,
        completed: false,
      },
      {
        id: "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a14",
        text: "Tarefa sem rotina",
        isCheckbox: true,
        completed: true,
      },
    ]);
  });
}],
  ["getLocalVisibleNotesByDate includes routine notes when requested", () => {
  withMockWindow(() => {
    localAdapter.save("2026-02-24", [
      {
        id: IDS.noteA,
        text: "Nota",
        isCheckbox: false,
        completed: false,
      },
      {
        id: "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a15",
        text: "Rotina",
        isCheckbox: true,
        completed: false,
        routineId: IDS.routineA,
      },
    ]);

    const visible = getLocalVisibleNotesByDate("2026-02-24", true);

    assert.deepEqual(
      visible.map((note) => note.text),
      ["Nota", "Rotina"],
    );
  });
}],
  ["backlog/pages/routines APIs return fallback errors when Supabase is unavailable", async () => {
  const backlogList = await fetchBacklogByUser(IDS.user);
  assert.equal(backlogList.data, null);
  assert.equal(backlogList.error?.message, "Supabase is not initialized");

  const backlogInsert = await insertBacklogItem({
    id: IDS.backlog,
    user_id: IDS.user,
    text: "Task",
    completed: false,
  });
  assert.equal(backlogInsert.error?.message, "Supabase is not initialized");

  const backlogUpdate = await updateBacklogItem(IDS.user, IDS.backlog, {
    completed: true,
  });
  assert.equal(backlogUpdate.error?.message, "Supabase is not initialized");

  const backlogDelete = await deleteBacklogItem(IDS.user, IDS.backlog);
  assert.equal(backlogDelete.error?.message, "Supabase is not initialized");

  const pagesList = await fetchPagesByUser(IDS.user);
  assert.equal(pagesList.data, null);
  assert.equal(pagesList.error?.message, "Supabase is not initialized");

  const pageInsert = await insertPage({
    title: "Page",
    content: "Hello",
    user_id: IDS.user,
  });
  assert.equal(pageInsert.data, null);
  assert.equal(pageInsert.error?.message, "Supabase is not initialized");

  const pageUpdate = await updatePageById(IDS.user, IDS.page, {
    title: "Updated",
  });
  assert.equal(pageUpdate.error?.message, "Supabase is not initialized");

  const pageDelete = await deletePageById(IDS.user, IDS.page);
  assert.equal(pageDelete.error?.message, "Supabase is not initialized");

  const routinesList = await fetchRoutinesByUser(IDS.user);
  assert.equal(routinesList.data, null);
  assert.equal(routinesList.error?.message, "Supabase is not initialized");

  const routineInsert = await insertRoutine({
    user_id: IDS.user,
    text: "Routine",
    type: "daily",
    start_date: "2026-02-21",
    frequency_config: { days: [1, 2, 3] },
  });
  assert.equal(routineInsert.data, null);
  assert.equal(routineInsert.error?.message, "Supabase is not initialized");

  const routineUpdate = await updateRoutineById(IDS.user, IDS.routineA, {
    text: "Routine updated",
    type: "weekly",
    start_date: "2026-02-21",
    frequency_config: { weekInterval: 2 },
  });
  assert.equal(routineUpdate.error?.message, "Supabase is not initialized");

  const routineDelete = await deleteRoutineById(IDS.user, IDS.routineA);
  assert.equal(routineDelete.error?.message, "Supabase is not initialized");
}],
]);

testGroup("api: local persistence adapters for backlog/pages/routines roundtrip via localStorage (+2)", [
  ["local persistence adapters for backlog/pages/routines roundtrip via localStorage", () => {
  withMockWindow(() => {
    saveLocalBacklog([{ id: IDS.backlog, text: "Backlog", completed: false }]);
    saveLocalPages([
      {
        id: IDS.page,
        title: "Page",
        content: "Text",
        createdAt: "2026-02-21T00:00:00.000Z",
        updatedAt: "2026-02-21T00:00:00.000Z",
      },
    ]);
    saveLocalRoutines([
      {
        id: IDS.routineA,
        text: "Routine",
        type: "monthly",
        monthlyDay: 10,
      },
    ]);

    assert.equal(loadLocalBacklog().length, 1);
    assert.equal(loadLocalPages().length, 1);
    assert.equal(loadLocalRoutines().length, 1);
  });
}],
  ["syncLocalDataToSupabase exits safely when Supabase is unavailable", async () => {
  await withCapturedConsole("warn", async (warnCalls) => {
    await withMockWindowAsync(async (localStorage) => {
      localStorage.setItem(
        `${STORAGE_KEYS.NOTES_PREFIX}2026-02-21`,
        JSON.stringify([{ id: IDS.noteA, text: "A" }]),
      );
      localStorage.setItem(
        STORAGE_KEYS.BACKLOG,
        JSON.stringify([{ id: IDS.backlog, text: "Backlog", completed: false }]),
      );

      await syncLocalDataToSupabase(IDS.user);

      assert.ok(
        localStorage.getItem(`${STORAGE_KEYS.NOTES_PREFIX}2026-02-21`),
      );
      assert.ok(localStorage.getItem(STORAGE_KEYS.BACKLOG));
    });

    const hadSupabaseWarning = warnCalls.some(
      (entry) =>
        entry.length > 0 &&
        String(entry[0]).includes("Supabase not initialized, cannot sync"),
    );

    assert.equal(hadSupabaseWarning, true);
  });
}],
  ["deleteByRoutineId apaga as ocorrências de todos os dias, inclusive passados", () => {
  withMockWindow(() => {
    localAdapter.save("2026-02-21", [
      {
        id: IDS.noteA,
        text: "A",
        isCheckbox: true,
        completed: false,
        routineId: IDS.routineA,
      },
      {
        id: IDS.noteB,
        text: "B",
        isCheckbox: true,
        completed: false,
        routineId: IDS.routineB,
      },
    ]);

    localAdapter.save("2026-02-22", [
      {
        id: "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a13",
        text: "C",
        isCheckbox: true,
        completed: false,
        routineId: IDS.routineA,
      },
    ]);

    localAdapter.deleteByRoutineId(IDS.routineA);

    assert.deepEqual(
      localAdapter.load("2026-02-21").map((note) => note.id),
      [IDS.noteB],
    );
    assert.deepEqual(localAdapter.load("2026-02-22"), []);
  });
}],
]);

test("resolveRoutineStartDate usa o dia local, não o dia UTC", async () => {
  const { resolveRoutineStartDate } = await import("../app/api/routines.ts");

  // 23/11/2026 22:30 em São Paulo já é 24/11 em UTC.
  assert.equal(resolveRoutineStartDate(new Date(2026, 10, 23, 22, 30)), "2026-11-23");
});

function withCapturedConsoleError(fn) {
  const original = console.error;
  const calls = [];

  console.error = (...args) => {
    calls.push(args);
  };

  return Promise.resolve(fn(calls)).finally(() => {
    console.error = original;
  });
}

testGroup("api: realtime notify dispatches only to listeners of matching table (+1)", [
  ["realtime notify dispatches only to listeners of matching table", () => {
  __realtimeTestHooks.resetRealtimeStateForTests();

  let notesCount = 0;
  let backlogCount = 0;

  __realtimeTestHooks.addListenerForTests({
    table: "notes",
    callback: () => {
      notesCount += 1;
    },
  });

  __realtimeTestHooks.addListenerForTests({
    table: "backlog",
    callback: () => {
      backlogCount += 1;
    },
  });

  __realtimeTestHooks.notifyListeners("notes", {
    eventType: "INSERT",
    new: {},
    old: {},
  });

  assert.equal(notesCount, 1);
  assert.equal(backlogCount, 0);
}],
  ["realtime notify isolates listener failures and logs errors", async () => {
  __realtimeTestHooks.resetRealtimeStateForTests();

  let healthyListenerCount = 0;

  __realtimeTestHooks.addListenerForTests({
    table: "notes",
    callback: () => {
      throw new Error("boom");
    },
  });

  __realtimeTestHooks.addListenerForTests({
    table: "notes",
    callback: () => {
      healthyListenerCount += 1;
    },
  });

  await withCapturedConsoleError(async (errorCalls) => {
    __realtimeTestHooks.notifyListeners("notes", {
      eventType: "UPDATE",
      new: {},
      old: {},
    });

    assert.equal(healthyListenerCount, 1);
    assert.equal(errorCalls.length >= 1, true);
    assert.equal(
      String(errorCalls[0][0]).includes("Realtime listener error (notes):"),
      true,
    );
  });
}],
]);
