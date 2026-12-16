/**
 * Backup completo das tabelas da Agenda em JSON (um arquivo por tabela) e um
 * resumo em texto. Grava em ./backups/<timestamp>/ — diretório gitignored.
 *
 * Uso:
 *   node scripts/backup-agenda-data.mjs [--user <uuid>]
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import "dotenv/config";

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const SERVICE_KEY =
  process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SERVICE_KEY) {
  console.error("Faltam SUPABASE_URL ou SUPABASE_SERVICE_ROLE_KEY.");
  process.exit(1);
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, "..");

const args = process.argv.slice(2);
const argValue = (name) => {
  const index = args.indexOf(`--${name}`);
  return index >= 0 ? args[index + 1] : undefined;
};
const userId = argValue("user");

const headers = {
  apikey: SERVICE_KEY,
  Authorization: `Bearer ${SERVICE_KEY}`,
};

async function rest(path) {
  const response = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, { headers });
  if (!response.ok) {
    throw new Error(`${response.status} ${await response.text()}`);
  }
  const text = await response.text();
  return text ? JSON.parse(text) : [];
}

async function fetchAll(table, pageSize = 1000, order = "created_at.asc") {
  const rows = [];
  for (let offset = 0; ; offset += pageSize) {
    const page = await rest(
      `${table}?select=*&order=${order}&limit=${pageSize}&offset=${offset}`,
    );
    rows.push(...page);
    if (page.length < pageSize) break;
  }
  return rows;
}

const TABLES = [
  { name: "projects", order: "order.asc" },
  { name: "notes", order: "date.asc" },
  { name: "routines", order: "created_at.asc" },
  { name: "metas", order: "created_at.asc" },
  { name: "backlog", order: "created_at.asc" },
  { name: "pages", order: "created_at.asc" },
];

async function main() {
  const stamp = new Date()
    .toISOString()
    .replace(/[:.]/g, "-")
    .replace("T", "_")
    .slice(0, 19);
  const dir = path.join(PROJECT_ROOT, "backups", stamp);
  fs.mkdirSync(dir, { recursive: true });

  const summary = [];

  for (const table of TABLES) {
    const rows = await fetchAll(table.name, 1000, table.order);
    const scoped = userId
      ? rows.filter((row) => row.user_id === userId)
      : rows;
    fs.writeFileSync(
      path.join(dir, `${table.name}.json`),
      JSON.stringify(scoped, null, 2),
    );
    summary.push(`${table.name}: ${scoped.length}`);
    console.log(`${table.name}: ${scoped.length}`);
  }

  const routineNotes = fs.existsSync(path.join(dir, "notes.json"))
    ? JSON.parse(fs.readFileSync(path.join(dir, "notes.json"), "utf8")).filter(
        (note) => note.routine_id,
      ).length
    : 0;
  summary.push(`notes com routine_id: ${routineNotes}`);

  fs.writeFileSync(
    path.join(dir, "README.txt"),
    [
      `Backup da Agenda — ${new Date().toISOString()}`,
      userId ? `user_id: ${userId}` : "todos os usuários",
      "",
      ...summary,
      "",
      "Restauração: use scripts/repair-routine-occurrences.mjs para reparos",
      "específicos ou importe os JSON manualmente via Supabase.",
    ].join("\n"),
  );

  console.log(`\nBackup em: ${dir}`);
}

main().catch((error) => {
  console.error("Falha:", error.message);
  process.exit(1);
});
