/**
 * Identidade determinística para registros gerados por template.
 *
 * Notas criadas a partir de um template (fases da lua, boas-vindas, ocorrências
 * de rotina) não podem depender de `generateId()`: cada reexecução gera ids
 * novos e o `upsert` do Supabase — idempotente apenas por `id` — insere linhas
 * duplicadas. Com uma semente estável (rotina + dia + chave), a mesma nota reusa
 * o mesmo id, então gerar de novo nunca duplica.
 */

function hash32(value: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/** UUID no formato v4 derivado da semente: mesma semente, mesmo id. */
export function stableUuidFromSeed(seed: string): string {
  const hex = (
    hash32(seed).toString(16).padStart(8, "0") +
    hash32(`${seed}#1`).toString(16).padStart(8, "0") +
    hash32(`${seed}#2`).toString(16).padStart(8, "0") +
    hash32(`${seed}#3`).toString(16).padStart(8, "0")
  )
    .slice(0, 32)
    .split("");

  hex[12] = "4";
  hex[16] = "8";

  const value = hex.join("");
  return `${value.slice(0, 8)}-${value.slice(8, 12)}-${value.slice(12, 16)}-${value.slice(16, 20)}-${value.slice(20, 32)}`;
}
