import test from "node:test";
import assert from "node:assert/strict";

import {
  welcomeOnboardingRemote,
} from "../app/api/welcomeOnboarding.ts";

const USER_ID = "e0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11";
const TODAY = "2026-02-26";
const NOW = "2026-02-26T10:00:00.000Z";

test("welcome onboarding remote adapter is safe when Supabase is unavailable", async () => {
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
});

test("welcome onboarding getStateForDevice loads the remote state once per session", async () => {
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
});

test("welcome onboarding getStateForDevice prefers the device state already stored locally", async () => {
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
});

test("welcome onboarding getStateForDevice does not invent device state when ensuring fails", async () => {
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
});

test("welcome onboarding rememberDeviceState keeps the session cache in sync", async () => {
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
});
