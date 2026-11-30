import test from "node:test";
import assert from "node:assert/strict";

import {
  featureRuntimeActions,
  featureRuntimeReducer,
  initialFeatureRuntimeState,
} from "../app/features/providers/runtimeState.ts";
import { assertFeatureRuntimeContext } from "../app/features/providers/FeatureRuntime.tsx";

test("feature runtime reducer stores latest feedback message", () => {
  const state = featureRuntimeReducer(
    initialFeatureRuntimeState,
    featureRuntimeActions.notify({
      level: "error",
      message: "Falha ao importar",
    }),
  );

  assert.equal(state.feedback?.level, "error");
  assert.equal(state.feedback?.message, "Falha ao importar");
  assert.equal(typeof state.feedback?.id, "number");
});

test("feature runtime reducer dismisses feedback", () => {
  const withFeedback = featureRuntimeReducer(
    initialFeatureRuntimeState,
    featureRuntimeActions.notify({
      level: "success",
      message: "OK",
    }),
  );

  const dismissed = featureRuntimeReducer(
    withFeedback,
    featureRuntimeActions.dismissFeedback(),
  );

  assert.equal(dismissed.feedback, null);
});

test("feature runtime reducer increments refresh token", () => {
  const next = featureRuntimeReducer(
    initialFeatureRuntimeState,
    featureRuntimeActions.requestRefresh(),
  );

  assert.equal(next.refreshToken, initialFeatureRuntimeState.refreshToken + 1);
});

test("assertFeatureRuntimeContext throws when context is missing", () => {
  assert.throws(
    () => assertFeatureRuntimeContext(undefined),
    /FeatureRuntime hooks must be used within FeatureRuntimeProvider/,
  );
});
