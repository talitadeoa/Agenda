/**
 * Supabase Client
 *
 * Singleton client initialized only on the client side.
 * All API modules import the client from here.
 *
 * Environment is read from `@core/config/env` — no raw `import.meta.env` here.
 */

import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@api/database.types';
import { getEnv, type EnvConfig } from '@core/config/env';

let env: EnvConfig | null = null;

try {
    env = getEnv();
} catch (error) {
    // Do not block app bootstrap if env is misconfigured.
    // Downstream APIs already handle `supabase = null` safely.
    console.error('[api/client] Supabase disabled due to invalid environment configuration.', error);
}

let supabase: SupabaseClient<Database> | null = null;

if (env?.isBrowser && env.hasSupabaseCredentials) {
    supabase = createClient<Database>(env.supabaseUrl!, env.supabaseAnonKey!, {
        auth: {
            persistSession: true,
            autoRefreshToken: true,
            detectSessionInUrl: true,
        },
        realtime: {
            params: {
                heartbeat_interval_ms: 60_000,
            },
        },
    });
}

export { supabase };
