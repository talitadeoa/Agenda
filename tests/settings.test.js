import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { resolve } from "node:path";

import { compactCss, read } from "./helpers/source.js";
import { assertUiSettingsContext } from "../app/features/settings/store/uiContext.tsx";
import {
  resolveStoredThemeState,
  resolveStoredUiSettings,
  resolveThemeColorFromCssVar,
  resolveThemePrefsFromStorage,
  setThemeColorMetaContent,
} from "../app/features/settings/store/modules/uiSettings.ts";
import {
  DARK_THEMES,
  DEFAULT_DARK_THEME,
  DEFAULT_LIGHT_THEME,
  LIGHT_THEMES,
  THEME_ORDER,
  resolveThemeForTimeOfDay,
  resolveThemePreference,
  resolveThemeSelection,
  toggleThemeSlot,
  parseThemePrefs,
  resolveThemePrefsSync,
} from "../app/shared/constants/themes.ts";
import {
  mapDbThemePrefs,
  mapThemePrefsToDbPayload,
} from "../app/api/themePrefs.ts";
import { settingsReducer } from "../app/features/settings/store/reducer.ts";
import { settingsActions } from "../app/features/settings/store/actions.ts";
import { initialSettingsState } from "../app/features/settings/store/state.ts";
import {
  selectDarkTheme,
  selectLightTheme,
  selectThemePrefs,
} from "../app/features/settings/store/selectors.ts";
import { testGroup } from "./helpers/test.js";

const SETTINGS_STORE_DIR = resolve(
  process.cwd(),
  "app/features/settings/store",
);

const contractsFile = resolve(SETTINGS_STORE_DIR, "contracts.ts");
const uiContextFile = resolve(SETTINGS_STORE_DIR, "uiContext.tsx");
const storeIndexFile = resolve(SETTINGS_STORE_DIR, "index.ts");

