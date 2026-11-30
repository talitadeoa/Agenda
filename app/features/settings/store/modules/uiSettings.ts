import type {
  BarOrientation,
  CalendarViewRange,
  CheckboxStyle,
  PrimaryView,
  ThemeName,
} from "@shared/types";
import {
  EMPTY_THEME_PREFS,
  parseThemePrefs,
  type ThemePrefs,
} from "@shared/constants/themes";

export interface StoredThemeStateResolutionParams {
  storedTheme: string | null;
  storedCheckbox: string | null;
  knownThemeSet: Set<string>;
  fallbackTheme: ThemeName;
  defaultCheckboxStyle: CheckboxStyle;
}

export interface StoredThemeStateResolution {
  theme: ThemeName;
  checkboxStyle: CheckboxStyle;
}

export interface UiSettingsDefaults {
  barOrientation: BarOrientation;
  primaryView: PrimaryView;
  showMoonPhase: boolean;
  calendarRange: CalendarViewRange;
}

export interface UiSettingsSnapshot {
  barOrientation: BarOrientation;
  primaryView: PrimaryView;
  showMoonPhase: boolean;
  calendarRange: CalendarViewRange;
}

export const THEME_PREFS_STORAGE_KEY = "Agenda_theme_prefs";

export interface ThemePrefsStorageLike {
  getItem: (key: string) => string | null;
}

/**
 * Reads the saved theme choices. The dedicated prefs key wins; installs from
 * the previous `autoTheme` model are migrated from `Agenda_ui_settings` +
 * `Agenda_theme` so nobody loses the theme they had picked.
 */
export function resolveThemePrefsFromStorage(
  storage: ThemePrefsStorageLike,
): ThemePrefs {
  const storedPrefs = storage.getItem(THEME_PREFS_STORAGE_KEY);
  if (storedPrefs) return parseThemePrefs(storedPrefs);

  const legacyTheme = storage.getItem("Agenda_theme");
  let legacyUi: Record<string, unknown> = {};
  try {
    const raw = storage.getItem("Agenda_ui_settings");
    if (raw) legacyUi = JSON.parse(raw) as Record<string, unknown>;
  } catch {
    legacyUi = {};
  }

  // No modelo antigo, o modo fixo guardava a escolha real em `Agenda_theme`.
  if (legacyUi.autoTheme === false && legacyTheme) {
    return parseThemePrefs(
      JSON.stringify({ autoTheme: false, theme: legacyTheme }),
    );
  }

  const hasLegacySlots =
    typeof legacyUi.lightTheme === "string" || typeof legacyUi.darkTheme === "string";
  if (hasLegacySlots) return parseThemePrefs(JSON.stringify(legacyUi));

  return EMPTY_THEME_PREFS;
}

interface MetaNodeLike {
  setAttribute: (name: string, value: string) => void;
}

type ThemeColorDocumentLike = Pick<Document, "head" | "querySelector" | "createElement">;

const DEFAULT_THEME_COLOR = "#101a2b";

export function resolveStateAction<T>(
  next: T | ((previous: T) => T),
  previous: T,
): T {
  return typeof next === "function"
    ? (next as (previousValue: T) => T)(previous)
    : next;
}

export function resolveStoredThemeState({
  storedTheme,
  storedCheckbox,
  knownThemeSet,
  fallbackTheme,
  defaultCheckboxStyle,
}: StoredThemeStateResolutionParams): StoredThemeStateResolution {
  const theme =
    storedTheme && knownThemeSet.has(storedTheme)
      ? (storedTheme as ThemeName)
      : fallbackTheme;

  const checkboxStyle: CheckboxStyle =
    storedCheckbox === "minimal" ||
    storedCheckbox === "rounded" ||
    storedCheckbox === "bold"
      ? storedCheckbox
      : defaultCheckboxStyle;

  return {
    theme,
    checkboxStyle,
  };
}

export function resolveStoredUiSettings(
  storedValue: string | null,
  defaults: UiSettingsDefaults,
): UiSettingsSnapshot {
  if (!storedValue) return defaults;

  try {
    const parsed = JSON.parse(storedValue) as Partial<UiSettingsSnapshot>;
    const barOrientation: BarOrientation =
      parsed.barOrientation === "vertical" ||
      parsed.barOrientation === "horizontal"
        ? parsed.barOrientation
        : defaults.barOrientation;

    const primaryView: PrimaryView =
      parsed.primaryView === "notes" || parsed.primaryView === "calendar"
        ? parsed.primaryView
        : defaults.primaryView;

    const showMoonPhase =
      typeof parsed.showMoonPhase === "boolean"
        ? parsed.showMoonPhase
        : defaults.showMoonPhase;

    const calendarRange: CalendarViewRange =
      parsed.calendarRange === "week" || parsed.calendarRange === "month"
        ? parsed.calendarRange
        : defaults.calendarRange;

    return {
      barOrientation,
      primaryView,
      showMoonPhase,
      calendarRange,
    };
  } catch {
    return defaults;
  }
}

export function resolveThemeColorFromCssVar(
  cssVarValue: string | null | undefined,
  fallback = DEFAULT_THEME_COLOR,
) {
  const trimmed = cssVarValue?.trim();
  return trimmed ? trimmed : fallback;
}

export function setThemeColorMetaContent(
  documentLike: ThemeColorDocumentLike,
  themeColor: string,
) {
  const existingMeta = documentLike.querySelector(
    'meta[name="theme-color"]',
  ) as MetaNodeLike | null;
  if (existingMeta) {
    existingMeta.setAttribute("content", themeColor);
    return;
  }

  if (!documentLike.head) return;

  const meta = documentLike.createElement("meta");
  meta.setAttribute("name", "theme-color");
  meta.setAttribute("content", themeColor);
  documentLike.head.appendChild(meta);
}
