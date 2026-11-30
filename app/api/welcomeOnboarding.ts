import { supabase } from "@api/client";
import type { DbInsert, DbRow, DbUpdate } from "@api/database.types";
import type {
  WelcomeDeviceState,
  WelcomeDeviceType,
  WelcomeOnboardingState,
} from "@shared/utils/welcomeOnboarding";
import { createSessionCache } from "@shared/utils/sessionCache";
import { logError } from "@shared/utils/logger";

export type DbWelcomeOnboardingRow = DbRow<"welcome_onboarding">;
export type DbWelcomeOnboardingInsert = DbInsert<"welcome_onboarding">;
export type DbWelcomeOnboardingUpdate = DbUpdate<"welcome_onboarding">;

interface WelcomeOnboardingLoader {
  loadByUser: (userId: string) => Promise<WelcomeOnboardingState>;
  ensureDeviceState?: (
    userId: string,
    deviceType: WelcomeDeviceType,
    firstSeenDate: string,
    firstSeenAt: string,
    insertedAt?: string | null,
  ) => Promise<WelcomeDeviceState | null>;
}

interface GetStateForDeviceOptions {
  /** Injetável para teste; em produção é o próprio adapter remoto. */
  remote?: WelcomeOnboardingLoader;
  cacheKey?: string;
  todayStr: string;
  nowIso: string;
  localDeviceState?: WelcomeDeviceState;
}

interface ResolvedGetStateOptions {
  cacheKey: string;
  todayStr: string;
  nowIso: string;
  localDeviceState?: WelcomeDeviceState;
}

interface WelcomeOnboardingAdapter extends WelcomeOnboardingLoader {
  isAvailable(): boolean;
  getStateForDevice(
    userId: string,
    deviceType: WelcomeDeviceType,
    options: GetStateForDeviceOptions,
  ): Promise<WelcomeOnboardingState>;
  clearSessionCache(cacheKey?: string): void;
  rememberDeviceState(
    userId: string,
    deviceType: WelcomeDeviceType,
    deviceState: WelcomeDeviceState,
    cacheKey?: string,
  ): void;
  ensureDeviceState(
    userId: string,
    deviceType: WelcomeDeviceType,
    firstSeenDate: string,
    firstSeenAt: string,
    insertedAt?: string | null,
  ): Promise<WelcomeDeviceState | null>;
  markInserted(
    userId: string,
    deviceType: WelcomeDeviceType,
    insertedAt: string,
  ): Promise<boolean>;
}

const onboardingCache = createSessionCache<WelcomeOnboardingState>();

function deviceStateFromLocal(
  localDeviceState: WelcomeDeviceState | undefined,
): WelcomeDeviceState | null {
  if (!localDeviceState) return null;
  return {
    firstSeenDate: localDeviceState.firstSeenDate,
    firstSeenAt: localDeviceState.firstSeenAt,
    insertedAt: localDeviceState.insertedAt ?? null,
  };
}

function mapRowToDeviceState(row: DbWelcomeOnboardingRow): WelcomeDeviceState {
  return {
    firstSeenDate: row.first_seen_date,
    firstSeenAt: row.first_seen_at,
    insertedAt: row.welcome_inserted_at,
  };
}

async function fetchDeviceRow(
  userId: string,
  deviceType: WelcomeDeviceType,
): Promise<DbWelcomeOnboardingRow | null> {
  if (!supabase) return null;

  const { data, error } = await supabase
    .from("welcome_onboarding")
    .select("*")
    .eq("user_id", userId)
    .eq("device_type", deviceType)
    .maybeSingle();

  if (error) {
    logError("Error fetching welcome onboarding state:", error);
    return null;
  }

  return (data as DbWelcomeOnboardingRow | null) ?? null;
}

async function loadStateForDevice(
  remote: WelcomeOnboardingLoader,
  userId: string,
  deviceType: WelcomeDeviceType,
  { cacheKey, todayStr, nowIso, localDeviceState }: ResolvedGetStateOptions,
): Promise<WelcomeOnboardingState> {
  const state = await onboardingCache.getOrLoad(cacheKey, () =>
    remote.loadByUser(userId),
  );

  if (state[deviceType]) return state;

  // O estado local é espelho do remoto: quando existe, não vale gastar um
  // round-trip só para reafirmar o que já foi persistido.
  const ensured = localDeviceState
    ? null
    : ((await remote.ensureDeviceState?.(
        userId,
        deviceType,
        todayStr,
        nowIso,
        null,
      )) ?? null);

  // Sem estado local nem remoto não inventamos um: era assim antes e evita
  // reinserir as notas de boas-vindas quando o ensure falha.
  const deviceState = ensured ?? deviceStateFromLocal(localDeviceState);
  if (!deviceState) return state;

  const next: WelcomeOnboardingState = { ...state, [deviceType]: deviceState };
  onboardingCache.set(cacheKey, next);
  return next;
}

