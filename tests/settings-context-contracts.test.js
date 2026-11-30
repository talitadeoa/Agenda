import test from "node:test";
import assert from "node:assert/strict";

import {
  assertSettingsContext,
  composeSettingsContextValue,
} from "../app/features/settings/store/context.tsx";
import { assertUiSettingsContext } from "../app/features/settings/store/uiContext.tsx";
import { assertDataMaintenanceContext } from "../app/features/settings/store/dataMaintenanceContext.tsx";

test("composeSettingsContextValue merges ui and data maintenance contracts", () => {
  const setTheme = () => {};
  const setCheckboxStyle = () => {};
  const setBarOrientation = () => {};
  const setPrimaryView = () => {};
  const exportDatabase = () => {};
  const importDatabase = async () => {};
  const clearDatabase = () => {};

  const uiSettings = {
    theme: "midnight",
    setTheme,
    checkboxStyle: "rounded",
    setCheckboxStyle,
    barOrientation: "vertical",
    setBarOrientation,
    primaryView: "calendar",
    setPrimaryView,
  };
  const dataMaintenance = {
    exportDatabase,
    importDatabase,
    clearDatabase,
  };

  const value = composeSettingsContextValue(uiSettings, dataMaintenance);

  assert.equal(value.theme, "midnight");
  assert.equal(value.primaryView, "calendar");
  assert.equal(value.exportDatabase, exportDatabase);
  assert.equal(value.importDatabase, importDatabase);
  assert.equal(value.clearDatabase, clearDatabase);
});

test("settings context assertions throw explicit errors", () => {
  assert.throws(
    () => assertUiSettingsContext(undefined),
    /UI settings hooks must be used within UiSettingsProvider/,
  );
  assert.throws(
    () => assertDataMaintenanceContext(undefined),
    /Database hooks must be used within DataMaintenanceProvider/,
  );
  assert.throws(
    () => assertSettingsContext(undefined),
    /Settings hooks must be used within a SettingsProvider/,
  );
});
