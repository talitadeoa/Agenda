#!/usr/bin/env node

import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const DEFAULT_FILES = [
  "app/app.css",
  "app/styles/themes.css",
  "app/styles/glass.css",
  "app/styles/components.css",
  "app/styles/time-blocking.css",
  "app/styles/projects.css",
  "app/styles/painel.css",
  "app/styles/painel-v2.css",
  "app/styles/mobile.css",
];

function readText(filePath) {
  try {
    return readFileSync(filePath, "utf8");
  } catch {
    return null;
  }
}

function lineFromIndex(content, index) {
  return content.slice(0, index).split(/\r?\n/).length;
}

function extractClasses(content) {
  const classes = [];
  const regex = /^\s*\.([A-Za-z][A-Za-z0-9_-]*)\b/gm;
  let match;
  while ((match = regex.exec(content)) !== null) {
    classes.push({
      className: match[1],
      line: lineFromIndex(content, match.index),
    });
  }
  return classes;
}

function extractMediaQueries(content) {
  const queries = [];
  const regex = /@media\s*\(([^)]+)\)/g;
  let match;
  while ((match = regex.exec(content)) !== null) {
    queries.push({
      raw: match[0],
      condition: match[1].trim(),
      line: lineFromIndex(content, match.index),
    });
  }
  return queries;
}

function countImportant(content) {
  const matches = content.match(/!important\b/g);
  return matches ? matches.length : 0;
}

function countIsSelectors(content) {
  const matches = content.match(/:is\s*\(/g);
  return matches ? matches.length : 0;
}

function parseWidthCondition(condition) {
  const min = condition.match(/min-width\s*:\s*(\d+)px/i);
  const max = condition.match(/max-width\s*:\s*(\d+)px/i);
  return {
    minWidth: min ? Number(min[1]) : null,
    maxWidth: max ? Number(max[1]) : null,
  };
}

function extractImportsWithMedia(filePath, content) {
  const results = [];
  const regex = /@import\s+["']([^"']+\.css)["']\s+screen\s+and\s+\(([^)]+)\)\s*;/g;
  let match;
  while ((match = regex.exec(content)) !== null) {
    const importedRaw = match[1];
    const importerDir = path.dirname(filePath);
    const importedPath = path.normalize(path.resolve(importerDir, importedRaw));
    results.push({
      importedPath,
      condition: match[2].trim(),
      line: lineFromIndex(content, match.index),
    });
  }
  return results;
}

function formatPath(p) {
  return path.relative(process.cwd(), p).replaceAll("\\", "/");
}

function parseArgs(argv) {
  const args = {
    outputMarkdown: null,
    outputJson: null,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === "--md") {
      args.outputMarkdown = argv[i + 1] ?? null;
      i += 1;
      continue;
    }
    if (token === "--json") {
      args.outputJson = argv[i + 1] ?? null;
      i += 1;
    }
  }

  return args;
}

