#!/usr/bin/env node
/**
 * Empacota o servidor MCP remoto como função da Vercel (Build Output API).
 *
 * O preset React Router da Vercel gera `.vercel/output` e ignora a pasta `api/`
 * da raiz, então `functions` em `vercel.json` não enxerga `api/mcp.js`. Este
 * script roda depois de `npm run build` e escreve a função diretamente em
 * `.vercel/output/functions/api/mcp.func`, com os docs usados pelos resources
 * MCP copiados para dentro do pacote.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { build } from "esbuild";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const FUNCTION_DIR = path.join(
  ROOT,
  ".vercel/output/functions/api/mcp.func",
);

fs.rmSync(FUNCTION_DIR, { recursive: true, force: true });
fs.mkdirSync(FUNCTION_DIR, { recursive: true });

await build({
  entryPoints: [path.join(ROOT, "api/mcp.js")],
  outfile: path.join(FUNCTION_DIR, "index.mjs"),
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node22",
  legalComments: "none",
  // Dependências CommonJS empacotadas em ESM precisam de `require` real.
  banner: {
    js: 'import { createRequire as __createRequire } from "node:module"; const require = __createRequire(import.meta.url);',
  },
});

const DOCS_DIR = path.join(ROOT, "docs");
const docFiles = [
  "AGENTS.md",
  ...fs
    .readdirSync(DOCS_DIR)
    .filter((name) => name.endsWith(".md"))
    .map((name) => path.join("docs", name)),
];

for (const relative of docFiles) {
  const source = path.join(ROOT, relative);
  if (!fs.existsSync(source)) continue;
  const destination = path.join(FUNCTION_DIR, relative);
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.copyFileSync(source, destination);
}

fs.writeFileSync(
  path.join(FUNCTION_DIR, ".vc-config.json"),
  `${JSON.stringify(
    {
      runtime: "nodejs22.x",
      handler: "index.mjs",
      launcherType: "Nodejs",
      shouldAddHelpers: false,
    },
    null,
    2,
  )}\n`,
);

console.log(
  `[vercel-mcp] função empacotada em ${path.relative(ROOT, FUNCTION_DIR)}`,
);