export const welcomeOnboardingRemote: WelcomeOnboardingAdapter = {
  isAvailable(): boolean {
    return !!supabase;
  },

  async loadByUser(userId: string): Promise<WelcomeOnboardingState> {
    if (!supabase) return {};

    const { data, error } = await supabase
      .from("welcome_onboarding")
      .select("*")
      .eq("user_id", userId);

    if (error || !data) {
      logError("Error loading welcome onboarding by user:", error);
      return {};
    }

    const state: WelcomeOnboardingState = {};
    const rows = data as DbWelcomeOnboardingRow[];
    for (const row of rows) {
      if (row.device_type === "desktop" || row.device_type === "mobile") {
        state[row.device_type] = mapRowToDeviceState(row);
      }
    }
    return state;
  },

  /**
   * Estado de onboarding com o device atual preenchido. O load remoto é feito
   * uma vez por sessão (antes era 1 fetch a cada troca de dia) e cada device é
   * resolvido uma única vez; depois disso tudo vem da memória.
   */
  async getStateForDevice(
    userId: string,
    deviceType: WelcomeDeviceType,
    {
      remote = welcomeOnboardingRemote,
      cacheKey = `welcome-onboarding:${userId}`,
      todayStr,
      nowIso,
      localDeviceState,
    }: GetStateForDeviceOptions,
  ): Promise<WelcomeOnboardingState> {
    return loadStateForDevice(remote, userId, deviceType, {
      cacheKey,
      todayStr,
      nowIso,
      localDeviceState,
    });
  },

  /** Invalida o cache de sessão (troca de usuário em teste ou logout). */
  clearSessionCache(cacheKey?: string) {
    onboardingCache.clear(cacheKey);
  },

  /**
   * Reflete no cache uma mudança de estado feita por outro caminho (ex.: o
   * `insertedAt` gravado por `markInserted`). Sem isso a sessão continuaria
   * achando que as boas-vindas ainda não foram inseridas.
   */
  rememberDeviceState(
    userId: string,
    deviceType: WelcomeDeviceType,
    deviceState: WelcomeDeviceState,
    cacheKey = `welcome-onboarding:${userId}`,
  ): void {
    const cached = onboardingCache.get(cacheKey);
    if (!cached) return;
    onboardingCache.set(cacheKey, { ...cached, [deviceType]: deviceState });
  },

  async ensureDeviceState(
    userId: string,
    deviceType: WelcomeDeviceType,
    firstSeenDate: string,
    firstSeenAt: string,
    insertedAt?: string | null,
  ): Promise<WelcomeDeviceState | null> {
    const existing = await fetchDeviceRow(userId, deviceType);
    if (existing) return mapRowToDeviceState(existing);
    if (!supabase) return null;

    const row: DbWelcomeOnboardingInsert = {
      user_id: userId,
      device_type: deviceType,
      first_seen_date: firstSeenDate,
      first_seen_at: firstSeenAt,
      welcome_inserted_at: insertedAt ?? null,
      welcome_version: "v1",
    };

    const { error } = await supabase
      .from("welcome_onboarding")
      .upsert([row], { onConflict: "user_id,device_type", ignoreDuplicates: true });

    if (error) {
      logError("Error ensuring welcome onboarding state:", error);
      return null;
    }

    const stored = await fetchDeviceRow(userId, deviceType);
    return stored ? mapRowToDeviceState(stored) : null;
  },

  async markInserted(
    userId: string,
    deviceType: WelcomeDeviceType,
    insertedAt: string,
  ): Promise<boolean> {
    if (!supabase) return false;

    const updates: DbWelcomeOnboardingUpdate = {
      welcome_inserted_at: insertedAt,
      updated_at: insertedAt,
    };

    const { error } = await supabase
      .from("welcome_onboarding")
      .update(updates)
      .eq("user_id", userId)
      .eq("device_type", deviceType)
      .is("welcome_inserted_at", null);

    if (error) {
      logError("Error marking welcome onboarding as inserted:", error);
      return false;
    }
    return true;
  },
};
