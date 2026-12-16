import test from "node:test";
import assert from "node:assert/strict";

import {
  FEATURE_PROVIDER_DEPENDENCIES,
  FEATURE_PROVIDER_ORDER,
  areProviderDependenciesSatisfied,
} from "../app/features/providers/composition.ts";

test("default feature provider order satisfies declared dependencies", () => {
  assert.equal(
    areProviderDependenciesSatisfied(
      FEATURE_PROVIDER_ORDER,
      FEATURE_PROVIDER_DEPENDENCIES,
    ),
    true,
  );
});

test("dependency validation fails when dependent provider appears before its dependency", () => {
  const invalidOrder = ["notes", "calendar", "routines"];
  const dependencies = {
    notes: ["calendar", "routines"],
    calendar: [],
    routines: [],
  };

  assert.equal(
    areProviderDependenciesSatisfied(invalidOrder, dependencies),
    false,
  );
});

test("provider order declares ui-settings and data-maintenance explicitly", () => {
  assert.equal(FEATURE_PROVIDER_ORDER.includes("ui-settings"), true);
  assert.equal(FEATURE_PROVIDER_ORDER.includes("data-maintenance"), true);

  const uiSettingsPosition = FEATURE_PROVIDER_ORDER.indexOf("ui-settings");
  const dataMaintenancePosition =
    FEATURE_PROVIDER_ORDER.indexOf("data-maintenance");
  const notesPosition = FEATURE_PROVIDER_ORDER.indexOf("notes");

  assert.equal(uiSettingsPosition >= 0, true);
  assert.equal(dataMaintenancePosition >= 0, true);
  assert.equal(notesPosition >= 0, true);
  assert.equal(uiSettingsPosition < dataMaintenancePosition, true);
  assert.equal(dataMaintenancePosition < notesPosition, true);
});

test("data-maintenance depends on routines, backlog and projects", () => {
  assert.deepEqual(FEATURE_PROVIDER_DEPENDENCIES["data-maintenance"], [
    "routines",
    "backlog",
    "projects",
  ]);
});

test("day-mood provider is declared after ui-settings", () => {
  assert.equal(FEATURE_PROVIDER_ORDER.includes("day-mood"), true);
  assert.equal(
    FEATURE_PROVIDER_ORDER.indexOf("day-mood") >
      FEATURE_PROVIDER_ORDER.indexOf("ui-settings"),
    true,
  );
  assert.deepEqual(FEATURE_PROVIDER_DEPENDENCIES["day-mood"], ["ui-settings"]);
});
