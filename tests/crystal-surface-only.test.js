import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { resolveStoredThemeState } from "../app/features/settings/store/modules/uiSettings.ts";
import { initialSettingsState } from "../app/features/settings/store/state.ts";
import { settingsActions } from "../app/features/settings/store/actions.ts";
import { settingsReducer } from "../app/features/settings/store/reducer.ts";

function read(relativePath) {
  return readFileSync(resolve(process.cwd(), relativePath), "utf8");
}

test("settings state no longer carries a surface style", () => {
  assert.equal("surfaceStyle" in initialSettingsState, false);

  const next = settingsReducer(
    initialSettingsState,
    settingsActions.setCheckboxStyle("bold"),
  );
  assert.equal("surfaceStyle" in next, false);
  assert.equal(
    Object.values(settingsActions).some((action) =>
      String(action).includes("setSurfaceStyle"),
    ),
    false,
  );
});

test("resolveStoredThemeState resolves only theme and checkbox style", () => {
  const resolved = resolveStoredThemeState({
    storedTheme: "crystal",
    storedCheckbox: "rounded",
    knownThemeSet: new Set(["crystal"]),
    fallbackTheme: "crystal",
    defaultCheckboxStyle: "minimal",
  });

  assert.deepEqual(resolved, { theme: "crystal", checkboxStyle: "rounded" });
});

test("theme pickers expose no surface selector", () => {
  const themeSelector = read("app/components/ThemeSelector/ThemeSelector.tsx");
  const mobileDrawer = read("app/layouts/mobile/MobileDrawer.tsx");
  const useTheme = read("app/features/settings/hooks/useTheme.ts");
  const header = read("app/components/Header/Header.tsx");
  const verticalNav = read("app/components/VerticalNav/VerticalNav.tsx");

  for (const source of [themeSelector, mobileDrawer]) {
    assert.doesNotMatch(source, /surfaceStyle/);
    assert.doesNotMatch(source, /ThemeSurface/);
    assert.doesNotMatch(source, /onSurfaceStyleChange/);
    assert.doesNotMatch(source, /setSurfaceStyle/);
  }

  assert.doesNotMatch(themeSelector, /layout-toggle-btn glass-preset-btn/);
  assert.doesNotMatch(mobileDrawer, /mobile-surface-option/);

  for (const source of [useTheme, header, verticalNav]) {
    assert.doesNotMatch(source, /surfaceStyle/);
  }
});

test("crystal (glass) surface is the single fixed base", () => {
  const root = read("app/root.tsx");
  const uiContext = read("app/features/settings/store/uiContext.tsx");

  assert.match(root, /data-surface="glass"/);
  assert.doesNotMatch(uiContext, /Agenda_surface_style/);
  assert.doesNotMatch(uiContext, /data-surface/);
});

test("flat surface styles and its toggle UI are gone", () => {
  const cssFiles = [
    "app/styles/themes.css",
    "app/styles/glass.css",
    "app/styles/components.css",
    "app/styles/mobile.css",
  ];

  for (const file of cssFiles) {
    const css = read(file);
    assert.equal(css.includes('[data-surface="flat"]'), false, file);
  }

  const components = read("app/styles/components.css");
  const mobile = read("app/styles/mobile.css");

  assert.equal(components.includes(".mobile-surface-option"), false);
  assert.equal(mobile.includes(".mobile-surface-toggle"), false);
  assert.equal(mobile.includes(".mobile-surface-option"), false);
});

test("theme pickers no longer explain the sun-following rule", () => {
  const themeSelector = read("app/components/ThemeSelector/ThemeSelector.tsx");
  const mobileDrawer = read("app/layouts/mobile/MobileDrawer.tsx");
  const components = read("app/styles/components.css");
  const mobile = read("app/styles/mobile.css");

  for (const source of [themeSelector, mobileDrawer]) {
    assert.equal(source.includes("Claro de dia"), false);
    assert.equal(source.includes("Tema fixo"), false);
    assert.equal(source.includes("alternar com o sol"), false);
    assert.equal(source.includes("theme-picker-hint"), false);
    assert.equal(source.includes("mobile-theme-hint"), false);
  }

  assert.equal(components.includes(".theme-picker-hint"), false);
  assert.equal(mobile.includes(".mobile-theme-hint"), false);
});
