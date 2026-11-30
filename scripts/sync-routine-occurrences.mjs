/**
 * Repara ocorrências de rotina já persistidas para que reflitam o template
 * atual (subtarefas inseridas/removidas). Processa apenas datas >= fromDate.
 *
 * Uso:
 *   node scripts/sync-routine-occurrences.mjs --routine <id> --from 2026-11-21 [--dry-run]
 */
import "dotenv/config";

const SUPABASE_URL = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SERVICE_KEY) {
  console.error("Faltam VITE_SUPABASE_URL/SUPABASE_URL ou SUPABASE_SERVICE_ROLE_KEY.");
  process.exit(1);
}

const args = process.argv.slice(2);
const argValue = (name) => {
  const index = args.indexOf(`--${name}`);
  return index >= 0 ? args[index + 1] : undefined;
};

const routineId = argValue("routine");
const fromDate = argValue("from");
const dryRun = args.includes("--dry-run");

if (!routineId || !fromDate) {
  console.error("Uso: node scripts/sync-routine-occurrences.mjs --routine <id> --from YYYY-MM-DD [--dry-run]");
  process.exit(1);
}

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

const key = (text) => String(text ?? "").trim().toLowerCase();

function syncDate(childRows, templateSubtasks) {
  const available = new Map();
  for (const child of childRows) {
    const bucket = available.get(key(child.text)) ?? [];
    bucket.push(child);
    available.set(key(child.text), bucket);
  }

  const kept = [];
  const usedIds = new Set();
  for (const subtask of templateSubtasks) {
    const match = (available.get(key(subtask.text)) ?? []).find(
      (child) => !usedIds.has(child.id),
    );
    if (match) {
      usedIds.add(match.id);
      kept.push(match);
    } else {
      kept.push({ text: subtask.text, isNew: true });
    }
  }

  const removed = childRows.filter((child) => !usedIds.has(child.id));
  const orderChanged = kept.some(
    (child, index) => child.isNew || child.id !== childRows[index]?.id,
  );

  return { kept, removed, changed: orderChanged || removed.length > 0 };
}

async function main() {
  const [routine] = await rest(
    `routines?id=eq.${routineId}&select=id,text,subtasks`,
  );
  if (!routine) throw new Error(`Rotina ${routineId} não encontrada.`);

  const templateSubtasks = (routine.subtasks ?? []).filter(
    (subtask) => String(subtask.text ?? "").trim().length > 0,
  );

  console.log(`Rotina: ${routine.text}`);
  console.log(`Template (${templateSubtasks.length}): ${templateSubtasks.map((s) => s.text).join(", ")}`);

  const rows = await rest(
    `notes?routine_id=eq.${routineId}&date=gte.${fromDate}` +
      "&select=id,date,text,order,parent_id,completed,user_id&order=date.asc,order.asc",
  );

  const byDate = new Map();
  for (const row of rows) {
    if (!byDate.has(row.date)) byDate.set(row.date, []);
    byDate.get(row.date).push(row);
  }

  const plan = [];
  for (const [date, dayRows] of [...byDate.entries()].sort()) {
    const parent = dayRows.find((row) => !row.parent_id);
    if (!parent) {
      console.log(`- ${date}: sem pai, ignorado`);
      continue;
    }
    const children = dayRows.filter((row) => row.parent_id === parent.id);
    const result = syncDate(children, templateSubtasks);
    if (!result.changed) continue;
    plan.push({ date, parent, ...result });
  }

  if (plan.length === 0) {
    console.log("Nada para sincronizar.");
    return;
  }

  for (const entry of plan) {
    const added = entry.kept.filter((child) => child.isNew).map((child) => child.text);
    console.log(
      `- ${entry.date}: +[${added.join(", ")}] -[${entry.removed.map((c) => c.text).join(", ")}]`,
    );
  }
  console.log(`Dias a atualizar: ${plan.length}${dryRun ? " (dry-run)" : ""}`);
  if (dryRun) return;

  let inserted = 0;
  let deleted = 0;

  for (const entry of plan) {
    if (entry.removed.length > 0) {
      const ids = entry.removed.map((child) => child.id).join(",");
      await rest(`notes?id=in.(${ids})`, { method: "DELETE" });
      deleted += entry.removed.length;
    }

    const inserts = [];
    const reorders = [];
    let order = (entry.parent.order ?? 0) + 1;
    for (const child of entry.kept) {
      if (child.isNew) {
        inserts.push({
          user_id: entry.parent.user_id,
          date: entry.date,
          text: child.text,
          is_checkbox: true,
          completed: false,
          order,
          routine_id: routineId,
          parent_id: entry.parent.id,
        });
      } else if (child.order !== order) {
        reorders.push({ id: child.id, order });
      }
      order += 1;
    }

    if (reorders.length > 0) {
      await Promise.all(
        reorders.map((row) =>
          rest(`notes?id=eq.${row.id}`, {
            method: "PATCH",
            headers: { Prefer: "return=minimal" },
            body: JSON.stringify({ order: row.order }),
          }),
        ),
      );
    }

    if (inserts.length > 0) {
      await rest("notes", {
        method: "POST",
        headers: { Prefer: "return=minimal" },
        body: JSON.stringify(inserts),
      });
      inserted += inserts.length;
    }
  }

  console.log(`Concluído. Inseridas: ${inserted}. Removidas: ${deleted}.`);
}

main().catch((error) => {
  console.error("Falha:", error.message);
  process.exit(1);
});
