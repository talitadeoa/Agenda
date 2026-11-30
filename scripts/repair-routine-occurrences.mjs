/**
 * Repara ocorrências de rotina inconsistentes na base:
 *
 * 1. Notas de rotinas que não existem mais (rotina apagada deixou histórico).
 * 2. Notas de rotina com data anterior ao início da rotina (geração
 *    retroativa que inflava as estatísticas).
 * 3. Ocorrências duplicadas da mesma rotina no mesmo dia (pais vazios gerados
 *    em dobro): fica a que tem texto e mais subtarefas, as outras caem.
 * 4. Ocorrências de rotina em dias futuros: a partir de agora a rotina só nasce
 *    no dia corrente, então o futuro pré-gerado é limpo.
 *
 * Por padrão só relata (dry-run). Use --apply para apagar de verdade.
 *
 * Uso:
 *   node scripts/repair-routine-occurrences.mjs [--user <uuid>] [--apply]
 */
import "dotenv/config";

const SUPABASE_URL = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
const SERVICE_KEY =
  process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SERVICE_KEY) {
  console.error("Faltam VITE_SUPABASE_URL/SUPABASE_URL ou SUPABASE_SERVICE_ROLE_KEY.");
  process.exit(1);
}

const args = process.argv.slice(2);
const argValue = (name) => {
  const index = args.indexOf(`--${name}`);
  return index >= 0 ? args[index + 1] : undefined;
};

const userId = argValue("user");
const apply = args.includes("--apply");

const headers = {
  apikey: SERVICE_KEY,
  Authorization: `Bearer ${SERVICE_KEY}`,
  "Content-Type": "application/json",
};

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

/** Data local (America/Sao_Paulo) de um timestamp ISO. */
function localDate(iso) {
  if (!iso) return null;
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
  }).format(new Date(iso));
}

/**
 * Fronteira de existência da rotina: a mais antiga entre `start_date` e o dia
 * local de criação. `start_date` pode ter sido gravado um dia à frente pela
 * conversão para UTC, então o dia de criação manda quando é anterior.
 */
function routineStartBoundary(routine) {
  const created = localDate(routine.created_at);
  if (!routine.start_date) return created;
  if (!created) return routine.start_date;
  return created < routine.start_date ? created : routine.start_date;
}