export function findSurfaceScopeLeaks(content, file) {
  const selectorRegex =
    /:is\(\[data-theme="dark"[\s\S]*?\)\s*:is\(\.calendar-day-cell\.(?:selected:not\(\.today\)|today)[\s\S]*?\)\s*\{/g;
  const leaks = [];
  let match;
  while ((match = selectorRegex.exec(content)) !== null) {
    const prefix = content.slice(Math.max(0, match.index - 80), match.index);
    if (prefix.includes('[data-surface="glass"]')) {
      continue;
    }

    leaks.push({
      file,
      line: lineFromIndex(content, match.index),
      selector: match[0].replace(/\s+/g, " ").trim(),
      reason:
        'Dark calendar-day override should be scoped to [data-surface="glass"].',
    });
  }
  return leaks;
}

export function findDisallowedMobileOpenSelectors(content, file) {
  const checks = [
    {
      selector:
        ":is(.mobile-menu-overlay, .mobile-fab-overlay, .pages-mobile-sheet-overlay).open",
      regex:
        /:is\(\.mobile-menu-overlay,\s*\.mobile-fab-overlay,\s*\.pages-mobile-sheet-overlay\)\.open/g,
    },
    {
      selector: ".mobile-menu-overlay.open",
      regex: /\.mobile-menu-overlay\.open/g,
    },
    {
      selector: ".pages-mobile-sheet-overlay.open",
      regex: /\.pages-mobile-sheet-overlay\.open/g,
    },
    {
      selector: ".mobile-menu-drawer.open",
      regex: /\.mobile-menu-drawer\.open/g,
    },
    {
      selector: ":is(.mobile-calendar-sheet, .pages-mobile-sheet).open",
      regex: /:is\(\.mobile-calendar-sheet,\s*\.pages-mobile-sheet\)\.open/g,
    },
    {
      selector: ".mobile-calendar-sheet.open",
      regex: /\.mobile-calendar-sheet\.open/g,
    },
    {
      selector: ".pages-mobile-sheet.open",
      regex: /\.pages-mobile-sheet\.open/g,
    },
    {
      selector: ".mobile-backlog-sheet.open",
      regex: /\.mobile-backlog-sheet\.open/g,
    },
    {
      selector: ".mobile-week-sheet.open",
      regex: /\.mobile-week-sheet\.open/g,
    },
  ];

  const violations = [];
  for (const check of checks) {
    let match;
    while ((match = check.regex.exec(content)) !== null) {
      violations.push({
        file,
        line: lineFromIndex(content, match.index),
        selector: check.selector,
        reason:
          "Primary mobile surface visibility must be driven by [data-mobile-surface], not .open class.",
      });
    }
  }

  return violations;
}

export function buildReport() {
  const now = new Date().toISOString();
  const fileReports = [];
  const classToFiles = new Map();
  const classOccurrences = [];
  const mediaByFile = new Map();
  const surfaceScopeLeaks = [];
  const mobileOpenSelectorLeaks = [];

  for (const relPath of DEFAULT_FILES) {
    const absPath = path.resolve(process.cwd(), relPath);
    const content = readText(absPath);
    if (content === null) {
      continue;
    }

    const lines = content.split(/\r?\n/).length;
    const classes = extractClasses(content);
    const mediaQueries = extractMediaQueries(content);
    const importantCount = countImportant(content);
    const isSelectorCount = countIsSelectors(content);
    const fileRelPath = formatPath(absPath);

    fileReports.push({
      file: fileRelPath,
      absFile: absPath,
      lines,
      classCount: classes.length,
      mediaCount: mediaQueries.length,
      importantCount,
      isSelectorCount,
    });

    if (fileRelPath === "app/styles/glass.css") {
      surfaceScopeLeaks.push(...findSurfaceScopeLeaks(content, fileRelPath));
    }
    if (fileRelPath === "app/styles/mobile.css") {
      mobileOpenSelectorLeaks.push(
        ...findDisallowedMobileOpenSelectors(content, fileRelPath),
      );
    }

    mediaByFile.set(absPath, mediaQueries);

    for (const item of classes) {
      classOccurrences.push({
        className: item.className,
        file: fileRelPath,
        line: item.line,
      });
      const files = classToFiles.get(item.className) ?? new Set();
      files.add(fileRelPath);
      classToFiles.set(item.className, files);
    }
  }

  const classOverlap = [];
  for (const [className, fileSet] of classToFiles.entries()) {
    if (fileSet.size > 1) {
      classOverlap.push({
        className,
        fileCount: fileSet.size,
        files: [...fileSet].sort(),
      });
    }
  }
  classOverlap.sort((a, b) => b.fileCount - a.fileCount || a.className.localeCompare(b.className));

  const appCssPath = path.resolve(process.cwd(), "app/app.css");
  const appCss = readText(appCssPath);
  const importMedia = appCss ? extractImportsWithMedia(appCssPath, appCss) : [];
  const unreachableMedia = [];

  for (const imported of importMedia) {
    const importedQueries = mediaByFile.get(imported.importedPath);
    if (!importedQueries) continue;

    const importConstraint = parseWidthCondition(imported.condition);
    for (const query of importedQueries) {
      const queryConstraint = parseWidthCondition(query.condition);

      const importHasMax = importConstraint.maxWidth !== null;
      const queryHasMin = queryConstraint.minWidth !== null;
      const importHasMin = importConstraint.minWidth !== null;
      const queryHasMax = queryConstraint.maxWidth !== null;

      const impossibleByMax =
        importHasMax &&
        queryHasMin &&
        Number(queryConstraint.minWidth) > Number(importConstraint.maxWidth);

      const impossibleByMin =
        importHasMin &&
        queryHasMax &&
        Number(queryConstraint.maxWidth) < Number(importConstraint.minWidth);

      if (impossibleByMax || impossibleByMin) {
        unreachableMedia.push({
          file: formatPath(imported.importedPath),
          line: query.line,
          query: query.raw,
          reason: `Import condition "${imported.condition}" in app/app.css:${imported.line} never overlaps this media query.`,
        });
      }
    }
  }

  const totals = {
    filesScanned: fileReports.length,
    totalLines: fileReports.reduce((sum, f) => sum + f.lines, 0),
    totalClassSelectors: classOccurrences.length,
    uniqueClasses: classToFiles.size,
    crossFileClassOverlap: classOverlap.length,
    totalMediaQueries: fileReports.reduce((sum, f) => sum + f.mediaCount, 0),
    totalImportant: fileReports.reduce((sum, f) => sum + f.importantCount, 0),
    totalIsSelectors: fileReports.reduce((sum, f) => sum + f.isSelectorCount, 0),
    totalSurfaceScopeLeaks: surfaceScopeLeaks.length,
    totalMobileOpenSelectorLeaks: mobileOpenSelectorLeaks.length,
  };

  return {
    generatedAt: now,
    totals,
    files: fileReports
      .map((f) => ({
        file: f.file,
        lines: f.lines,
        classCount: f.classCount,
        mediaCount: f.mediaCount,
        importantCount: f.importantCount,
        isSelectorCount: f.isSelectorCount,
      }))
      .sort((a, b) => a.file.localeCompare(b.file)),
    classOverlap,
    unreachableMedia,
    surfaceScopeLeaks,
    mobileOpenSelectorLeaks,
  };
}

export function toMarkdown(report) {
  const lines = [];
  lines.push("# CSS Audit Baseline");
  lines.push("");
  lines.push(`Generated at: ${report.generatedAt}`);
  lines.push("");
  lines.push("## Summary");
  lines.push(`- Files scanned: ${report.totals.filesScanned}`);
  lines.push(`- Total lines: ${report.totals.totalLines}`);
  lines.push(`- Class selectors: ${report.totals.totalClassSelectors}`);
  lines.push(`- Unique classes: ${report.totals.uniqueClasses}`);
  lines.push(`- Cross-file class overlap: ${report.totals.crossFileClassOverlap}`);
  lines.push(`- Media queries: ${report.totals.totalMediaQueries}`);
  lines.push(`- !important: ${report.totals.totalImportant}`);
  lines.push(`- :is() selectors: ${report.totals.totalIsSelectors}`);
  lines.push(
    `- Surface scope leaks: ${report.totals.totalSurfaceScopeLeaks}`,
  );
  lines.push(
    `- Mobile .open selector leaks: ${report.totals.totalMobileOpenSelectorLeaks}`,
  );
  lines.push("");
  lines.push("## Files");
  lines.push("| File | Lines | Class selectors | Media queries | !important | :is() |");
  lines.push("| --- | ---: | ---: | ---: | ---: | ---: |");
  for (const file of report.files) {
    lines.push(`| \`${file.file}\` | ${file.lines} | ${file.classCount} | ${file.mediaCount} | ${file.importantCount} | ${file.isSelectorCount} |`);
  }
  lines.push("");
  lines.push("## Cross-file overlap (top 30)");
  if (report.classOverlap.length === 0) {
    lines.push("- None");
  } else {
    for (const item of report.classOverlap.slice(0, 30)) {
      lines.push(`- \`${item.className}\` in ${item.fileCount} files: ${item.files.map((f) => `\`${f}\``).join(", ")}`);
    }
  }
  lines.push("");
  lines.push("## Surface Scope Leaks");
  if (report.surfaceScopeLeaks.length === 0) {
    lines.push("- None");
  } else {
    for (const item of report.surfaceScopeLeaks) {
      lines.push(`- \`${item.file}:${item.line}\``);
      lines.push(`  Selector: \`${item.selector}\``);
      lines.push(`  Reason: ${item.reason}`);
    }
  }
  lines.push("");
  lines.push("## Mobile .open Selector Leaks");
  if (report.mobileOpenSelectorLeaks.length === 0) {
    lines.push("- None");
  } else {
    for (const item of report.mobileOpenSelectorLeaks) {
      lines.push(`- \`${item.file}:${item.line}\` \`${item.selector}\``);
      lines.push(`  Reason: ${item.reason}`);
    }
  }
  lines.push("");
  lines.push("## Potential unreachable media queries");
  if (report.unreachableMedia.length === 0) {
    lines.push("- None");
  } else {
    for (const item of report.unreachableMedia) {
      lines.push(`- \`${item.file}:${item.line}\` \`${item.query}\``);
      lines.push(`  Reason: ${item.reason}`);
    }
  }
  lines.push("");
  lines.push("## Next action");
  lines.push("- Use this file as Phase 0 baseline before any CSS cleanup.");
  lines.push("");
  return lines.join("\n");
}

