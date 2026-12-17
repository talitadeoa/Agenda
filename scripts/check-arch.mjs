#!/usr/bin/env node

/**
 * Architectural Boundary Checker
 *
 * Enforces layer boundaries defined in the project architecture:
 *
 * 1. `shared` CANNOT import from `api`, `core`, `features`, `layouts`
 * 2. `features` CANNOT import from `@api/client` (must use api functions, not raw client)
 * 3. `components` CANNOT import from `@api/client`
 * 4. `routes` CANNOT import from `@api/client`
 * 5. `core` CANNOT import from `@api/client`
 * 6. `layouts/mobile` CANNOT import feature store internals (must use public barrels/hooks)
 * 7. mobile surface state transitions MUST use interaction reducer (`mobileActions.setActiveSheet` is blocked)
 * 8. mobile gesture heuristics for critical surfaces MUST stay in `features/interaction/hooks`
 * 9. top-level route files stay thin (no @api/*, fetch or localStorage)
 * 10. db row mappers live in `app/api` (features cannot define `mapDb*`/`toDb*`; legacy payload/realtime mappers are allowlisted)
 * 11. feature stores keep the standard files (state/actions/reducer/selectors/context/index; exceptions allowlisted)
 *
 * Run: npm run check:arch
 */

import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const APP_DIR = join(process.cwd(), 'app');

// ─── Rule Definitions ───────────────────────────────────────────────

