import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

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

test("declared providers preserve required ordering and dependencies", () => {
  const position = (name) => FEATURE_PROVIDER_ORDER.indexOf(name);

  for (const name of ["ui-settings", "day-mood", "data-maintenance", "notes"]) {
    assert.ok(position(name) >= 0, `${name} deve estar declarado`);
  }
  assert.ok(position("ui-settings") < position("day-mood"));
  assert.ok(position("day-mood") < position("data-maintenance"));
  assert.ok(position("data-maintenance") < position("notes"));
  assert.deepEqual(FEATURE_PROVIDER_DEPENDENCIES["data-maintenance"], [
    "routines",
    "backlog",
    "projects",
  ]);
  assert.deepEqual(FEATURE_PROVIDER_DEPENDENCIES["day-mood"], ["ui-settings"]);
});

test("every declared provider is actually mounted in FeatureProviders.tsx", () => {
  const source = readFileSync(
    resolve(process.cwd(), "app/features/providers/FeatureProviders.tsx"),
    "utf8",
  );
  const componentsByProvider = {
    "ui-settings": "UiSettingsProvider",
    "day-mood": "DayMoodProvider",
    mobile: "MobileProvider",
    calendar: "CalendarProvider",
    routines: "RoutinesProvider",
    metas: "MetasProvider",
    backlog: "BacklogProvider",
    pages: "PagesProvider",
    projects: "ProjectsProvider",
    "data-maintenance": "DataMaintenanceProvider",
    notes: "NotesFeatureProvider",
    celebration: "CelebrationProvider",
  };

  for (const provider of FEATURE_PROVIDER_ORDER) {
    const component = componentsByProvider[provider];
    assert.ok(component, `mapeie ${provider} para o componente montado`);
    assert.match(
      source,
      new RegExp(`<${component}[\\s>]`),
      `${provider} declarado em composition.ts mas ${component} nao esta montado`,
    );
  }
});