function printCliSummary(report) {
  const summary = [
    "CSS audit",
    `- Files scanned: ${report.totals.filesScanned}`,
    `- Total lines: ${report.totals.totalLines}`,
    `- Class selectors: ${report.totals.totalClassSelectors} (${report.totals.uniqueClasses} unique)`,
    `- Cross-file overlap: ${report.totals.crossFileClassOverlap}`,
    `- Media queries: ${report.totals.totalMediaQueries}`,
    `- !important: ${report.totals.totalImportant}`,
    `- :is() selectors: ${report.totals.totalIsSelectors}`,
    `- Surface scope leaks: ${report.totals.totalSurfaceScopeLeaks}`,
    `- Mobile .open selector leaks: ${report.totals.totalMobileOpenSelectorLeaks}`,
  ];
  if (report.unreachableMedia.length > 0) {
    summary.push(`- Potential unreachable media queries: ${report.unreachableMedia.length}`);
  }
  console.log(summary.join("\n"));
}

export function main() {
  const args = parseArgs(process.argv.slice(2));
  const report = buildReport();
  printCliSummary(report);

  if (args.outputJson) {
    writeFileSync(args.outputJson, `${JSON.stringify(report, null, 2)}\n`, "utf8");
    console.log(`JSON report written to ${args.outputJson}`);
  }

  if (args.outputMarkdown) {
    writeFileSync(args.outputMarkdown, toMarkdown(report), "utf8");
    console.log(`Markdown report written to ${args.outputMarkdown}`);
  }
}

if (process.argv[1]) {
  const executedPath = pathToFileURL(path.resolve(process.argv[1])).href;
  if (import.meta.url === executedPath) {
    main();
  }
}