const rules = [
  {
    name: 'shared → api',
    description: '`shared` must not import from `api` layer',
    sourceDir: 'shared',
    // Match @api/*, ~/api/*, or relative paths reaching into ../api/
    pattern: /from\s+['"](@api\/|~\/api\/|\.\.\/.*api\/)/,
  },
  {
    name: 'shared → core',
    description: '`shared` must not import from `core` layer',
    sourceDir: 'shared',
    pattern: /from\s+['"](@core\/|~\/core\/|\.\.\/.*core\/)/,
  },
  {
    name: 'shared → features',
    description: '`shared` must not import from `features` layer',
    sourceDir: 'shared',
    pattern: /from\s+['"](@features\/|~\/features\/|\.\.\/.*features\/)/,
  },
  {
    name: 'shared → layouts',
    description: '`shared` must not import from `layouts` layer',
    sourceDir: 'shared',
    pattern: /from\s+['"](@layouts\/|~\/layouts\/|\.\.\/.*layouts\/)/,
  },
  {
    name: 'features → @api/client',
    description: '`features` must not import `@api/client` directly (use api functions instead)',
    sourceDir: 'features',
    pattern: /from\s+['"]@api\/client['"]/,
  },
  {
    name: 'components → @api/client',
    description: '`components` must not import `@api/client` directly',
    sourceDir: 'components',
    pattern: /from\s+['"]@api\/client['"]/,
  },
  {
    name: 'routes → @api/client',
    description: '`routes` must not import `@api/client` directly',
    sourceDir: 'routes',
    pattern: /from\s+['"]@api\/client['"]/,
  },
  {
    name: 'core → @api/client',
    description: '`core` must not import `@api/client` directly',
    sourceDir: 'core',
    pattern: /from\s+['"]@api\/client['"]/,
  },
  {
    name: 'features/mobile → interaction store internals',
    description:
      '`features/mobile` must use `@features/interaction` public API (no `@features/interaction/store` imports)',
    sourceDir: 'features/mobile',
    pattern: /from\s+['"](@features\/interaction\/store|~\/features\/interaction\/store|\.\.\/.*interaction\/store)/,
  },
  {
    name: 'layouts/mobile → feature store internals',
    description:
      '`layouts/mobile` must not import `features/*/store/*` internals (use public `@features/*` or `@features/*/store` barrels)',
    sourceDir: 'layouts/mobile',
    pattern: /from\s+['"](@features\/[^'"]+\/store\/|~\/features\/[^'"]+\/store\/|\.\.\/.*features\/[^'"]+\/store\/)/,
  },
  {
    name: 'legacy mobile surface dispatch',
    description:
      'Surface transitions must go through `interactionActions`; `mobileActions.setActiveSheet(...)` is forbidden',
    sourceDir: '',
    pattern: /mobileActions\.setActiveSheet\(/,
  },
  {
    name: 'mobile context raw gesture heuristics',
    description:
      '`features/mobile/store/context.tsx` must delegate touch/pointer math to `features/interaction/hooks`',
    sourceDir: '',
    filePattern: /^features\/mobile\/store\/context\.tsx$/,
    pattern:
      /changedTouches|touches\[|setPointerCapture|releasePointerCapture|window\.addEventListener\(["']pointer(?:move|up|cancel)/,
  },
  {
    name: 'mobile shell raw gesture heuristics',
    description:
      '`layouts/mobile/MobileShell.tsx` must consume interaction hooks instead of inline touch delta math',
    sourceDir: '',
    filePattern: /^layouts\/mobile\/MobileShell\.tsx$/,
    pattern: /changedTouches|touches\[|clientX|clientY/,
  },
  {
    name: 'pages sheet raw gesture heuristics',
    description:
      '`layouts/mobile/PagesSheet.tsx` must consume interaction hooks instead of inline touch/pointer math',
    sourceDir: '',
    filePattern: /^layouts\/mobile\/PagesSheet\.tsx$/,
    pattern: /changedTouches|touches\[|clientX|clientY|setPointerCapture|releasePointerCapture/,
  },
  {
    name: 'top-level route stays thin',
    description:
      'top-level route files (`routes/*.tsx`) must not call @api/*, fetch or localStorage — move logic to features/application',
    sourceDir: '',
    filePattern: /^routes\/[^/]+\.tsx$/,
    pattern: /from\s+['"](?:@api\/|~\/api\/|\.\.\/.*api\/)|(?:^|[^.\w])fetch\(|localStorage\./,
  },
  {
    name: 'features → db row mappers',
    description: '`features` must not define `mapDb*`/`toDb*` row mappers (keep them in `app/api`)',
    sourceDir: 'features',
    pattern: /\bfunction\s+(?:mapDb\w+|toDb\w+)\s*\(/,
  },
  {
    name: 'features → legacy row mappers',
    description:
      '`features` must not add payload/realtime row mappers (only the allowlisted legacy exceptions)',
    sourceDir: 'features',
    pattern: /\bfunction\s+(?:map\w+FromPayload|to\w+FromRealtimeRow)\s*\(/,
    ignoreFiles: [
      'features/metas/store/context.tsx',
      'features/routines/store/context.tsx',
      'features/pages/store/pageSyncService.ts',
      'features/projects/store/projectSyncService.ts',
    ],
  },
];

// Standard store files per feature. Features with no `store/` are not checked;
// exceptions document the deliberate variations.
const STORE_REQUIRED_FILES = [
  'state.ts',
  'actions.ts',
  'reducer.ts',
  'selectors.ts',
  'context.tsx',
  'index.ts',
];

const STORE_STRUCTURE_EXCEPTIONS = {
  celebration: ['context.tsx', 'index.ts'],
  interaction: ['state.ts', 'actions.ts', 'reducer.ts', 'selectors.ts', 'index.ts'],
  mobile: ['state.ts', 'actions.ts', 'reducer.ts', 'context.tsx', 'index.ts'],
};

function checkStoreStructure() {
  const featuresDir = join(APP_DIR, 'features');
  const storeViolations = [];

  for (const entry of readdirSync(featuresDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const storeDir = join(featuresDir, entry.name, 'store');
    if (!existsSync(storeDir)) continue;

    const required = STORE_STRUCTURE_EXCEPTIONS[entry.name] ?? STORE_REQUIRED_FILES;
    const missing = required.filter((file) => !existsSync(join(storeDir, file)));
    if (missing.length === 0) continue;

    storeViolations.push({
      rule: 'feature store structure',
      description: `feature store must contain ${required.join(', ')} (or be allowlisted in check-arch.mjs)`,
      file: relative(process.cwd(), storeDir),
      line: 1,
      code: `faltando: ${missing.join(', ')}`,
    });
  }

  return storeViolations;
}

// ─── File Walker ────────────────────────────────────────────────────

function walkDir(dir) {
  const results = [];
  let entries;
  try {
    entries = readdirSync(dir);
  } catch {
    return results;
  }
  for (const entry of entries) {
    const fullPath = join(dir, entry);
    try {
      const stat = statSync(fullPath);
      if (stat.isDirectory()) {
        results.push(...walkDir(fullPath));
      } else if (/\.(ts|tsx|js|jsx)$/.test(entry)) {
        results.push(fullPath);
      }
    } catch {
      // skip unreadable
    }
  }
  return results;
}

function normalizePath(path) {
  return path.replace(/\\/g, '/');
}

// ─── Check Logic ────────────────────────────────────────────────────

const violations = [];

for (const rule of rules) {
  const sourceDir = join(APP_DIR, rule.sourceDir);
  const files = walkDir(sourceDir);

  for (const file of files) {
    const relPathFromApp = normalizePath(relative(APP_DIR, file));
    if (rule.filePattern && !rule.filePattern.test(relPathFromApp)) {
      continue;
    }
    if (rule.ignoreFiles?.includes(relPathFromApp)) {
      continue;
    }

    const content = readFileSync(file, 'utf-8');
    const lines = content.split('\n');

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (rule.pattern.test(line)) {
        const relPath = relative(process.cwd(), file);
        violations.push({
          rule: rule.name,
          description: rule.description,
          file: relPath,
          line: i + 1,
          code: line.trim(),
        });
      }
    }
  }
}

violations.push(...checkStoreStructure());

// ─── Output ─────────────────────────────────────────────────────────

if (violations.length === 0) {
  console.log('✅ Architecture check passed — no boundary violations found.\n');
  console.log('Rules checked:');
  for (const rule of rules) {
    console.log(`  ✓ ${rule.name}: ${rule.description}`);
  }
  console.log('  ✓ feature store structure: standard files per feature store (exceptions allowlisted)');
  process.exit(0);
} else {
  console.error(`❌ Architecture check failed — ${violations.length} violation(s) found:\n`);

  for (const v of violations) {
    console.error(`  ┌ Rule: ${v.rule}`);
    console.error(`  │ ${v.description}`);
    console.error(`  │ File: ${v.file}:${v.line}`);
    console.error(`  │ Code: ${v.code}`);
    console.error(`  └─────────────────────────────`);
    console.error('');
  }

  console.error(`Fix the violations above before proceeding.`);
  console.error(`See docs/ARCHITECTURE.md for layer boundary rules.\n`);
  process.exit(1);
}
