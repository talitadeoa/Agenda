#!/usr/bin/env node
/**
 * Gate contra drift de documentacao.
 *
 * Varre README.md, AGENTS.md, CLAUDE.md e docs/ ** / *.md e falha quando:
 *  a) um link relativo para .md ou imagem nao resolve no disco;
 *  b) um caminho de repo entre backticks (app/, docs/, scripts/, data/,
 *     config/, tests/) nao existe — inclusive `arquivo.ts#Simbolo`: o arquivo
 *     precisa existir e o simbolo precisa aparecer no conteudo;
 *  c) docs/adrs/README.md nao lista todos os docs/adrs/ADR-*.md.
 *
 * Excecoes:
 *  - a regra (b) aceita qualquer linha que diga explicitamente que o arquivo foi
 *    removido/deletado/apagado (registro de incidente ou limpeza);
 *  - um documento historico (docs/plans/, docs/adrs/, INCIDENT_RESPONSE.md)
 *    pode declarar `<!-- docs-lint: allow-missing-paths -->` (ou uma variante
 *    com explicacao depois dos dois-pontos) para citar arquivos de outro
 *    estado do repo. Os links continuam sendo checados.
 *
 * Uso: node scripts/docs-lint.mjs (ou pnpm run docs:lint)
 */

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

const REPO_PATH_PREFIXES = ["app/", "docs/", "scripts/", "data/", "config/", "tests/"];
const IMAGE_EXTENSIONS = new Set([".png", ".jpg", ".jpeg", ".gif", ".svg", ".webp", ".avif"]);
const EXTERNAL_PREFIX = /^(?:[a-z][a-z0-9+.-]*:|#|\/\/)/i;
const REMOVED_HINT = /removid[oa]s?|deletad[oa]s?|apagad[oa]s?|removed|deleted/i;

const problems = [];
const historyHits = [];

function repoPath(absolutePath) {
  return relative(ROOT, absolutePath).split(sep).join("/");
}

function addProblem(file, line, message) {
  problems.push({ file: repoPath(file), line, message });
}

function listMarkdownFiles(dir) {
  const files = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === ".git") continue;
    const fullPath = join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...listMarkdownFiles(fullPath));
    } else if (entry.isFile() && entry.name.endsWith(".md")) {
      files.push(fullPath);
    }
  }
  return files;
}

function stripLineLocator(path) {
  // `arquivo.ts:22`, `arquivo.ts:~183`, `arquivo.ts:11-16`, `arquivo.ts:11-16,50-71`
  return path.replace(/:(?:~?\d+(?:[-–]\d+)?)(?:,\d+(?:[-–]\d+)?)*$/, "");
}

function isPlaceholder(path) {
  return (
    path.includes("*") ||
    path.includes("{") ||
    path.includes("<") ||
    path.includes(">") ||
    path.includes("...") ||
    path.includes("…")
  );
}

/**
 * Planos, ADRs e runbooks de incidente descrevem o estado de um momento; se um
 * arquivo citado foi removido depois, o documento continua correto.
 * Docs normativos (README, ARCHITECTURE, DESIGN, ...) nao tem essa licenca.
 */
function isHistoricalDoc(file) {
  const path = repoPath(file);
  return /^docs\/(plans|adrs)\//.test(path) || /INCIDENT_RESPONSE\.md$/.test(path);
}

function hasAllowMissingMarker(file) {
  try {
    return /<!--\s*docs-lint:\s*allow-missing-paths/.test(readFileSync(file, "utf8"));
  } catch {
    return false;
  }
}

