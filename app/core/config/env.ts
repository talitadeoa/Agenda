/**
 * Environment Configuration
 *
 * Typed, validated access to environment variables.
 * All env reads go through this module — no raw `import.meta.env` elsewhere.
 */

// ── Types ─────────────────────────────────────────────────────────────

export interface EnvConfig {
  /** Supabase project URL */
  supabaseUrl: string | undefined;
  /** Supabase anonymous key */
  supabaseAnonKey: string | undefined;
  /** Whether we're running in the browser */
  isBrowser: boolean;
  /** Whether we're running a production bundle */
  isProd: boolean;
  /** Whether Supabase credentials are available */
  hasSupabaseCredentials: boolean;
}

// ── Singleton ─────────────────────────────────────────────────────────

let _env: EnvConfig | null = null;

type ImportMetaEnvLike = {
  /** Nome canônico (sem prefixo `VITE_`). */
  SUPABASE_URL?: string;
  /** Nome canônico (sem prefixo `VITE_`). */
  SUPABASE_ANON_KEY?: string;
  /** Formato antigo, mantido por compatibilidade. */
  VITE_SUPABASE_URL?: string;
  /** Formato antigo, mantido por compatibilidade. */
  VITE_SUPABASE_ANON_KEY?: string;
  PROD?: boolean;
};

function getImportMetaEnv(): ImportMetaEnvLike | undefined {
  return (import.meta as ImportMeta & { env?: ImportMetaEnvLike }).env;
}

/**
 * `process` só existe no server/Node. No browser (dev sem `.env`, por exemplo)
 * acessá-lo direto lança `ReferenceError: process is not defined`.
 */
function getNodeEnv(
  key:
    | "NODE_ENV"
    | "SUPABASE_URL"
    | "SUPABASE_ANON_KEY"
    | "VITE_SUPABASE_URL"
    | "VITE_SUPABASE_ANON_KEY",
): string | undefined {
  if (typeof process === "undefined" || !process.env) return undefined;
  return process.env[key];
}

/**
 * Lê a primeira variável definida.
 *
 * `SUPABASE_URL`/`SUPABASE_ANON_KEY` são os nomes canônicos; os `VITE_*`
 * continuam aceitos para não quebrar `.env` já configurados.
 */
function pickEnv(
  viteEnv: ImportMetaEnvLike | undefined,
  ...candidates: Array<
    | "SUPABASE_URL"
    | "SUPABASE_ANON_KEY"
    | "VITE_SUPABASE_URL"
    | "VITE_SUPABASE_ANON_KEY"
  >
): string | undefined {
  for (const name of candidates) {
    const fromVite = viteEnv?.[name];
    if (fromVite) return fromVite;
    const fromNode = getNodeEnv(name);
    if (fromNode) return fromNode;
  }
  return undefined;
}

export function getEnv(): EnvConfig {
  if (_env) return _env;

  const viteEnv = getImportMetaEnv();
  const supabaseUrl = pickEnv(
    viteEnv,
    "SUPABASE_URL",
    "VITE_SUPABASE_URL",
  );
  const supabaseAnonKey = pickEnv(
    viteEnv,
    "SUPABASE_ANON_KEY",
    "VITE_SUPABASE_ANON_KEY",
  );
  const isBrowser = typeof window !== 'undefined';
  const isProd =
    typeof viteEnv?.PROD === "boolean"
      ? viteEnv.PROD
      : getNodeEnv("NODE_ENV") === "production";

  const hasSupabaseCredentials = Boolean(supabaseUrl && supabaseAnonKey);
  const hasAnySupabaseCredential = Boolean(supabaseUrl || supabaseAnonKey);

  // Fail fast for partial configuration in any environment.
  if (hasAnySupabaseCredential && !hasSupabaseCredentials) {
    throw new Error(
      "[env] Incomplete Supabase configuration. Provide both SUPABASE_URL and SUPABASE_ANON_KEY.",
    );
  }

  // Fail fast only in production browser runtime.
  // During server-side build/prerender (e.g. Vercel React Router writeBundle),
  // credentials may be intentionally absent and we should not block deployment.
  if (!hasSupabaseCredentials && isProd && isBrowser) {
    throw new Error(
      "[env] Missing Supabase configuration in production. Set SUPABASE_URL and SUPABASE_ANON_KEY.",
    );
  }

  const isTestEnv = getNodeEnv("NODE_ENV") === "test";

  if (!hasSupabaseCredentials && !isProd && !isTestEnv) {
    console.warn("[env] Supabase URL or Key not found. Sync features will be disabled.");
  }

  _env = {
    supabaseUrl,
    supabaseAnonKey,
    isBrowser,
    isProd,
    hasSupabaseCredentials,
  };

  return _env;
}

// ── Convenience accessors ─────────────────────────────────────────────

/** Returns true if running in browser with valid Supabase credentials */
export function canInitSupabase(): boolean {
  const env = getEnv();
  return env.isBrowser && env.hasSupabaseCredentials;
}
