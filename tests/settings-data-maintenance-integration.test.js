import test from "node:test";
import assert from "node:assert/strict";

import {
  featureRuntimeActions,
  featureRuntimeReducer,
  initialFeatureRuntimeState,
} from "../app/features/providers/runtimeState.ts";
import {
  collectNotesByDateFromStorage,
} from "../app/features/settings/store/modules/dataMaintenance.ts";
import {
  runClearDatabaseFlow,
  runImportDatabaseFlow,
} from "../app/features/settings/services/dataMaintenanceFlow.ts";

function createMemoryStorage(seed = {}) {
  const data = new Map(Object.entries(seed));

  return {
    get length() {
      return data.size;
    },
    key(index) {
      return Array.from(data.keys())[index] ?? null;
    },
    getItem(key) {
      return data.has(key) ? data.get(key) : null;
    },
    setItem(key, value) {
      data.set(key, value);
    },
    removeItem(key) {
      data.delete(key);
    },
    keys() {
      return Array.from(data.keys());
    },
  };
}

function createRuntimeHarness() {
  let runtimeState = initialFeatureRuntimeState;

  return {
    getState() {
      return runtimeState;
    },
    notifyFeedback(payload) {
      runtimeState = featureRuntimeReducer(
        runtimeState,
        featureRuntimeActions.notify(payload),
      );
    },
    requestRefresh() {
      runtimeState = featureRuntimeReducer(
        runtimeState,
        featureRuntimeActions.requestRefresh(),
      );
    },
  };
}

test("runImportDatabaseFlow updates storage and requests rehydration via refresh token", async () => {
  const storage = createMemoryStorage({
    "Agenda_notes_2026-02-20": JSON.stringify([{ id: "old" }]),
    Agenda_theme: "midnight",
  });
  const runtime = createRuntimeHarness();

  const csv = [
    "type,id,text,completed,isCheckbox,routineId,noteDate,routineType,routineDays,routineWeekInterval,routineMonthlyDay,routineStartDate",
    "routine,r1,Rotina A,,,,,daily,,,,2026-02-01",
    "backlog,b1,Backlog A,false,,,,,,,",
    "note,n1,Nota A,false,true,,2026-02-25,,,,,",
  ].join("\n");

  await runImportDatabaseFlow({
    csvText: csv,
    storage,
    notifyFeedback: runtime.notifyFeedback,
    requestRefresh: runtime.requestRefresh,
  });

  assert.equal(runtime.getState().refreshToken, 1);
  assert.equal(
    runtime.getState().feedback?.message,
    "Banco de dados importado com sucesso.",
  );
  assert.deepEqual(collectNotesByDateFromStorage(storage), {
    "2026-02-25": [
      {
        id: "n1",
        text: "Nota A",
        completed: false,
        isCheckbox: true,
      },
    ],
  });
});

test("runClearDatabaseFlow clears local data and requests rehydration", () => {
  const storage = createMemoryStorage({
    Agenda_theme: "midnight",
    Agenda_routines: JSON.stringify([{ id: "r1" }]),
    "Agenda_notes_2026-02-20": JSON.stringify([{ id: "n1" }]),
  });
  const runtime = createRuntimeHarness();

  runClearDatabaseFlow({
    clearData: () => {
      storage.keys().forEach((key) => {
        if (key.startsWith("Agenda_")) storage.removeItem(key);
      });
    },
    notifyFeedback: runtime.notifyFeedback,
    requestRefresh: runtime.requestRefresh,
  });

  assert.equal(runtime.getState().refreshToken, 1);
  assert.equal(
    runtime.getState().feedback?.message,
    "Dados locais removidos com sucesso.",
  );
  assert.deepEqual(collectNotesByDateFromStorage(storage), {});
});
