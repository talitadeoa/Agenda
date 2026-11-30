/**
 * Remove blocos de boas-vindas duplicados no mesmo dia.
 *
 * Sintoma tratado: as "welcome notes" eram reinseridas várias vezes no mesmo
 * dia (uma a cada carga), porque
 *   - a tabela `welcome_onboarding` não existia no Supabase, então
 *     `markInserted` sempre falhava e o dia nunca era marcado como concluído;
 *   - `getWelcomeNotes` gerava ids novos a cada chamada, e o `upsert` só é
 *     idempotente por `id`.
 *
 * A correção está no app (ids determinísticos + marcador local + checagem por
 * conteúdo). Este script limpa o que já foi duplicado: em cada (user, date),
 * as notas de boas-vindas são agrupadas por instante de criação; fica o bloco
 * mais completo e os demais são apagados (com as sobras vazias do template).
 *
 * Por padrão só relata (dry-run). Use --apply para apagar de verdade.
 *
 * Uso:
 *   node scripts/cleanup-duplicate-welcome-notes.mjs [--user <uuid>] [--apply]
 */
import "dotenv/config";

const SUPABASE_URL = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
const SERVICE_KEY =
  process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SERVICE_KEY) {
  console.error(
    "Faltam VITE_SUPABASE_URL/SUPABASE_URL ou SUPABASE_SERVICE_ROLE_KEY.",
  );
  process.exit(1);
}

const args = process.argv.slice(2);
const argValue = (name) => {
  const index = args.indexOf(`--${name}`);
  return index >= 0 ? args[index + 1] : undefined;
};

const userIdFilter = argValue("user");
const apply = args.includes("--apply");

const headers = {
  apikey: SERVICE_KEY,
  Authorization: `Bearer ${SERVICE_KEY}`,
  "Content-Type": "application/json",
};

/**
 * Trechos (texto sem HTML, minúsculo) que identificam as notas de boas-vindas
 * de cada device. Comparar pelo começo do texto evita depender de formatação.
 */
const WELCOME_SIGNATURES = [
  "você pode editar este texto",
  "precisa fazer rotineiramente",
  "#tags #desse #jeito",
  "apagando todo este texto",
  "segurar a tecla meta",
  "toque na data para abrir o calendário",
  "toque ou deslize na barra abaixo",
  "deslize sobre a nota para excluir",
  "segure o + para escolher",
  "reaparecer automaticamente",
  "organize suas anotações com #tags #assim",
];

function normalize(text) {
  return String(text ?? "")
    .replace(/<[^>]*>/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function isWelcomeNote(note) {
  const text = normalize(note.text);
  if (!text) return false;
  return WELCOME_SIGNATURES.some((signature) => text.includes(signature));
}

/** Sobras do template: linha em branco ou checkbox vazia, sem rotina/pai. */
function isTemplateTail(note) {
  if (normalize(note.text)) return false;
  return !note.routine_id && !note.parent_id;
}

async function rest(path, init = {}) {
  const response = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...init,
    headers: { ...headers, ...(init.headers || {}) },
  });
  if (!response.ok) {
    throw new Error(`${response.status} ${await response.text()}`);
  }
  const text = await response.text();
  return text ? JSON.parse(text) : null;
}

async function fetchAllPages(path, pageSize = 1000) {
  const rows = [];
  for (let offset = 0; ; offset += pageSize) {
    const page = await rest(`${path}&limit=${pageSize}&offset=${offset}`);
    rows.push(...page);
    if (page.length < pageSize) break;
  }
  return rows;
}

function chunk(values, size) {
  const result = [];
  for (let i = 0; i < values.length; i += size) {
    result.push(values.slice(i, i + size));
  }
  return result;
}

async function main() {
  const userFilter = userIdFilter ? `&user_id=eq.${userIdFilter}` : "";

  // `#` e `+` quebram o filtro `or=(...)` sem encode.
  const orFilter = encodeURIComponent(
    `(${WELCOME_SIGNATURES.map((pattern) => `text.ilike.*${pattern}*`).join(",")})`,
  );

  const candidates = await fetchAllPages(
    "notes?select=user_id,date,created_at&text=not.is.null" +
      `&or=${orFilter}${userFilter}&order=date.asc,created_at.asc`,
  );

  // user|date que têm mais de um instante de inserção = suspeita de duplicata.
  const batchesByDay = new Map();
  for (const row of candidates) {
    const key = `${row.user_id}|${row.date}`;
    const set = batchesByDay.get(key) ?? new Set();
    set.add(row.created_at);
    batchesByDay.set(key, set);
  }

  const daysToFix = [...batchesByDay.entries()].filter(
    ([, batches]) => batches.size > 1,
  );

  console.log(`Dias com notas de boas-vindas: ${batchesByDay.size}`);
  console.log(`Dias com mais de um bloco (reinserções): ${daysToFix.length}`);

  const deleteIds = [];

  for (const [key] of daysToFix) {
    const [userId, date] = key.split("|");
    const dayNotes = await fetchAllPages(
      "notes?select=id,text,is_checkbox,routine_id,parent_id,created_at" +
        `&user_id=eq.${userId}&date=eq.${date}&order=created_at.asc`,
    );

    const batches = new Map();
    for (const note of dayNotes) {
      if (!isWelcomeNote(note)) continue;
      batches.set(note.created_at, [
        ...(batches.get(note.created_at) ?? []),
        note,
      ]);
    }
    if (batches.size < 2) continue;

    // Fica o bloco mais completo (empate: o mais antigo).
    const [keepKey, keepNotes] = [...batches.entries()].sort((a, b) => {
      if (a[1].length !== b[1].length) return b[1].length - a[1].length;
      return a[0] < b[0] ? -1 : 1;
    })[0];

    console.log(
      `\n   ${date} (user ${userId.slice(0, 8)}): ${batches.size} blocos — mantém ${keepKey} (${keepNotes.length} notas)`,
    );

    for (const [batchKey, batchNotes] of batches) {
      if (batchKey === keepKey) continue;
      console.log(
        `     apaga ${batchNotes.length} nota(s) de boas-vindas de ${batchKey}`,
      );
      for (const note of batchNotes) deleteIds.push(note.id);

      // Sobras vazias criadas no mesmo instante do bloco descartado.
      for (const note of dayNotes) {
        if (note.created_at !== batchKey) continue;
        if (!isTemplateTail(note)) continue;
        deleteIds.push(note.id);
        console.log(`     apaga sobra vazia ${note.id.slice(0, 8)}`);
      }
    }
  }

  const uniqueDeleteIds = [...new Set(deleteIds)];
  console.log(`\nTotal de notas a apagar: ${uniqueDeleteIds.length}`);

  if (!apply) {
    console.log("\nDry-run: nada foi apagado. Rode com --apply para aplicar.");
    return;
  }

  if (uniqueDeleteIds.length === 0) {
    console.log("Nada a fazer.");
    return;
  }

  let deleted = 0;
  for (const batch of chunk(uniqueDeleteIds, 100)) {
    const removed = await rest(`notes?id=in.(${batch.join(",")})`, {
      method: "DELETE",
      headers: { Prefer: "return=representation" },
    });
    deleted += removed?.length ?? 0;
    process.stdout.write(`\rApagadas: ${deleted}/${uniqueDeleteIds.length}`);
  }
  process.stdout.write("\n");
  console.log("Concluído.");
}

main().catch((error) => {
  console.error("Falha:", error.message);
  process.exit(1);
});
