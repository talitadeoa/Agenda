/**
 * Theme preferences API
 *
 * Stores the user's light/dark theme picks in `profiles.theme_prefs` so the
 * choice follows the account across devices.
 */

import { supabase } from "@api/client";
import type { DbUpdate } from "@api/database.types";
import {
  EMPTY_THEME_PREFS,
  parseThemePrefs,
  type ThemePrefs,
} from "@shared/constants/themes";
import { logError } from "@shared/utils/logger";

export function mapThemePrefsToDbPayload(prefs: ThemePrefs) {
  return {
    lightTheme: prefs.lightTheme,
    darkTheme: prefs.darkTheme,
    updatedAt: prefs.updatedAt,
  };
}

export function mapDbThemePrefs(value: unknown): ThemePrefs {
  if (!value) return EMPTY_THEME_PREFS;
  return parseThemePrefs(
    typeof value === "string" ? value : JSON.stringify(value),
  );
}

export const themePrefsRemote = {
  isAvailable(): boolean {
    return !!supabase;
  },

  async load(userId: string): Promise<ThemePrefs | null> {
    if (!supabase) return null;

    const { data, error } = await supabase
      .from("profiles")
      .select("theme_prefs")
      .eq("id", userId)
      .maybeSingle();

    if (error) {
      logError("Error loading theme preferences:", error);
      return null;
    }

    return mapDbThemePrefs(
      (data as { theme_prefs?: unknown } | null)?.theme_prefs,
    );
  },

  async save(userId: string, prefs: ThemePrefs): Promise<boolean> {
    if (!supabase) return false;

    const update: DbUpdate<"profiles"> = {
      theme_prefs: mapThemePrefsToDbPayload(prefs),
      updated_at: new Date().toISOString(),
    };

    const { error } = await supabase
      .from("profiles")
      .update(update)
      .eq("id", userId);

    if (error) {
      logError("Error saving theme preferences:", error);
      return false;
    }
    return true;
  },
};
