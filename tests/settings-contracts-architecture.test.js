import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const SETTINGS_STORE_DIR = resolve(
  process.cwd(),
  "app/features/settings/store",
);

const contractsFile = resolve(SETTINGS_STORE_DIR, "contracts.ts");
const contextFile = resolve(SETTINGS_STORE_DIR, "context.tsx");
const uiContextFile = resolve(SETTINGS_STORE_DIR, "uiContext.tsx");
const dataMaintenanceContextFile = resolve(
  SETTINGS_STORE_DIR,
  "dataMaintenanceContext.tsx",
);
const storeIndexFile = resolve(SETTINGS_STORE_DIR, "index.ts");

function read(filePath) {
  return readFileSync(filePath, "utf8");
}

test("settings store exposes shared contracts module", () => {
  assert.equal(existsSync(contractsFile), true);

  const contractsSource = read(contractsFile);
  assert.match(contractsSource, /export interface UiSettingsContextValue/);
  assert.match(contractsSource, /export interface DataMaintenanceContextValue/);
  assert.match(contractsSource, /export type SettingsContextValue/);
});

test("settings facade consumes shared contracts instead of provider-internal types", () => {
  const source = read(contextFile);

  assert.match(source, /from "\.\/contracts"/);
  assert.doesNotMatch(
    source,
    /type UiSettingsContextValue[\s\S]*from "\.\/uiContext"/,
  );
  assert.doesNotMatch(
    source,
    /type DataMaintenanceContextValue[\s\S]*from "\.\/dataMaintenanceContext"/,
  );
});

test("settings facade does not create an extra context provider layer", () => {
  const source = read(contextFile);

  assert.doesNotMatch(source, /createContext\(/);
  assert.doesNotMatch(source, /SettingsContext\.Provider/);
  assert.doesNotMatch(source, /export function useSettingsContext/);
  assert.match(source, /<UiSettingsProvider>/);
  assert.match(source, /<DataMaintenanceProvider>/);
});

test("ui and data-maintenance providers consume shared contracts", () => {
  const uiSource = read(uiContextFile);
  const dataMaintenanceSource = read(dataMaintenanceContextFile);

  assert.match(uiSource, /from "\.\/contracts"/);
  assert.match(dataMaintenanceSource, /from "\.\/contracts"/);
  assert.doesNotMatch(uiSource, /export interface UiSettingsContextValue/);
  assert.doesNotMatch(
    dataMaintenanceSource,
    /export interface DataMaintenanceContextValue/,
  );
});

test("store barrel exports context value/provider types from shared contracts", () => {
  const source = read(storeIndexFile);
  assert.match(source, /export type \{[\s\S]*SettingsContextValue/);
  assert.match(source, /from "\.\/contracts"/);
});
