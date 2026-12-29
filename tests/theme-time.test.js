import test from "node:test";
import assert from "node:assert/strict";

import {
  DARK_THEMES,
  DEFAULT_DARK_THEME,
  DEFAULT_LIGHT_THEME,
  LIGHT_THEMES,
  THEME_ORDER,
  resolveThemeForTimeOfDay,
  resolveThemePreference,
} from "../app/shared/constants/themes.ts";

// Noon and midnight in São Paulo, expressed as absolute UTC instants so the
// assertions do not depend on the machine timezone.
const SAO_PAULO_NOON = new Date(Date.UTC(2026, 0, 15, 15));
const SAO_PAULO_MIDNIGHT = new Date(Date.UTC(2026, 0, 16, 3));

test("themes are grouped by tone and the old names are gone", () => {
  assert.ok(LIGHT_THEMES.some((theme) => theme.id === "golden-hour"));
  assert.ok(LIGHT_THEMES.some((theme) => theme.id === "dracula-light"));
  assert.ok(DARK_THEMES.some((theme) => theme.id === "dracula-night"));
  assert.ok(DARK_THEMES.some((theme) => theme.id === "catppuccin"));
  assert.equal(THEME_ORDER.includes("sunrise"), false);
  assert.equal(THEME_ORDER.includes("golden-night"), false);
});

test("catppuccin abre os temas escuros e os padroes sao cristal/catppuccin", () => {
  assert.equal(DARK_THEMES[0].id, "catppuccin");
  assert.equal(DEFAULT_LIGHT_THEME, "crystal");
  assert.equal(DEFAULT_DARK_THEME, "catppuccin");
});

test("resolveThemeForTimeOfDay picks the chosen light theme during the day", () => {
  assert.equal(
    resolveThemeForTimeOfDay("golden-hour", "dracula-night", SAO_PAULO_NOON),
    "golden-hour",
  );
});

test("resolveThemeForTimeOfDay picks the chosen dark theme at night", () => {
  assert.equal(
    resolveThemeForTimeOfDay("golden-hour", "dracula-night", SAO_PAULO_MIDNIGHT),
    "dracula-night",
  );
});

test("resolveThemePreference only accepts themes of the expected tone", () => {
  assert.equal(
    resolveThemePreference("golden-hour", "light", "paper"),
    "golden-hour",
  );
  assert.equal(resolveThemePreference("midnight", "light", "paper"), "paper");
  assert.equal(
    resolveThemePreference("unknown", "dark", "midnight"),
    "midnight",
  );
});