async function main() {
  const userFilter = userId ? `&user_id=eq.${userId}` : "";
  const routines = await fetchAllPages(
    `routines?select=id,text,start_date,created_at${userFilter}`,
  );
  const routineById = new Map(routines.map((routine) => [routine.id, routine]));

  const routineNotes = await fetchAllPages(
    `notes?routine_id=not.is.null&select=id,user_id,date,routine_id,parent_id,text${userFilter}` +
      "&order=date.asc",
  );

  const orphanIds = [];
  const beforeStartIds = [];
  const beforeStartByRoutine = new Map();

  for (const note of routineNotes) {
    const routine = routineById.get(note.routine_id);
    if (!routine) {
      orphanIds.push(note.id);
      continue;
    }
    const boundary = routineStartBoundary(routine);
    if (boundary && note.date < boundary) {
      beforeStartIds.push(note.id);
      const key = routine.id;
      const entry = beforeStartByRoutine.get(key) ?? {
        text: routine.text,
        boundary,
        notes: 0,
      };
      entry.notes += 1;
      beforeStartByRoutine.set(key, entry);
    }
  }

  console.log(`Rotinas: ${routines.length}`);
  console.log(`Notas de rotina: ${routineNotes.length}`);
  console.log(`\n1) Notas de rotinas apagadas: ${orphanIds.length}`);

  console.log(`\n2) Notas anteriores à criação da rotina: ${beforeStartIds.length}`);
  for (const [, entry] of [...beforeStartByRoutine.entries()].sort(
    (a, b) => a[1].notes - b[1].notes,
  )) {
    console.log(`   - ${entry.text}: ${entry.notes} notas (existe desde ${entry.boundary})`);
  }

  const toDelete = [...new Set([...orphanIds, ...beforeStartIds])];
  console.log(`\nTotal de notas a apagar: ${toDelete.length}`);

  const deletedIds = new Set(toDelete);
  const survivors = routineNotes.filter((note) => !deletedIds.has(note.id));

  const childrenByParent = new Map();
  for (const note of survivors) {
    if (!note.parent_id) continue;
    childrenByParent.set(
      note.parent_id,
      (childrenByParent.get(note.parent_id) ?? 0) + 1,
    );
  }

  const occurrencesByDay = new Map();
  for (const note of survivors) {
    if (note.parent_id) continue;
    const key = `${note.routine_id}|${note.date}`;
    occurrencesByDay.set(key, [...(occurrencesByDay.get(key) ?? []), note]);
  }

  const duplicates = [];
  for (const [key, notes] of occurrencesByDay) {
    if (notes.length < 2) continue;
    const ranked = [...notes].sort((a, b) => {
      const textA = String(a.text ?? "").trim() ? 1 : 0;
      const textB = String(b.text ?? "").trim() ? 1 : 0;
      if (textA !== textB) return textB - textA;
      const childrenA = childrenByParent.get(a.id) ?? 0;
      const childrenB = childrenByParent.get(b.id) ?? 0;
      if (childrenA !== childrenB) return childrenB - childrenA;
      return String(a.id).localeCompare(String(b.id));
    });
    const [winner, ...losers] = ranked;
    duplicates.push({ key, winner, losers });
  }

  console.log(`\n3) Dias com ocorrência duplicada: ${duplicates.length}`);
  const duplicateIds = [];
  for (const { key, winner, losers } of duplicates) {
    const [routineId, date] = key.split("|");
    const label = routineById.get(routineId)?.text ?? routineId;
    console.log(
      `   - ${label} ${date}: mantém ${winner.id.slice(0, 8)} ("${String(winner.text ?? "")}"), apaga ${losers.length}`,
    );
    for (const loser of losers) {
      duplicateIds.push(loser.id);
      // As subtarefas do pai descartado vão junto.
      for (const note of survivors) {
        if (note.parent_id === loser.id) duplicateIds.push(note.id);
      }
    }
  }

  const finalIds = [...new Set([...toDelete, ...duplicateIds])];
  const remaining = survivors.filter((note) => !duplicateIds.includes(note.id));

  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
  }).format(new Date());
  const futureIds = remaining
    .filter((note) => note.date > today)
    .map((note) => note.id);
  const futureDates = new Set(
    remaining.filter((note) => note.date > today).map((note) => note.date),
  );

  console.log(
    `\n4) Ocorrências de rotina em dias futuros (> ${today}): ${futureIds.length} notas em ${futureDates.size} dias`,
  );
  if (futureDates.size > 0) {
    const sorted = [...futureDates].sort();
    console.log(`   de ${sorted[0]} até ${sorted[sorted.length - 1]}`);
  }

  const allIds = [...new Set([...finalIds, ...futureIds])];
  console.log(`\nTotal de notas a apagar: ${allIds.length}`);

  if (!apply) {
    console.log("\nDry-run: nada foi apagado. Rode com --apply para aplicar.");
    return;
  }

  if (allIds.length === 0) {
    console.log("Nada a fazer.");
    return;
  }

  const toDeleteAll = allIds;

  let deleted = 0;
  for (const batch of chunk(toDeleteAll, 100)) {
    const removed = await rest(`notes?id=in.(${batch.join(",")})`, {
      method: "DELETE",
      headers: { Prefer: "return=representation" },
    });
    deleted += removed?.length ?? 0;
    process.stdout.write(`\rApagadas: ${deleted}/${toDeleteAll.length}`);
  }
  process.stdout.write("\n");
  console.log("Concluído.");
}

main().catch((error) => {
  console.error("Falha:", error.message);
  process.exit(1);
});
