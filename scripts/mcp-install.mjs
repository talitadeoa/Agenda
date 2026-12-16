#!/usr/bin/env node
/**
 * Gera o `.mcp.json` local (gitignored) com caminho ABSOLUTO do servidor MCP.
 *
 * Por que: o `.mcp.json` e por maquina (contem caminho e, as vezes, user id) e
 * nao e versionado. Um agente que clona o repo nao descobre o servidor sem ler
 * docs/MCP.md. Rodar `npm run mcp:install` resolve em um comando.
 *
 * Uso:
 *   npm run mcp:install          # grava/atualiza .mcp.json (nao sobrescreve outros servidores)
 *   npm run mcp:install -- --force
 */

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const TARGET = path.join(ROOT, ".mcp.json");
const SERVER = path.join(ROOT, "scripts", "agenda-mcp.mjs");
const force = process.argv.includes("--force");

let config = { mcpServers: {} };
if (existsSync(TARGET)) {
  try {
    config = JSON.parse(readFileSync(TARGET, "utf8"));
  } catch {
    console.error(`.mcp.json existente nao e JSON valido; corrija ou use --force.`);
    process.exit(1);
  }
}

config.mcpServers = config.mcpServers ?? {};

if (config.mcpServers.agenda && !force) {
  console.log("agenda: entrada ja existe em .mcp.json (use --force para reescrever).");
} else {
  config.mcpServers.agenda = {
    command: "node",
    args: [SERVER],
    description: "Dados da Agenda pessoal (notes, routines, metas, backlog, pages) via Supabase.",
  };
  writeFileSync(TARGET, `${JSON.stringify(config, null, 2)}\n`, "utf8");
  console.log(`agenda: entrada gravada em .mcp.json`);
}

console.log(`  script: ${SERVER}`);
console.log(`  confira: npm run mcp:check`);