function splitSymbolAnchor(token) {
  const hash = token.indexOf("#");
  if (hash === -1) return { path: token, symbol: "" };
  return { path: token.slice(0, hash), symbol: token.slice(hash + 1) };
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function fileDeclaresSymbol(absolutePath, symbol) {
  try {
    if (!statSync(absolutePath).isFile()) return true;
    const content = readFileSync(absolutePath, "utf8");
    return new RegExp(`\\b${escapeRegExp(symbol)}\\b`).test(content);
  } catch {
    return true;
  }
}

function checkRepoPathToken(file, line, rawToken, allowMissingPaths) {
  let token = rawToken.trim();
  if (!token) return;
  token = stripLineLocator(token);
  if (token.endsWith("/")) return; // referencia de diretorio
  if (isPlaceholder(token)) return;
  const { path: tokenPath, symbol } = splitSymbolAnchor(token);
  if (!REPO_PATH_PREFIXES.some((prefix) => tokenPath.startsWith(prefix))) return;

  const absolute = join(ROOT, tokenPath);
  if (!existsSync(absolute)) {
    // Documento historico pode citar arquivo de outro estado do repo.
    if (allowMissingPaths) return;

    // Registro de algo removido: se a propria linha (ou, em plano/ADR/incidente,
    // o contexto proximo) diz que saiu do repo, continua sendo documentacao certa.
    if (isRemovedRegistration(file, line)) {
      historyHits.push(`${repoPath(file)}:${line} — ${tokenPath}`);
      return;
    }

    addProblem(file, line, `caminho citado nao existe: ${tokenPath}`);
    return;
  }

  if (symbol && !fileDeclaresSymbol(absolute, symbol)) {
    addProblem(file, line, `simbolo citado nao existe em ${tokenPath}: ${symbol}`);
  }
}

function hasRemovedHintNearby(file, line) {
  try {
    const lines = readFileSync(file, "utf8").split(/\r?\n/);
    const start = Math.max(0, line - 11);
    return REMOVED_HINT.test(lines.slice(start, line).join("\n"));
  } catch {
    return false;
  }
}

function isRemovedRegistration(file, line) {
  try {
    const lines = readFileSync(file, "utf8").split(/\r?\n/);
    const lineText = lines[line - 1] ?? "";
    if (REMOVED_HINT.test(lineText)) return true;
    // Em documento historico, listas ("arquivos removidos:" / "Achados") podem
    // ter o motivo algumas linhas acima.
    return isHistoricalDoc(file) && hasRemovedHintNearby(file, line);
  } catch {
    return false;
  }
}

function checkLinkTarget(file, line, rawTarget) {
  let target = rawTarget.trim().replace(/^<|>$/g, "");
  if (!target || EXTERNAL_PREFIX.test(target)) return;
  target = target.split("#")[0];
  if (!target) return;

  let decoded = target;
  try {
    decoded = decodeURIComponent(target);
  } catch {
    // mantem o alvo original se a decodificacao falhar
  }

  const isMarkdown = decoded.endsWith(".md");
  const isImage = IMAGE_EXTENSIONS.has(decoded.slice(decoded.lastIndexOf(".")).toLowerCase());
  if (!isMarkdown && !isImage) return;

  const absoluteTarget = resolve(dirname(file), decoded);
  if (!existsSync(absoluteTarget)) {
    addProblem(file, line, `link relativo quebrado: ${target}`);
  }
}

function checkFile(file) {
  const content = readFileSync(file, "utf8");
  // O marcador so vale em documento historico (plano/ADR/incidente) e apenas
  // para a regra de caminhos; links relativos continuam sendo checados.
  const allowMissingPaths = isHistoricalDoc(file) && hasAllowMissingMarker(file);
  const lines = content.split(/\r?\n/);
  let inFence = false;
  let fenceMarker = "";

  lines.forEach((text, index) => {
    const lineNumber = index + 1;
    const fenceMatch = text.match(/^\s*(```+|~~~+)/);
    if (fenceMatch) {
      if (!inFence) {
        inFence = true;
        fenceMarker = fenceMatch[1][0];
      } else if (fenceMatch[1][0] === fenceMarker) {
        inFence = false;
        fenceMarker = "";
      }
      return;
    }
    if (inFence) return;

    for (const match of text.matchAll(/`([^`]+)`/g)) {
      checkRepoPathToken(file, lineNumber, match[1], allowMissingPaths);
    }

    for (const match of text.matchAll(/!?\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)) {
      checkLinkTarget(file, lineNumber, match[1]);
    }

    for (const match of text.matchAll(/<(?:img|a)\b[^>]*?\b(?:src|href)="([^"]+)"/gi)) {
      checkLinkTarget(file, lineNumber, match[1]);
    }
  });
}

function checkAdrIndex() {
  const adrDir = join(ROOT, "docs", "adrs");
  const indexPath = join(adrDir, "README.md");
  if (!existsSync(adrDir) || !existsSync(indexPath)) return;

  const indexContent = readFileSync(indexPath, "utf8");
  const adrFiles = readdirSync(adrDir)
    .filter((name) => /^ADR-.*\.md$/.test(name))
    .sort();

  for (const adrFile of adrFiles) {
    if (!indexContent.includes(adrFile)) {
      addProblem(indexPath, 1, `ADR nao listado no indice: ${adrFile}`);
    }
  }
}

function main() {
  const targets = [
    join(ROOT, "README.md"),
    join(ROOT, "AGENTS.md"),
    join(ROOT, "CLAUDE.md"),
    ...listMarkdownFiles(join(ROOT, "docs")),
  ].filter((file) => existsSync(file) && statSync(file).isFile());

  for (const file of targets) {
    checkFile(file);
  }
  checkAdrIndex();

  if (historyHits.length > 0) {
    console.log(`\ndocs-lint: ${historyHits.length} caminho(s) historico(s) (arquivo removido, citado com o motivo):`);
    historyHits.forEach((hit) => console.log(`  ${hit}`));
  }

  if (problems.length === 0) {
    console.log(`docs-lint: OK — ${targets.length} arquivo(s) verificado(s).`);
    return;
  }

  problems
    .sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line)
    .forEach(({ file, line, message }) => console.log(`${file}:${line} — ${message}`));

  console.log(`\ndocs-lint: ${problems.length} problema(s) em ${new Set(problems.map((p) => p.file)).size} arquivo(s).`);
  process.exitCode = 1;
}

main();
