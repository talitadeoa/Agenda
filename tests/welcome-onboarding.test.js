import test from "node:test";
import assert from "node:assert/strict";

import {
  ensureLocalWelcomeDeviceState,
  loadLocalWelcomeOnboardingState,
  markLocalWelcomeInserted,
  resolveWelcomeInsertionMode,
  shouldInsertWelcomeForDate,
} from "../app/shared/utils/welcomeOnboarding.ts";
import { withMockWindow } from "./helpers/window.js";
import { welcomeOnboardingRemote } from "../app/api/welcomeOnboarding.ts";
import { testGroup } from "./helpers/test.js";

testGroup("welcome-onboarding: ensureLocalWelcomeDeviceState initializes first access only once per device (+2)", [
  ["ensureLocalWelcomeDeviceState initializes first access only once per device", () => {
  withMockWindow(() => {
    const today = "2026-02-26";
    const now = "2026-02-26T10:00:00.000Z";

    const first = ensureLocalWelcomeDeviceState("desktop", today, now);
    const second = ensureLocalWelcomeDeviceState("desktop", today, "2026-02-26T12:00:00.000Z");

    assert.equal(first.firstSeenDate, today);
    assert.equal(first.firstSeenAt, now);
    assert.equal(first.insertedAt, null);

    assert.equal(second.firstSeenDate, today);
    assert.equal(second.firstSeenAt, now);
    assert.equal(second.insertedAt, null);
  });
}],
  ["markLocalWelcomeInserted marks one-time insertion and prevents re-insertion", () => {
  withMockWindow(() => {
    const today = "2026-02-26";
    const now = "2026-02-26T10:00:00.000Z";

    ensureLocalWelcomeDeviceState("mobile", today, now);
    assert.equal(shouldInsertWelcomeForDate(loadLocalWelcomeOnboardingState().mobile, today), true);

    markLocalWelcomeInserted("mobile", "2026-02-26T10:01:00.000Z");

    const updated = loadLocalWelcomeOnboardingState().mobile;
    assert.equal(updated?.insertedAt, "2026-02-26T10:01:00.000Z");
    assert.equal(shouldInsertWelcomeForDate(updated, today), false);
  });
}],
  ["shouldInsertWelcomeForDate is true only on first-seen date and before insertion", () => {
  const state = {
    firstSeenDate: "2026-02-26",
    firstSeenAt: "2026-02-26T10:00:00.000Z",
    insertedAt: null,
  };

  assert.equal(shouldInsertWelcomeForDate(state, "2026-02-26"), true);
  assert.equal(shouldInsertWelcomeForDate(state, "2026-02-25"), false);
  assert.equal(
    shouldInsertWelcomeForDate({ ...state, insertedAt: "2026-02-26T10:02:00.000Z" }, "2026-02-26"),
    false,
  );
}],
]);

testGroup("welcome-onboarding: resolveWelcomeInsertionMode keeps first-access device at top when both happen same day (+2)", [
  ["resolveWelcomeInsertionMode keeps first-access device at top when both happen same day", () => {
  const desktopFirst = {
    desktop: {
      firstSeenDate: "2026-02-26",
      firstSeenAt: "2026-02-26T08:00:00.000Z",
      insertedAt: "2026-02-26T08:00:10.000Z",
    },
    mobile: {
      firstSeenDate: "2026-02-26",
      firstSeenAt: "2026-02-26T12:00:00.000Z",
      insertedAt: null,
    },
  };

  const mobileFirst = {
    desktop: {
      firstSeenDate: "2026-02-26",
      firstSeenAt: "2026-02-26T12:00:00.000Z",
      insertedAt: null,
    },
    mobile: {
      firstSeenDate: "2026-02-26",
      firstSeenAt: "2026-02-26T08:00:00.000Z",
      insertedAt: "2026-02-26T08:00:10.000Z",
    },
  };

  assert.equal(resolveWelcomeInsertionMode("mobile", desktopFirst), "append");
  assert.equal(resolveWelcomeInsertionMode("desktop", mobileFirst), "append");
  assert.equal(resolveWelcomeInsertionMode("desktop", desktopFirst), "prepend");
  assert.equal(resolveWelcomeInsertionMode("mobile", mobileFirst), "prepend");
}],
  ["getWelcomeNotes gera ids determinísticos por device + dia", async () => {
  const { getWelcomeNotes } = await import(
    "../app/shared/constants/welcomeNotes.ts"
  );

  const first = getWelcomeNotes("desktop", "2026-11-24");
  const second = getWelcomeNotes("desktop", "2026-11-24");

  assert.equal(first.length, second.length);
  assert.deepEqual(
    first.map((note) => note.id),
    second.map((note) => note.id),
  );

  const otherDay = getWelcomeNotes("desktop", "2026-11-25");
  assert.notEqual(first[0].id, otherDay[0].id);
  assert.notEqual(
    getWelcomeNotes("mobile", "2026-11-24")[0].id,
    first[0].id,
  );
}],
  ["hasWelcomeNotes reconhece o bloco por id e por texto legado", async () => {
  const { getWelcomeNotes, hasWelcomeNotes } = await import(
    "../app/shared/constants/welcomeNotes.ts"
  );

  const seedDate = "2026-11-24";
  const template = getWelcomeNotes("desktop", seedDate);

  assert.equal(hasWelcomeNotes([template[0]], "desktop", seedDate), true);
  assert.equal(
    hasWelcomeNotes(
      [{ ...template[1], id: "id-antigo-gerado-aleatoriamente" }],
      "desktop",
      seedDate,
    ),
    true,
  );
  assert.equal(
    hasWelcomeNotes(
      [{ id: "x", text: "comer peixe", isCheckbox: false, completed: false }],
      "desktop",
      seedDate,
    ),
    false,
  );
  // O fallback por texto é independente da data (cobre bases legadas, onde os
  // ids eram aleatórios). Quem impede a inserção em outros dias é
  // `shouldInsertWelcomeForDate`.
  assert.equal(
    hasWelcomeNotes(getWelcomeNotes("desktop", "2026-11-23"), "desktop", seedDate),
    true,
  );
}],
]);


