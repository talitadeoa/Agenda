/**
 * Farol do painel: preferências lidas de `profiles.farol_prefs`.
 * Quem altera é a Muse (via MCP); o app só lê e aplica na animação.
 */

import { supabase } from "@api/client";
import type { DbUpdate } from "@api/database.types";
import { parseFarolPrefs } from "@shared/constants/farol";
import type { FarolPrefs } from "@shared/types";
import { logError } from "@shared/utils/logger";

export function mapFarolPrefsToDbPayload(prefs: FarolPrefs) {
  return {
    ritmo: prefs.ritmo,
    amplitude: prefs.amplitude,
    brilho: prefs.brilho,
    motivo: prefs.motivo,
    updatedAt: prefs.updatedAt,
  };
}

export function mapDbFarolPrefs(value: unknown): FarolPrefs {
  return parseFarolPrefs(value);
}

export const farolPrefsRemote = {
  isAvailable(): boolean {
    return !!supabase;
  },

  async load(userId: string): Promise<FarolPrefs | null> {
    if (!supabase) return null;

    const { data, error } = await supabase
      .from("profiles")
      .select("farol_prefs")
      .eq("id", userId)
      .maybeSingle();

    if (error) {
      logError("Error loading farol preferences:", error);
      return null;
    }

    return mapDbFarolPrefs(
      (data as { farol_prefs?: unknown } | null)?.farol_prefs,
    );
  },

  async save(userId: string, prefs: FarolPrefs): Promise<boolean> {
    if (!supabase) return false;

    const update: DbUpdate<"profiles"> = {
      farol_prefs: mapFarolPrefsToDbPayload(prefs),
      updated_at: new Date().toISOString(),
    };

    const { error } = await supabase
      .from("profiles")
      .update(update)
      .eq("id", userId);

    if (error) {
      logError("Error saving farol preferences:", error);
      return false;
    }
    return true;
  },
};
