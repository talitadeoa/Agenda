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

const PROVIDER_COMPONENTS = {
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

function featureProvidersSource() {
  return readFileSync(
    resolve(process.cwd(), "app/features/providers/FeatureProviders.tsx"),
    "utf8",
  );
}

function functionBody(source, name) {
  const start = source.indexOf(`function ${name}(`);
  assert.notEqual(start, -1, `${name} deve existir em FeatureProviders.tsx`);
  const paramsEnd = source.indexOf(") {", start);
  assert.notEqual(paramsEnd, -1, `${name} sem corpo de funcao reconhecido`);
  const open = paramsEnd + 2;
  let depth = 0;
  for (let index = open; index < source.length; index++) {
    if (source[index] === "{") depth++;
    if (source[index] === "}") {
      depth--;
      if (depth === 0) return source.slice(open, index + 1);
    }
  }
  throw new Error(`fechamento de ${name} nao encontrado`);
}

function providerComponentsIn(body) {
  return [...body.matchAll(/<([A-Z][A-Za-z0-9]*Provider)\b/g)].map((match) => match[1]);
}

test("every declared provider is actually mounted in FeatureProviders.tsx", () => {
  const source = featureProvidersSource();

  for (const provider of FEATURE_PROVIDER_ORDER) {
    const component = PROVIDER_COMPONENTS[provider];
    assert.ok(component, `mapeie ${provider} para o componente montado`);
    assert.match(
      source,
      new RegExp(`<${component}[\\s>]`),
      `${provider} declarado em composition.ts mas ${component} nao esta montado`,
    );
  }
});

test("provider nesting order in the JSX tree matches composition.ts", () => {
  const source = featureProvidersSource();
  const componentToProvider = Object.fromEntries(
    Object.entries(PROVIDER_COMPONENTS).map(([provider, component]) => [component, provider]),
  );
  const toProviders = (body) =>
    providerComponentsIn(body).map((component) => {
      const provider = componentToProvider[component];
      assert.ok(provider, `componente inesperado na composicao: ${component}`);
      return provider;
    });

  const uiOrder = toProviders(functionBody(source, "UiFeatureProviders"));
  const refreshOrder = toProviders(functionBody(source, "RefreshableDomainDataProviders"));
  const agendaOrder = toProviders(functionBody(source, "AgendaFeatureProviders"));

  const treeBody = functionBody(source, "FeatureProviderTree");
  const treeOrder = [
    "<UiFeatureProviders>",
    "<CalendarProvider",
    "<RefreshableDomainDataProviders",
    "<AgendaFeatureProviders>",
  ].map((marker) => treeBody.indexOf(marker));
  assert.ok(treeOrder.every((index) => index >= 0), "FeatureProviderTree deve montar os grupos");
  assert.deepEqual([...treeOrder].sort((a, b) => a - b), treeOrder);

  assert.deepEqual(
    [...uiOrder, "calendar", ...refreshOrder, ...agendaOrder],
    [...FEATURE_PROVIDER_ORDER],
  );
});