const USER_ID = "e0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11";
const TODAY = "2026-02-26";
const NOW = "2026-02-26T10:00:00.000Z";

testGroup("welcome-onboarding: welcome onboarding remote adapter is safe when Supabase is unavailable (+2)", [
  ["welcome onboarding remote adapter is safe when Supabase is unavailable", async () => {
  assert.equal(welcomeOnboardingRemote.isAvailable(), false);

  const loaded = await welcomeOnboardingRemote.loadByUser(USER_ID);
  assert.deepEqual(loaded, {});

  const ensured = await welcomeOnboardingRemote.ensureDeviceState(
    USER_ID,
    "desktop",
    TODAY,
    NOW,
  );
  assert.equal(ensured, null);

  const marked = await welcomeOnboardingRemote.markInserted(
    USER_ID,
    "desktop",
    "2026-02-26T10:01:00.000Z",
  );
  assert.equal(marked, false);
}],
  ["welcome onboarding getStateForDevice loads the remote state once per session", async () => {
  let loads = 0;
  let ensures = 0;
  const remote = {
    loadByUser: async () => {
      loads += 1;
      return {
        desktop: {
          firstSeenDate: TODAY,
          firstSeenAt: NOW,
          insertedAt: null,
        },
      };
    },
    ensureDeviceState: async (
      _userId,
      deviceType,
      firstSeenDate,
      firstSeenAt,
      insertedAt,
    ) => {
      ensures += 1;
      return { firstSeenDate, firstSeenAt, insertedAt: insertedAt ?? null };
    },
  };

  const options = {
    remote,
    cacheKey: `welcome-session-${USER_ID}-once`,
    todayStr: TODAY,
    nowIso: NOW,
  };

  const first = await welcomeOnboardingRemote.getStateForDevice(
    USER_ID,
    "mobile",
    options,
  );
  const second = await welcomeOnboardingRemote.getStateForDevice(
    USER_ID,
    "mobile",
    options,
  );

  assert.equal(loads, 1);
  assert.equal(ensures, 1);
  assert.equal(first, second);
  assert.deepEqual(Object.keys(first).sort(), ["desktop", "mobile"]);
  assert.deepEqual(first.mobile, {
    firstSeenDate: TODAY,
    firstSeenAt: NOW,
    insertedAt: null,
  });
}],
  ["welcome onboarding getStateForDevice prefers the device state already stored locally", async () => {
  let ensures = 0;
  const remote = {
    loadByUser: async () => ({}),
    ensureDeviceState: async () => {
      ensures += 1;
      return null;
    },
  };

  const state = await welcomeOnboardingRemote.getStateForDevice(
    USER_ID,
    "desktop",
    {
      remote,
      cacheKey: `welcome-session-${USER_ID}-local`,
      todayStr: TODAY,
      nowIso: NOW,
      localDeviceState: {
        firstSeenDate: "2026-02-20",
        firstSeenAt: "2026-02-20T09:00:00.000Z",
        insertedAt: null,
      },
    },
  );

  assert.equal(ensures, 0);
  assert.deepEqual(state.desktop, {
    firstSeenDate: "2026-02-20",
    firstSeenAt: "2026-02-20T09:00:00.000Z",
    insertedAt: null,
  });
}],
]);

testGroup("welcome-onboarding: welcome onboarding getStateForDevice does not invent device state when ensuring fails (+1)", [
  ["welcome onboarding getStateForDevice does not invent device state when ensuring fails", async () => {
  const remote = {
    loadByUser: async () => ({}),
    ensureDeviceState: async () => null,
  };

  const state = await welcomeOnboardingRemote.getStateForDevice(
    USER_ID,
    "mobile",
    {
      remote,
      cacheKey: `welcome-session-${USER_ID}-fallback`,
      todayStr: TODAY,
      nowIso: NOW,
    },
  );

  assert.deepEqual(state, {});
}],
  ["welcome onboarding rememberDeviceState keeps the session cache in sync", async () => {
  const userId = "b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a22";
  let loads = 0;
  const remote = {
    loadByUser: async () => {
      loads += 1;
      return {};
    },
    ensureDeviceState: async (
      _userId,
      _deviceType,
      firstSeenDate,
      firstSeenAt,
    ) => ({ firstSeenDate, firstSeenAt, insertedAt: null }),
  };

  const options = {
    remote,
    cacheKey: `welcome-session-${userId}-remember`,
    todayStr: TODAY,
    nowIso: NOW,
  };

  await welcomeOnboardingRemote.getStateForDevice(userId, "desktop", options);

  welcomeOnboardingRemote.rememberDeviceState(
    userId,
    "desktop",
    {
      firstSeenDate: TODAY,
      firstSeenAt: NOW,
      insertedAt: "2026-02-26T10:01:00.000Z",
    },
    options.cacheKey,
  );

  // A nova chamada não volta ao remoto: veio do cache atualizado.
  const state = await welcomeOnboardingRemote.getStateForDevice(
    userId,
    "desktop",
    options,
  );

  assert.equal(loads, 1);
  assert.equal(state.desktop.insertedAt, "2026-02-26T10:01:00.000Z");
}],
]);
