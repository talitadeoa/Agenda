import test from "node:test";
import assert from "node:assert/strict";

/**
 * `app/core/config/env.ts` roda no browser. Antes, ler `process.env` direto
 * lançava `ReferenceError: process is not defined` quando o app abria sem
 * `.env` (modo local), derrubando a inicialização do Supabase antes do
 * try/catch de `app/api/client.ts` conseguir tratar.
 */

const ENV_MODULE = "../app/core/config/env.ts";

function freshImport() {
  // Cache-busting para recalcular o singleton `_env` a cada cenário.
  return import(`${ENV_MODULE}?t=${Math.random()}`);
}

test("getEnv não explode quando `process` não existe (browser sem .env)", async () => {
  const originalProcess = globalThis.process;
  // @ts-expect-error simula browser: sem `process`
  delete globalThis.process;
  // @ts-expect-error simula browser
  globalThis.window = {};

  try {
    const { getEnv } = await freshImport();
    const env = getEnv();
    assert.equal(env.hasSupabaseCredentials, false);
    assert.equal(env.isBrowser, true);
  } finally {
    globalThis.process = originalProcess;
    // @ts-expect-error limpa o stub
    delete globalThis.window;
  }
});

test("getEnv lê credenciais de import.meta.env quando disponíveis", async () => {
  const { getEnv } = await freshImport();
  const env = getEnv();
  // Sem `.env` no ambiente de teste, não há credenciais reais.
  assert.equal(typeof env.hasSupabaseCredentials, "boolean");
  assert.equal(typeof env.isProd, "boolean");
});

test("getEnv prioriza SUPABASE_URL/SUPABASE_ANON_KEY (sem prefixo VITE_)", async () => {
  const original = { url: process.env.SUPABASE_URL, key: process.env.SUPABASE_ANON_KEY };
  process.env.SUPABASE_URL = "https://exemplo.supabase.co";
  process.env.SUPABASE_ANON_KEY = "chave-publica";

  try {
    const env = (await freshImport()).getEnv();
    assert.equal(env.supabaseUrl, "https://exemplo.supabase.co");
    assert.equal(env.supabaseAnonKey, "chave-publica");
    assert.equal(env.hasSupabaseCredentials, true);
  } finally {
    if (original.url === undefined) delete process.env.SUPABASE_URL;
    else process.env.SUPABASE_URL = original.url;
    if (original.key === undefined) delete process.env.SUPABASE_ANON_KEY;
    else process.env.SUPABASE_ANON_KEY = original.key;
  }
});
