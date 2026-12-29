import type {
  ThemeName,
  ThemeOption,
  ThemePrefs,
  ThemeTone,
} from "@shared/types";
import { isDaylight } from "@shared/utils/sunTimes";

const THEME_OPTIONS: ThemeOption[] = [
  {
    id: "golden-hour",
    label: "Golden Hour",
    description: "Fundo quase branco com dourado quente e um toque de rosa",
    tone: "light",
    swatch: ["#fffdf6", "#facc15", "#f472b6", "#f59e0b"],
  },
  {
    id: "paper",
    label: "Folha Limpa",
    description: "Claro, minimalista e com sutis tons de grafite",
    tone: "light",
    swatch: ["#fdfbf6", "#f5f0e7", "#d4d0c7", "#94a3b8"],
  },
  {
    id: "crystal",
    label: "Cristal",
    description: "Vidro polido com azul elétrico e vermelho saturado",
    tone: "light",
    swatch: ["#2f7bff", "#44b5ff", "#ff375f", "#ff6a88"],
  },
  {
    id: "dracula-light",
    label: "Dracula Claro",
    description: "Paleta Dracula em fundo claro: violeta, rosa, ciano e verde",
    tone: "light",
    swatch: ["#fbf8ff", "#8b5cf6", "#db2777", "#0e7490"],
  },
  {
    id: "catppuccin",
    label: "Catppuccin",
    description: "Mocha: base azulada profunda com mauve, azul e rosa pastel",
    tone: "dark",
    swatch: ["#1e1e2e", "#cba6f7", "#89b4fa", "#f5c2e7"],
  },
  {
    id: "obsidian-forge",
    label: "Forja Obsidiana",
    description: "Noite industrial com lava laranja, jade e limao acido",
    tone: "dark",
    swatch: ["#0f1419", "#ff7a1a", "#2dd4a8", "#c4f053"],
  },
  {
    id: "midnight",
    label: "Meia-noite",
    description: "Azul profundo com ciano elétrico e lilás suave",
    tone: "dark",
    swatch: ["#0f172a", "#1f2937", "#22d3ee", "#a78bfa"],
  },
  {
    id: "dracula-night",
    label: "Dracula",
    description: "Rosa neon, verde ácido e ciano sobre fundo noite Drácula",
    tone: "dark",
    swatch: ["#0e1419", "#ff79c6", "#50fa7b", "#8be9fd"],
  },
];

export const THEME_ORDER: ThemeName[] = THEME_OPTIONS.map((t) => t.id);
export const LIGHT_THEMES = THEME_OPTIONS.filter((t) => t.tone === "light");
export const DARK_THEMES = THEME_OPTIONS.filter((t) => t.tone === "dark");
export const KNOWN_THEME_SET = new Set<ThemeName>(THEME_ORDER);

export const DEFAULT_LIGHT_THEME: ThemeName = "crystal";
export const DEFAULT_DARK_THEME: ThemeName = "catppuccin";

export function getThemeOption(theme: ThemeName): ThemeOption {
  return THEME_OPTIONS.find((option) => option.id === theme) ?? THEME_OPTIONS[0];
}

function getThemeTone(theme: ThemeName): ThemeTone {
  return getThemeOption(theme).tone;
}

export function resolveThemePreference(
  value: unknown,
  tone: ThemeTone,
  fallback: ThemeName,
): ThemeName {
  const match = THEME_OPTIONS.find(
    (option) => option.id === value && option.tone === tone,
  );
  return match?.id ?? fallback;
}

export function themeSwatchGradient(colors: string[]): string {
  return colors.length > 1
    ? `linear-gradient(135deg, ${colors.join(", ")})`
    : colors[0] ?? "#fff";
}

export function resolveThemeForTimeOfDay(
  lightTheme: ThemeName,
  darkTheme: ThemeName,
  date = new Date(),
): ThemeName {
  return isDaylight(date) ? lightTheme : darkTheme;
}

export interface ThemeSelection {
  lightTheme: ThemeName | null;
  darkTheme: ThemeName | null;
}

export type { ThemePrefs };

export const EMPTY_THEME_PREFS: ThemePrefs = {
  lightTheme: null,
  darkTheme: null,
  updatedAt: null,
};

/**
 * Resolves the theme applied now from the user's saved choices: a single picked
 * slot is always applied, both slots alternate with the sun and an empty
 * selection follows the sun-driven defaults.
 */