testGroup("settings: settings store exposes shared contracts module (+2)", [
  ["settings store exposes shared contracts module", () => {
  assert.equal(existsSync(contractsFile), true);

  const contractsSource = read(contractsFile);
  assert.match(contractsSource, /export interface UiSettingsContextValue/);
  assert.match(contractsSource, /export interface UiSettingsProviderProps/);
  assert.doesNotMatch(contractsSource, /DataMaintenanceContextValue/);
}],
  ["ui provider consumes shared contracts instead of redeclaring types", () => {
  const uiSource = read(uiContextFile);

  assert.match(uiSource, /from "\.\/contracts"/);
  assert.doesNotMatch(uiSource, /export interface UiSettingsContextValue/);
}],
  ["store barrel exports ui context value/provider types from shared contracts", () => {
  const source = read(storeIndexFile);
  assert.match(source, /export type \{[\s\S]*UiSettingsContextValue/);
  assert.match(source, /from "\.\/contracts"/);
}],
]);

testGroup("settings: settings context assertion throws explicit error (+2)", [
  ["settings context assertion throws explicit error", () => {
  assert.throws(
    () => assertUiSettingsContext(undefined),
    /UI settings hooks must be used within UiSettingsProvider/,
  );
}],
  ["resolveStoredThemeState normalizes invalid values", () => {
  const themeSet = new Set(["light", "midnight"]);

  const state = resolveStoredThemeState({
    storedTheme: "unknown",
    storedCheckbox: "invalid",
    knownThemeSet: themeSet,
    fallbackTheme: "midnight",
    defaultCheckboxStyle: "minimal",
  });

  assert.deepEqual(state, {
    theme: "midnight",
    checkboxStyle: "minimal",
  });
}],
  ["resolveStoredUiSettings returns defaults when payload is invalid", () => {
  const resolved = resolveStoredUiSettings("{invalid", {
    primaryView: "notes",
  });

  assert.deepEqual(resolved, {
    primaryView: "notes",
  });
}],
]);

testGroup("settings: resolveStoredUiSettings ignores legacy orientation and theme keys (+2)", [
  ["resolveStoredUiSettings ignores legacy orientation and theme keys", () => {
  const defaults = {
    primaryView: "notes",
    showMoonPhase: false,
    calendarRange: "month",
  };

  assert.deepEqual(
    resolveStoredUiSettings(
      JSON.stringify({ autoTheme: false, barOrientation: "horizontal" }),
      defaults,
    ),
    defaults,
  );
  assert.deepEqual(resolveStoredUiSettings(JSON.stringify({}), defaults), defaults);
  assert.deepEqual(
    resolveStoredUiSettings(JSON.stringify({ calendarRange: "week" }), defaults),
    { ...defaults, calendarRange: "week" },
  );
}],
  ["resolveThemeColorFromCssVar trims value and falls back when empty", () => {
  assert.equal(
    resolveThemeColorFromCssVar("  #fffbf7  ", "#101a2b"),
    "#fffbf7",
  );
  assert.equal(resolveThemeColorFromCssVar("", "#101a2b"), "#101a2b");
  assert.equal(resolveThemeColorFromCssVar(null, "#101a2b"), "#101a2b");
}],
  ["setThemeColorMetaContent updates existing theme-color meta", () => {
  const metaNode = {
    attributes: { name: "theme-color", content: "#111111" },
    setAttribute(key, value) {
      this.attributes[key] = value;
    },
  };

  const doc = {
    head: {
      appendChild() {
        throw new Error("should not append when meta exists");
      },
    },
    querySelector(selector) {
      if (selector === 'meta[name="theme-color"]') return metaNode;
      return null;
    },
    createElement() {
      throw new Error("should not create when meta exists");
    },
  };

  setThemeColorMetaContent(doc, "#fffbf7");
  assert.equal(metaNode.attributes.content, "#fffbf7");
}],
]);

test("setThemeColorMetaContent creates theme-color meta when missing", () => {
  const appendedNodes = [];
  const createdMetaNode = {
    attributes: {},
    setAttribute(key, value) {
      this.attributes[key] = value;
    },
  };

  const doc = {
    head: {
      appendChild(node) {
        appendedNodes.push(node);
      },
    },
    querySelector() {
      return null;
    },
    createElement(tag) {
      assert.equal(tag, "meta");
      return createdMetaNode;
    },
  };

  setThemeColorMetaContent(doc, "#f8fafc");
  assert.equal(appendedNodes.length, 1);
  assert.equal(createdMetaNode.attributes.name, "theme-color");
  assert.equal(createdMetaNode.attributes.content, "#f8fafc");
});

const SAO_PAULO_NOON = new Date(Date.UTC(2026, 0, 15, 15));
const SAO_PAULO_MIDNIGHT = new Date(Date.UTC(2026, 0, 16, 3));

testGroup("settings: resolveThemeSelection with a single light slot keeps that light theme all day (+2)", [
  ["resolveThemeSelection with a single light slot keeps that light theme all day", () => {
  assert.equal(
    resolveThemeSelection({ lightTheme: "crystal", darkTheme: null }, SAO_PAULO_NOON),
    "crystal",
  );
  assert.equal(
    resolveThemeSelection({ lightTheme: "crystal", darkTheme: null }, SAO_PAULO_MIDNIGHT),
    "crystal",
  );
}],
  ["resolveThemeSelection with a single dark slot keeps that dark theme by day and night", () => {
  assert.equal(
    resolveThemeSelection({ lightTheme: null, darkTheme: "dracula-night" }, SAO_PAULO_NOON),
    "dracula-night",
  );
  assert.equal(
    resolveThemeSelection({ lightTheme: null, darkTheme: "dracula-night" }, SAO_PAULO_MIDNIGHT),
    "dracula-night",
  );
}],
  ["resolveThemeSelection with both slots follows the sun", () => {
  const selection = { lightTheme: "golden-hour", darkTheme: "midnight" };
  assert.equal(resolveThemeSelection(selection, SAO_PAULO_NOON), "golden-hour");
  assert.equal(resolveThemeSelection(selection, SAO_PAULO_MIDNIGHT), "midnight");
}],
]);

testGroup("settings: resolveThemeSelection with no slot falls back to the sun-driven defaults (+2)", [
  ["resolveThemeSelection with no slot falls back to the sun-driven defaults", () => {
  const empty = { lightTheme: null, darkTheme: null };
  assert.equal(resolveThemeSelection(empty, SAO_PAULO_NOON), DEFAULT_LIGHT_THEME);
  assert.equal(resolveThemeSelection(empty, SAO_PAULO_MIDNIGHT), DEFAULT_DARK_THEME);
}],
  ["resolveThemeSelection ignores a slot filled with a theme of the wrong tone", () => {
  assert.equal(
    resolveThemeSelection({ lightTheme: "midnight", darkTheme: null }, SAO_PAULO_NOON),
    DEFAULT_LIGHT_THEME,
  );
  assert.equal(
    resolveThemeSelection({ lightTheme: null, darkTheme: "paper" }, SAO_PAULO_MIDNIGHT),
    DEFAULT_DARK_THEME,
  );
}],
  ["toggleThemeSlot selects a theme and clears it when clicked again", () => {
  assert.deepEqual(
    toggleThemeSlot({ lightTheme: null, darkTheme: null }, "paper"),
    { lightTheme: "paper", darkTheme: null },
  );
  assert.deepEqual(
    toggleThemeSlot({ lightTheme: "paper", darkTheme: null }, "paper"),
    { lightTheme: null, darkTheme: null },
  );
  assert.deepEqual(
    toggleThemeSlot({ lightTheme: "paper", darkTheme: null }, "midnight"),
    { lightTheme: "paper", darkTheme: "midnight" },
  );
  assert.deepEqual(
    toggleThemeSlot({ lightTheme: "paper", darkTheme: "midnight" }, "midnight"),
    { lightTheme: "paper", darkTheme: null },
  );
}],
]);

testGroup("settings: parseThemePrefs normalizes payloads and migrates the legacy autoTheme flag (+1)", [
  ["parseThemePrefs normalizes payloads and migrates the legacy autoTheme flag", () => {
  assert.deepEqual(parseThemePrefs("{invalid"), {
    lightTheme: null,
    darkTheme: null,
    updatedAt: null,
  });

  assert.deepEqual(
    parseThemePrefs(
      JSON.stringify({
        lightTheme: "golden-hour",
        darkTheme: "midnight",
        updatedAt: "2026-11-22T12:00:00.000Z",
      }),
    ),
    {
      lightTheme: "golden-hour",
      darkTheme: "midnight",
      updatedAt: "2026-11-22T12:00:00.000Z",
    },
  );

  // Tema escuro fixo salvo no formato antigo: vira um único slot preenchido.
  assert.deepEqual(
    parseThemePrefs(
      JSON.stringify({ autoTheme: false, theme: "dracula-night", lightTheme: "paper" }),
    ),
    { lightTheme: null, darkTheme: "dracula-night", updatedAt: null },
  );

  // Alternância automática antiga: preserva os dois slots já escolhidos.
  assert.deepEqual(
    parseThemePrefs(
      JSON.stringify({
        autoTheme: true,
        theme: "paper",
        lightTheme: "crystal",
        darkTheme: "dracula-night",
      }),
    ),
    { lightTheme: "crystal", darkTheme: "dracula-night", updatedAt: null },
  );

  // Alternância automática antiga sem slots salvos: volta ao padrão do sol.
  assert.deepEqual(
    parseThemePrefs(JSON.stringify({ autoTheme: true, theme: "paper" })),
    { lightTheme: null, darkTheme: null, updatedAt: null },
  );
}],
  ["resolveStoredUiSettings no longer owns the theme slots", () => {
  const defaults = {
    primaryView: "notes",
    showMoonPhase: false,
    calendarRange: "month",
  };

  const resolved = resolveStoredUiSettings(
    JSON.stringify({
      lightTheme: "crystal",
      autoTheme: true,
      barOrientation: "horizontal",
    }),
    defaults,
  );
  assert.deepEqual(resolved, defaults);
  assert.equal("autoTheme" in resolved, false);
  assert.equal("lightTheme" in resolved, false);
  assert.equal("barOrientation" in resolved, false);
}],
]);

function createStorage(seed) {
  return {
    getItem(key) {
      return Object.prototype.hasOwnProperty.call(seed, key) ? seed[key] : null;
    },
  };
}

testGroup("settings: resolveThemePrefsFromStorage prefers the new prefs key (+2)", [
  ["resolveThemePrefsFromStorage prefers the new prefs key", () => {
  const storage = createStorage({
    Agenda_theme_prefs: JSON.stringify({
      lightTheme: "crystal",
      darkTheme: "dracula-night",
      updatedAt: "2026-11-22T12:00:00.000Z",
    }),
    Agenda_ui_settings: JSON.stringify({ lightTheme: "paper", darkTheme: "midnight" }),
    Agenda_theme: "paper",
  });

  assert.deepEqual(resolveThemePrefsFromStorage(storage), {
    lightTheme: "crystal",
    darkTheme: "dracula-night",
    updatedAt: "2026-11-22T12:00:00.000Z",
  });
}],
  ["resolveThemePrefsFromStorage migrates the legacy fixed theme", () => {
  const storage = createStorage({
    Agenda_ui_settings: JSON.stringify({
      autoTheme: false,
      lightTheme: "paper",
      darkTheme: "midnight",
    }),
    Agenda_theme: "crystal",
  });

  assert.deepEqual(resolveThemePrefsFromStorage(storage), {
    lightTheme: "crystal",
    darkTheme: null,
    updatedAt: null,
  });
}],
  ["resolveThemePrefsFromStorage does not pin the last applied theme", () => {
  assert.deepEqual(
    resolveThemePrefsFromStorage(
      createStorage({
        Agenda_ui_settings: JSON.stringify({ autoTheme: true }),
        Agenda_theme: "midnight",
      }),
    ),
    { lightTheme: null, darkTheme: null, updatedAt: null },
  );
}],
]);

testGroup("settings: resolveThemePrefsFromStorage migrates the legacy sun mode keeping both slots (+2)", [
  ["resolveThemePrefsFromStorage migrates the legacy sun mode keeping both slots", () => {
  const storage = createStorage({
    Agenda_ui_settings: JSON.stringify({
      autoTheme: true,
      lightTheme: "golden-hour",
      darkTheme: "midnight",
    }),
    Agenda_theme: "golden-hour",
  });

  assert.deepEqual(resolveThemePrefsFromStorage(storage), {
    lightTheme: "golden-hour",
    darkTheme: "midnight",
    updatedAt: null,
  });
}],
  ["resolveThemePrefsFromStorage returns an empty selection for a fresh install", () => {
  assert.deepEqual(resolveThemePrefsFromStorage(createStorage({})), {
    lightTheme: null,
    darkTheme: null,
    updatedAt: null,
  });
}],
  ["resolveThemePrefsSync adopts the remote prefs when they are newer", () => {
  const local = {
    lightTheme: "paper",
    darkTheme: null,
    updatedAt: "2026-11-22T10:00:00.000Z",
  };
  const remote = {
    lightTheme: "crystal",
    darkTheme: "midnight",
    updatedAt: "2026-11-22T12:00:00.000Z",
  };

  assert.deepEqual(resolveThemePrefsSync(local, remote), {
    prefs: remote,
    shouldPush: false,
  });
}],
]);

testGroup("settings: resolveThemePrefsSync pushes the local prefs when they are newer or unknown remotely (+2)", [
  ["resolveThemePrefsSync pushes the local prefs when they are newer or unknown remotely", () => {
  const local = {
    lightTheme: "paper",
    darkTheme: null,
    updatedAt: "2026-11-22T12:00:00.000Z",
  };
  const older = {
    lightTheme: "crystal",
    darkTheme: null,
    updatedAt: "2026-11-22T10:00:00.000Z",
  };

  assert.deepEqual(resolveThemePrefsSync(local, older), {
    prefs: local,
    shouldPush: true,
  });
  assert.deepEqual(resolveThemePrefsSync(local, null), {
    prefs: local,
    shouldPush: true,
  });
  assert.deepEqual(
    resolveThemePrefsSync({ lightTheme: null, darkTheme: null, updatedAt: null }, null),
    {
      prefs: { lightTheme: null, darkTheme: null, updatedAt: null },
      shouldPush: false,
    },
  );
}],
  ["resolveThemePrefsSync keeps the remote prefs when timestamps tie", () => {
  const local = {
    lightTheme: "paper",
    darkTheme: null,
    updatedAt: "2026-11-22T12:00:00.000Z",
  };
  const remote = {
    lightTheme: "crystal",
    darkTheme: "midnight",
    updatedAt: "2026-11-22T12:00:00.000Z",
  };

  assert.deepEqual(resolveThemePrefsSync(local, remote), {
    prefs: remote,
    shouldPush: false,
  });
}],
  ["theme prefs mappers round-trip through the profiles payload", () => {
  const prefs = {
    lightTheme: "golden-hour",
    darkTheme: null,
    updatedAt: "2026-11-22T12:00:00.000Z",
  };

  assert.deepEqual(mapThemePrefsToDbPayload(prefs), {
    lightTheme: "golden-hour",
    darkTheme: null,
    updatedAt: "2026-11-22T12:00:00.000Z",
  });

  assert.deepEqual(mapDbThemePrefs(prefs), prefs);
  assert.deepEqual(mapDbThemePrefs(null), {
    lightTheme: null,
    darkTheme: null,
    updatedAt: null,
  });
  assert.deepEqual(mapDbThemePrefs({ lightTheme: "midnight", darkTheme: "paper" }), {
    lightTheme: null,
    darkTheme: null,
    updatedAt: null,
  });
}],
]);

testGroup("settings: ThemeSelector no longer renders the fixed sun toggle (+2)", [
  ["ThemeSelector no longer renders the fixed sun toggle", () => {
  const source = read("app/components/ThemeSelector/ThemeSelector.tsx");

  assert.doesNotMatch(source, /Acompanhar o sol/);
  assert.doesNotMatch(source, /onAutoThemeChange/);
  assert.match(source, /onToggleTheme/);
  assert.match(source, /theme-circle-btn \$\{isApplied \? "active" : ""\} \$\{isSelected \? "selected" : ""\}/);
}],
  ["mobile e barras desktop compartilham o seletor de temas do menu do usuário", () => {
  const drawer = read("app/layouts/mobile/MobileDrawer.tsx");
  const userMenu = read("app/components/UserMenu/UserMenu.tsx");

  // O drawer não mantém mais um seletor paralelo: delega ao UserMenu.
  assert.doesNotMatch(drawer, /Acompanhar o sol/);
  assert.doesNotMatch(drawer, /setAutoTheme/);
  assert.doesNotMatch(drawer, /mobile-theme-strip/);
  assert.match(drawer, /<UserMenu/);

  assert.doesNotMatch(userMenu, /Acompanhar o sol/);
  assert.doesNotMatch(userMenu, /setAutoTheme/);
  assert.match(userMenu, /<ThemeSelector/);
}],
  ["theme selection CSS styles the saved-but-not-applied slot", () => {
  const components = compactCss(read("app/styles/components.css"));
  const glass = compactCss(read("app/styles/glass.css"));
  assert.match(components, /\.theme-circle-btn\.selected:not\(\.active\) \.theme-circle \{/);
  assert.match(glass, /\[data-surface="glass"\] \.theme-circle-btn\.selected:not\(\.active\) \.theme-circle \{/);
}],
]);

testGroup("settings: settings reducer stores both theme slots from setThemePrefs (+2)", [
  ["settings reducer stores both theme slots from setThemePrefs", () => {
  const next = settingsReducer(
    initialSettingsState,
    settingsActions.setThemePrefs({
      lightTheme: "crystal",
      darkTheme: "obsidian-forge",
      updatedAt: "2026-11-22T12:00:00.000Z",
    }),
  );

  assert.equal(next.lightTheme, "crystal");
  assert.equal(next.darkTheme, "obsidian-forge");
  assert.equal(next.themePrefsUpdatedAt, "2026-11-22T12:00:00.000Z");
  assert.equal(selectLightTheme(next), "crystal");
  assert.equal(selectDarkTheme(next), "obsidian-forge");
  assert.deepEqual(selectThemePrefs(next), {
    lightTheme: "crystal",
    darkTheme: "obsidian-forge",
    updatedAt: "2026-11-22T12:00:00.000Z",
  });
  assert.equal("autoTheme" in initialSettingsState, false);
}],
  ["themes are grouped by tone and the old names are gone", () => {
  assert.ok(LIGHT_THEMES.some((theme) => theme.id === "golden-hour"));
  assert.ok(LIGHT_THEMES.some((theme) => theme.id === "dracula-light"));
  assert.ok(DARK_THEMES.some((theme) => theme.id === "dracula-night"));
  assert.ok(DARK_THEMES.some((theme) => theme.id === "catppuccin"));
  assert.equal(THEME_ORDER.includes("sunrise"), false);
  assert.equal(THEME_ORDER.includes("golden-night"), false);
}],
  ["catppuccin abre os temas escuros e os padroes sao cristal/catppuccin", () => {
  assert.equal(DARK_THEMES[0].id, "catppuccin");
  assert.equal(DEFAULT_LIGHT_THEME, "crystal");
  assert.equal(DEFAULT_DARK_THEME, "catppuccin");
}],
]);

testGroup("settings: resolveThemeForTimeOfDay picks the chosen light theme during the day (+2)", [
  ["resolveThemeForTimeOfDay picks the chosen light theme during the day", () => {
  assert.equal(
    resolveThemeForTimeOfDay("golden-hour", "dracula-night", SAO_PAULO_NOON),
    "golden-hour",
  );
}],
  ["resolveThemeForTimeOfDay picks the chosen dark theme at night", () => {
  assert.equal(
    resolveThemeForTimeOfDay("golden-hour", "dracula-night", SAO_PAULO_MIDNIGHT),
    "dracula-night",
  );
}],
  ["resolveThemePreference only accepts themes of the expected tone", () => {
  assert.equal(
    resolveThemePreference("golden-hour", "light", "paper"),
    "golden-hour",
  );
  assert.equal(resolveThemePreference("midnight", "light", "paper"), "paper");
  assert.equal(
    resolveThemePreference("unknown", "dark", "midnight"),
    "midnight",
  );
}],
]);

testGroup("settings: settings state no longer carries a surface style (+2)", [
  ["settings state no longer carries a surface style", () => {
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
}],
  ["resolveStoredThemeState resolves only theme and checkbox style", () => {
  const resolved = resolveStoredThemeState({
    storedTheme: "crystal",
    storedCheckbox: "rounded",
    knownThemeSet: new Set(["crystal"]),
    fallbackTheme: "crystal",
    defaultCheckboxStyle: "minimal",
  });

  assert.deepEqual(resolved, { theme: "crystal", checkboxStyle: "rounded" });
}],
  ["theme pickers expose no surface selector", () => {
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
}],
]);

testGroup("settings: crystal (glass) surface is the single fixed base (+2)", [
  ["crystal (glass) surface is the single fixed base", () => {
  const root = read("app/root.tsx");
  const uiContext = read("app/features/settings/store/uiContext.tsx");

  assert.match(root, /data-surface="glass"/);
  assert.doesNotMatch(uiContext, /Agenda_surface_style/);
  assert.doesNotMatch(uiContext, /data-surface/);
}],
  ["flat surface styles and its toggle UI are gone", () => {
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
}],
  ["theme pickers no longer explain the sun-following rule", () => {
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
}],
]);
