import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

function compactCss(value) {
  return value.replace(/\s+/g, " ").trim();
}

import {
  DEFAULT_DARK_THEME,
  DEFAULT_LIGHT_THEME,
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
import {
  resolveStoredUiSettings,
  resolveThemePrefsFromStorage,
} from "../app/features/settings/store/modules/uiSettings.ts";

const SAO_PAULO_NOON = new Date(Date.UTC(2026, 0, 15, 15));
const SAO_PAULO_MIDNIGHT = new Date(Date.UTC(2026, 0, 16, 3));

test("resolveThemeSelection with a single light slot keeps that light theme all day", () => {
  assert.equal(
    resolveThemeSelection({ lightTheme: "crystal", darkTheme: null }, SAO_PAULO_NOON),
    "crystal",
  );
  assert.equal(
    resolveThemeSelection({ lightTheme: "crystal", darkTheme: null }, SAO_PAULO_MIDNIGHT),
    "crystal",
  );
});

test("resolveThemeSelection with a single dark slot keeps that dark theme by day and night", () => {
  assert.equal(
    resolveThemeSelection({ lightTheme: null, darkTheme: "dracula-night" }, SAO_PAULO_NOON),
    "dracula-night",
  );
  assert.equal(
    resolveThemeSelection({ lightTheme: null, darkTheme: "dracula-night" }, SAO_PAULO_MIDNIGHT),
    "dracula-night",
  );
});

test("resolveThemeSelection with both slots follows the sun", () => {
  const selection = { lightTheme: "golden-hour", darkTheme: "midnight" };
  assert.equal(resolveThemeSelection(selection, SAO_PAULO_NOON), "golden-hour");
  assert.equal(resolveThemeSelection(selection, SAO_PAULO_MIDNIGHT), "midnight");
});

test("resolveThemeSelection with no slot falls back to the sun-driven defaults", () => {
  const empty = { lightTheme: null, darkTheme: null };
  assert.equal(resolveThemeSelection(empty, SAO_PAULO_NOON), DEFAULT_LIGHT_THEME);
  assert.equal(resolveThemeSelection(empty, SAO_PAULO_MIDNIGHT), DEFAULT_DARK_THEME);
});

test("resolveThemeSelection ignores a slot filled with a theme of the wrong tone", () => {
  assert.equal(
    resolveThemeSelection({ lightTheme: "midnight", darkTheme: null }, SAO_PAULO_NOON),
    DEFAULT_LIGHT_THEME,
  );
  assert.equal(
    resolveThemeSelection({ lightTheme: null, darkTheme: "paper" }, SAO_PAULO_MIDNIGHT),
    DEFAULT_DARK_THEME,
  );
});

test("toggleThemeSlot selects a theme and clears it when clicked again", () => {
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
});

test("parseThemePrefs normalizes payloads and migrates the legacy autoTheme flag", () => {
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
});

test("resolveStoredUiSettings no longer owns the theme slots", () => {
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
});

function createStorage(seed) {
  return {
    getItem(key) {
      return Object.prototype.hasOwnProperty.call(seed, key) ? seed[key] : null;
    },
  };
}

test("resolveThemePrefsFromStorage prefers the new prefs key", () => {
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
});

test("resolveThemePrefsFromStorage migrates the legacy fixed theme", () => {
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
});

test("resolveThemePrefsFromStorage does not pin the last applied theme", () => {
  assert.deepEqual(
    resolveThemePrefsFromStorage(
      createStorage({
        Agenda_ui_settings: JSON.stringify({ autoTheme: true }),
        Agenda_theme: "midnight",
      }),
    ),
    { lightTheme: null, darkTheme: null, updatedAt: null },
  );
});

test("resolveThemePrefsFromStorage migrates the legacy sun mode keeping both slots", () => {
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
});

test("resolveThemePrefsFromStorage returns an empty selection for a fresh install", () => {
  assert.deepEqual(resolveThemePrefsFromStorage(createStorage({})), {
    lightTheme: null,
    darkTheme: null,
    updatedAt: null,
  });
});

test("resolveThemePrefsSync adopts the remote prefs when they are newer", () => {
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
});

test("resolveThemePrefsSync pushes the local prefs when they are newer or unknown remotely", () => {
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
});

test("resolveThemePrefsSync keeps the remote prefs when timestamps tie", () => {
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
});

test("theme prefs mappers round-trip through the profiles payload", () => {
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
});

test("ThemeSelector no longer renders the fixed sun toggle", () => {
  const source = readFileSync(
    resolve(process.cwd(), "app/components/ThemeSelector/ThemeSelector.tsx"),
    "utf8",
  );

  assert.doesNotMatch(source, /Acompanhar o sol/);
  assert.doesNotMatch(source, /onAutoThemeChange/);
  assert.match(source, /onToggleTheme/);
  assert.match(source, /theme-circle-btn \$\{isApplied \? "active" : ""\} \$\{isSelected \? "selected" : ""\}/);
});

test("mobile e barras desktop compartilham o seletor de temas do menu do usuário", () => {
  const drawer = readFileSync(
    resolve(process.cwd(), "app/layouts/mobile/MobileDrawer.tsx"),
    "utf8",
  );
  const userMenu = readFileSync(
    resolve(process.cwd(), "app/components/UserMenu/UserMenu.tsx"),
    "utf8",
  );

  // O drawer não mantém mais um seletor paralelo: delega ao UserMenu.
  assert.doesNotMatch(drawer, /Acompanhar o sol/);
  assert.doesNotMatch(drawer, /setAutoTheme/);
  assert.doesNotMatch(drawer, /mobile-theme-strip/);
  assert.match(drawer, /<UserMenu/);

  assert.doesNotMatch(userMenu, /Acompanhar o sol/);
  assert.doesNotMatch(userMenu, /setAutoTheme/);
  assert.match(userMenu, /<ThemeSelector/);
});

test("theme selection CSS styles the saved-but-not-applied slot", () => {
  const components = compactCss(
    readFileSync(resolve(process.cwd(), "app/styles/components.css"), "utf8"),
  );
  const glass = compactCss(
    readFileSync(resolve(process.cwd(), "app/styles/glass.css"), "utf8"),
  );
  assert.match(components, /\.theme-circle-btn\.selected:not\(\.active\) \.theme-circle \{/);
  assert.match(glass, /\[data-surface="glass"\] \.theme-circle-btn\.selected:not\(\.active\) \.theme-circle \{/);
});

test("settings reducer stores both theme slots from setThemePrefs", () => {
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
});