export function resolveThemeSelection(
  selection: ThemeSelection,
  date = new Date(),
): ThemeName {
  const lightTheme = isValidThemeSlot(selection.lightTheme, "light");
  const darkTheme = isValidThemeSlot(selection.darkTheme, "dark");

  if (lightTheme && darkTheme) {
    return resolveThemeForTimeOfDay(lightTheme, darkTheme, date);
  }
  if (lightTheme) return lightTheme;
  if (darkTheme) return darkTheme;

  return resolveThemeForTimeOfDay(
    DEFAULT_LIGHT_THEME,
    DEFAULT_DARK_THEME,
    date,
  );
}

function isValidThemeSlot(
  value: ThemeName | null | undefined,
  tone: ThemeTone,
): ThemeName | null {
  if (!value) return null;
  return THEME_OPTIONS.some(
    (option) => option.id === value && option.tone === tone,
  )
    ? value
    : null;
}

/** Picks or clears the slot that matches the theme tone. */
export function toggleThemeSlot(
  selection: ThemeSelection,
  theme: ThemeName,
): ThemeSelection {
  const tone = getThemeTone(theme);

  if (tone === "light") {
    return {
      lightTheme: selection.lightTheme === theme ? null : theme,
      darkTheme: selection.darkTheme,
    };
  }

  return {
    lightTheme: selection.lightTheme,
    darkTheme: selection.darkTheme === theme ? null : theme,
  };
}

export interface ThemePrefsSyncPlan {
  prefs: ThemePrefs;
  shouldPush: boolean;
}

/**
 * Decides which side of the sync wins: the most recent `updatedAt`. Local prefs
 * that were never persisted push to an empty remote; ties keep the remote.
 */
export function resolveThemePrefsSync(
  local: ThemePrefs,
  remote: ThemePrefs | null,
): ThemePrefsSyncPlan {
  if (!remote || !remote.updatedAt) {
    return { prefs: local, shouldPush: Boolean(local.updatedAt) };
  }
  if (!local.updatedAt) return { prefs: remote, shouldPush: false };

  const localTime = Date.parse(local.updatedAt);
  const remoteTime = Date.parse(remote.updatedAt);

  return remoteTime >= localTime
    ? { prefs: remote, shouldPush: false }
    : { prefs: local, shouldPush: true };
}

interface LegacyThemePrefsPayload {
  lightTheme?: unknown;
  darkTheme?: unknown;
  updatedAt?: unknown;
  autoTheme?: unknown;
  theme?: unknown;
}

/**
 * Normalizes a stored preference payload. Payloads from the previous
 * `autoTheme` model are migrated: a fixed tone becomes the only filled slot,
 * while the sun-following mode keeps whatever tone was stored.
 */
export function parseThemePrefs(raw: string | null | undefined): ThemePrefs {
  if (!raw) return EMPTY_THEME_PREFS;

  let parsed: LegacyThemePrefsPayload;
  try {
    parsed = JSON.parse(raw) as LegacyThemePrefsPayload;
  } catch {
    return EMPTY_THEME_PREFS;
  }

  const updatedAt =
    typeof parsed.updatedAt === "string" && parsed.updatedAt
      ? parsed.updatedAt
      : null;

  // O modelo antigo sempre gravava `autoTheme`; sem essa chave o payload já
  // está no formato de slots.
  if (!("autoTheme" in parsed)) {
    return {
      lightTheme: isValidThemeSlot(parsed.lightTheme as ThemeName, "light"),
      darkTheme: isValidThemeSlot(parsed.darkTheme as ThemeName, "dark"),
      updatedAt,
    };
  }

  const legacyTheme = KNOWN_THEME_SET.has(parsed.theme as ThemeName)
    ? (parsed.theme as ThemeName)
    : null;
  const followsSun = parsed.autoTheme !== false;

  if (!followsSun) {
    if (!legacyTheme) return { ...EMPTY_THEME_PREFS, updatedAt };
    return {
      lightTheme: legacyTheme && getThemeTone(legacyTheme) === "light" ? legacyTheme : null,
      darkTheme: legacyTheme && getThemeTone(legacyTheme) === "dark" ? legacyTheme : null,
      updatedAt,
    };
  }

  return {
    lightTheme: isValidThemeSlot(parsed.lightTheme as ThemeName, "light"),
    darkTheme: isValidThemeSlot(parsed.darkTheme as ThemeName, "dark"),
    updatedAt,
  };
}
