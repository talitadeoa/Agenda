# Redesign da Recorrência das Rotinas — Implementation Plan
<!-- docs-lint: allow-missing-paths: plano historico; cita arquivos de outro estado do repo. -->

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Tornar claro escolher quando uma rotina se repete, adicionando grades de dias para semanal/quinzenal/mensal e um resumo em linguagem natural.

**Architecture:** Extrair a lógica de recorrência para funções puras em `app/features/routines/domain/` (fáceis de testar com TDD), estender o modelo `Routine` com `monthDays`/`lastDayOfMonth`, e redesenhar só a UI do `RoutinesModal`. Persistência continua em `frequency_config` (JSON), retrocompatível.

**Tech Stack:** React 19, React Router 7, TypeScript, Tailwind v4 + CSS (`app/styles`), testes com `node:test` + `tsx`.

Design de referência: `docs/plans/2026-10-12-rotinas-recorrencia-redesign-design.md`.

**Convenções do projeto:**
- Rodar 1 teste: `npx tsx --test tests/<arquivo>.test.js`
- Rodar tudo: `npm test`
- Typecheck: `npm run typecheck` (hoje falha por um bug pré-existente que a Task 1 corrige)
- CSS lint: `npx stylelint --config config/styles/.stylelintrc.cjs "app/styles/<arquivo>.css"`

---

### Task 1: Estender `Routine` e corrigir `sanitizeRoutine`

**Files:**
- Modify: `app/shared/types/index.ts:61-70`
- Modify: `app/shared/utils/validation.ts:147-163`
- Test: `tests/shared-utils.test.js` (adicionar casos) — ou criar `tests/routines-sanitize.test.js`

**Step 1: Write the failing test**

Criar `tests/routines-sanitize.test.js`:

```js
import test from "node:test";
import assert from "node:assert/strict";
import { sanitizeRoutine } from "../app/shared/utils/validation.ts";

test("sanitizeRoutine preserves lunar type and moonPhase", () => {
  const r = sanitizeRoutine({ type: "lunar", text: "Lua", moonPhase: "full" });
  assert.equal(r.type, "lunar");
  assert.equal(r.moonPhase, "full");
});

test("sanitizeRoutine preserves monthDays and lastDayOfMonth", () => {
  const r = sanitizeRoutine({ type: "monthly", text: "x", monthDays: [5, 20, 40], lastDayOfMonth: true });
  assert.deepEqual(r.monthDays, [5, 20]);
  assert.equal(r.lastDayOfMonth, true);
});

test("sanitizeRoutine falls back to daily for unknown type", () => {
  const r = sanitizeRoutine({ type: "nope", text: "x" });
  assert.equal(r.type, "daily");
});
```

**Step 2: Run test to verify it fails**

Run: `npx tsx --test tests/routines-sanitize.test.js`
Expected: FAIL (`r.type` é `"daily"` em vez de `"lunar"`; `monthDays` undefined)

**Step 3: Write minimal implementation**

`app/shared/types/index.ts` — adicionar campos em `Routine`:

```ts
export interface Routine {
  id: string;
  text: string;
  type: "daily" | "weekly" | "biweekly" | "monthly" | "lunar";
  days?: number[];
  weekInterval?: number;
  monthlyDay?: number;
  monthDays?: number[];
  lastDayOfMonth?: boolean;
  moonPhase?: MoonPhase;
  startDate?: string;
}
```

`app/shared/utils/validation.ts` — substituir bloco de `sanitizeRoutine`:

```ts
const ROUTINE_TYPES = new Set<Routine["type"]>([
  "daily",
  "weekly",
  "biweekly",
  "monthly",
  "lunar",
]);

export function sanitizeRoutine(input: Partial<Routine>): Routine {
  const type = ROUTINE_TYPES.has(input.type as Routine["type"])
    ? (input.type as Routine["type"])
    : "daily";

  const monthDays = Array.isArray(input.monthDays)
    ? input.monthDays.filter((d) => Number.isFinite(d) && d >= 1 && d <= 31)
    : undefined;

  return {
    id: isValidUuid(input.id) ? (input.id as string) : generateId(),
    text: typeof input.text === "string" ? stripHtml(input.text) : "",
    type,
    ...(typeof input.startDate === "string" ? { startDate: input.startDate } : {}),
    ...(Array.isArray(input.days) ? { days: input.days.filter((d) => Number.isFinite(d)) } : {}),
    ...(Number.isFinite(input.weekInterval) ? { weekInterval: input.weekInterval } : {}),
    ...(Number.isFinite(input.monthlyDay) ? { monthlyDay: input.monthlyDay } : {}),
    ...(monthDays ? { monthDays } : {}),
    ...(input.lastDayOfMonth ? { lastDayOfMonth: true } : {}),
    ...(typeof input.moonPhase === "string" ? { moonPhase: input.moonPhase } : {}),
  };
}
```

**Step 4: Run test to verify it passes**

Run: `npx tsx --test tests/routines-sanitize.test.js`
Expected: PASS (3/3). Depois: `npm run typecheck` → agora **sem erros** (corrige o bug pré-existente).

**Step 5: Commit**

```bash
git add app/shared/types/index.ts app/shared/utils/validation.ts tests/routines-sanitize.test.js
git commit -m "feat(routines): extend Routine model and fix sanitizeRoutine (lunar, monthDays, lastDay)"
```

---

### Task 2: Função pura de recorrência (dias + intervalos)

**Files:**
- Create: `app/features/routines/domain/routineSchedule.ts`
- Test: `tests/routines-schedule.test.js`

**Step 1: Write the failing test**

```js
import test from "node:test";
import assert from "node:assert/strict";
import { matchesRoutine, isLastDayOfMonth } from "../app/features/routines/domain/routineSchedule.ts";

// helper: data local (evita fuso no toISOString)
const d = (y, m, day) => new Date(y, m - 1, day);

test("daily matches only selected weekdays", () => {
  const r = { id: "1", text: "x", type: "daily", days: [1, 3] };
  assert.equal(matchesRoutine(r, d(2026, 10, 12)), true);  // segunda
  assert.equal(matchesRoutine(r, d(2026, 10, 13)), false); // terça
});

test("weekly matches selected weekdays every 1 week", () => {
  const r = { id: "1", text: "x", type: "weekly", days: [1, 3], weekInterval: 1, startDate: "2026-10-12" };
  assert.equal(matchesRoutine(r, d(2026, 10, 12)), true);  // seg (semana inicial)
  assert.equal(matchesRoutine(r, d(2026, 10, 14)), true);  // qua
  assert.equal(matchesRoutine(r, d(2026, 10, 19)), true);  // seg da semana seguinte
});

test("weekly interval=2 skips the off week", () => {
  const r = { id: "1", text: "x", type: "weekly", days: [1, 3], weekInterval: 2, startDate: "2026-10-12" };
  assert.equal(matchesRoutine(r, d(2026, 10, 12)), true);  // semana 0 (on)
  assert.equal(matchesRoutine(r, d(2026, 10, 14)), true);  // semana 0 (on)
  assert.equal(matchesRoutine(r, d(2026, 10, 19)), false); // semana 1 (off)
  assert.equal(matchesRoutine(r, d(2026, 10, 26)), true);  // semana 2 (on)
});

test("weekly without days falls back to startDate weekday", () => {
  const r = { id: "1", text: "x", type: "weekly", weekInterval: 1, startDate: "2026-10-12" }; // segunda
  assert.equal(matchesRoutine(r, d(2026, 10, 12)), true);
  assert.equal(matchesRoutine(r, d(2026, 10, 13)), false);
});

test("biweekly matches selected weekdays every 2 weeks", () => {
  const r = { id: "1", text: "x", type: "biweekly", days: [1], startDate: "2026-10-12" };
  assert.equal(matchesRoutine(r, d(2026, 10, 12)), true);
  assert.equal(matchesRoutine(r, d(2026, 10, 19)), false);
  assert.equal(matchesRoutine(r, d(2026, 10, 26)), true);
});

test("monthly matches multiple days and last day", () => {
  const multi = { id: "1", text: "x", type: "monthly", monthDays: [5, 20] };
  assert.equal(matchesRoutine(multi, d(2026, 10, 5)), true);
  assert.equal(matchesRoutine(multi, d(2026, 10, 6)), false);

  const last = { id: "2", text: "x", type: "monthly", lastDayOfMonth: true };
  assert.equal(matchesRoutine(last, d(2026, 10, 31)), true); // outubro tem 31
  assert.equal(matchesRoutine(last, d(2026, 11, 30)), true); // novembro tem 30
  assert.equal(matchesRoutine(last, d(2026, 11, 29)), false);
});

test("monthly legacy monthlyDay still works", () => {
  const legacy = { id: "1", text: "x", type: "monthly", monthlyDay: 10 };
  assert.equal(matchesRoutine(legacy, d(2026, 10, 10)), true);
  assert.equal(matchesRoutine(legacy, d(2026, 10, 11)), false);
});

test("isLastDayOfMonth detects month end", () => {
  assert.equal(isLastDayOfMonth(d(2026, 2, 28)), true);  // 2026 não é bissexto
  assert.equal(isLastDayOfMonth(d(2026, 2, 27)), false);
});
```

**Step 2: Run test to verify it fails**

Run: `npx tsx --test tests/routines-schedule.test.js`
Expected: FAIL (módulo não existe)

**Step 3: Write minimal implementation**

`app/features/routines/domain/routineSchedule.ts`:

```ts
import type { Routine } from "@shared/types";

const MS_PER_DAY = 1000 * 60 * 60 * 24;

function startOfRoutine(routine: Routine): Date {
  return routine.startDate
    ? new Date(`${routine.startDate}T12:00:00`)
    : new Date("2026-01-01");
}

export function isLastDayOfMonth(date: Date): boolean {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);
  return next.getDate() === 1;
}

function resolveWeekdays(routine: Routine, start: Date): number[] {
  if (routine.days && routine.days.length > 0) return routine.days;
  return [start.getDay()];
}

/**
 * Avalia rotinas não-lunares. A recorrência lunar depende de dados externos
 * e continua no provider.
 */
export function matchesRoutine(routine: Routine, checkDate: Date): boolean {
  if (routine.type === "daily") {
    return routine.days?.includes(checkDate.getDay()) ?? false;
  }

  const start = startOfRoutine(routine);
  const checkTime = new Date(checkDate.toDateString()).getTime();
  const startTime = new Date(start.toDateString()).getTime();
  if (checkTime < startTime) return false;

  const diffDays = Math.floor((checkTime - startTime) / MS_PER_DAY);
  const weekIndex = Math.floor(diffDays / 7);

  if (routine.type === "weekly") {
    const interval =
      routine.weekInterval && routine.weekInterval > 0 ? routine.weekInterval : 1;
    return (
      weekIndex % interval === 0 &&
      resolveWeekdays(routine, start).includes(checkDate.getDay())
    );
  }

  if (routine.type === "biweekly") {
    return (
      weekIndex % 2 === 0 &&
      resolveWeekdays(routine, start).includes(checkDate.getDay())
    );
  }

  if (routine.type === "monthly") {
    if (routine.lastDayOfMonth && isLastDayOfMonth(checkDate)) return true;
    const monthDays =
      routine.monthDays && routine.monthDays.length > 0
        ? routine.monthDays
        : routine.monthlyDay
          ? [routine.monthlyDay]
          : [];
    return monthDays.includes(checkDate.getDate());
  }

  return false;
}
```

**Step 4: Run test to verify it passes**

Run: `npx tsx --test tests/routines-schedule.test.js`
Expected: PASS (8/8)

**Step 5: Commit**

```bash
git add app/features/routines/domain/routineSchedule.ts tests/routines-schedule.test.js
git commit -m "feat(routines): pure recurrence matcher (weekly days+interval, monthly multi/last day)"
```

---

### Task 3: Provider usa a função pura (mantém lunar)

**Files:**
- Modify: `app/features/routines/store/context.tsx:325-368`
- Test: `tests/routines-schedule.test.js` (lunar não é coberto aqui — ver nota)

**Step 1: Write the failing test**

Este passo é uma integração leve: adicionar em `tests/routines-schedule.test.js` um caso garantindo o *fallback* lunar via helper exportado (extrair `matchesLunarRoutine`).

```js
import { matchesLunarRoutine } from "../app/features/routines/domain/routineSchedule.ts";

test("matchesLunarRoutine compares phase from lunar data", () => {
  const lunarData = { "2026-10-12": { emoji: "🌕" } };
  const r = { id: "1", text: "x", type: "lunar", moonPhase: "full" };
  assert.equal(matchesLunarRoutine(r, d(2026, 10, 12), lunarData), true);
  assert.equal(matchesLunarRoutine(r, d(2026, 10, 13), lunarData), false);
});
```

**Step 2: Run test to verify it fails**

Run: `npx tsx --test tests/routines-schedule.test.js`
Expected: FAIL (`matchesLunarRoutine` não exportado)

**Step 3: Write minimal implementation**

Adicionar em `routineSchedule.ts` (mover o mapa de emoji do provider para cá):

```ts
import type { MoonPhase } from "@shared/types";

const MOON_EMOJI_TO_PHASE: Record<string, MoonPhase> = {
  "🌑": "new", "🌒": "waxing-crescent", "🌓": "first-quarter", "🌔": "waxing-gibbous",
  "🌕": "full", "🌖": "waning-gibbous", "🌗": "last-quarter", "🌘": "waning-crescent",
};

export function matchesLunarRoutine(
  routine: Routine,
  checkDate: Date,
  lunarData: Record<string, { emoji?: string }>,
): boolean {
  const dateStr = checkDate.toISOString().split("T")[0];
  const emoji = lunarData[dateStr]?.emoji;
  if (!emoji) return false;
  return MOON_EMOJI_TO_PHASE[emoji] === routine.moonPhase;
}
```

Em `context.tsx`, trocar o corpo de `shouldShowRoutine` por:

```ts
const shouldShowRoutine = useCallback(
  (routine: Routine, checkDate: Date): boolean => {
    if (routine.type === "lunar") {
      return matchesLunarRoutine(routine, checkDate, lunarData.lunarData);
    }
    return matchesRoutine(routine, checkDate);
  },
  [lunarData.lunarData],
);
```

Remover `getMoonPhaseFromEmoji` local (agora vive no domain). Atualizar imports.

**Step 4: Run test to verify it passes**

Run: `npx tsx --test tests/routines-schedule.test.js` → PASS
Run: `npm test` → mesma contagem de falhas pré-existentes (não introduz novas)

**Step 5: Commit**

```bash
git add app/features/routines/store/context.tsx app/features/routines/domain/routineSchedule.ts tests/routines-schedule.test.js
git commit -m "refactor(routines): shouldShowRoutine delegates to pure matchers"
```

---

### Task 4: Persistência — `frequency_config` + mapeadores

**Files:**
- Modify: `app/api/routines.ts:11-16,50-71`
- Test: `tests/routines-mappers.test.js`

**Step 1: Write the failing test**

```js
import test from "node:test";
import assert from "node:assert/strict";
import { toRoutineFrequencyConfig, mapDbRoutineRow } from "../app/api/routines.ts";

test("weekly serializes days + weekInterval", () => {
  const cfg = toRoutineFrequencyConfig({ id: "1", text: "x", type: "weekly", days: [1, 3], weekInterval: 2 });
  assert.deepEqual(cfg, { days: [1, 3], weekInterval: 2 });
});

test("monthly serializes monthDays + lastDayOfMonth", () => {
  const cfg = toRoutineFrequencyConfig({ id: "1", text: "x", type: "monthly", monthDays: [5, 20], lastDayOfMonth: true });
  assert.deepEqual(cfg, { monthDays: [5, 20], lastDayOfMonth: true });
});

test("monthly maps legacy monthlyDay into monthDays", () => {
  const r = mapDbRoutineRow({ id: "1", text: "x", type: "monthly", frequency_config: { monthlyDay: 10 } });
  assert.deepEqual(r.monthDays, [10]);
});

test("round-trip keeps weekly and monthly shapes", () => {
  const weekly = { id: "1", text: "x", type: "weekly", days: [2], weekInterval: 3 };
  const back = mapDbRoutineRow({ id: "1", text: "x", type: "weekly", frequency_config: toRoutineFrequencyConfig(weekly) });
  assert.deepEqual(back.days, [2]);
  assert.equal(back.weekInterval, 3);
});
```

**Step 2: Run test to verify it fails**

Run: `npx tsx --test tests/routines-mappers.test.js`
Expected: FAIL

**Step 3: Write minimal implementation**

`app/api/routines.ts` — estender o tipo e `toRoutineFrequencyConfig`:

```ts
export type RoutineFrequencyConfig = {
  days?: number[];
  weekInterval?: number;
  monthlyDay?: number;
  monthDays?: number[];
  lastDayOfMonth?: boolean;
  moon_phase?: string;
};
```

```ts
export function toRoutineFrequencyConfig(routine: Routine): Record<string, Json> {
  const safe = sanitizeRoutine(routine);

  if (safe.type === "daily") {
    return { days: safe.days ?? [1, 2, 3, 4, 5] };
  }
  if (safe.type === "weekly") {
    return { days: safe.days ?? [], weekInterval: safe.weekInterval ?? 1 };
  }
  if (safe.type === "biweekly") {
    return { days: safe.days ?? [], weekInterval: 2 };
  }
  if (safe.type === "monthly") {
    const monthDays = safe.monthDays ?? (safe.monthlyDay ? [safe.monthlyDay] : []);
    return { monthDays, lastDayOfMonth: !!safe.lastDayOfMonth };
  }
  if (safe.type === "lunar") {
    return { moon_phase: safe.moonPhase ?? "full" };
  }
  return {};
}
```

`mapDbRoutineRow` já espalha `frequencyConfig`; só garantir que `monthlyDay` legado vire `monthDays` após sanitizar:

```ts
function mapDbRoutineRow(row: Partial<DbRoutineRow>): Routine {
  const frequencyConfig =
    row.frequency_config &&
    typeof row.frequency_config === "object" &&
    !Array.isArray(row.frequency_config)
      ? (row.frequency_config as Partial<Routine>)
      : {};

  const mapped = sanitizeRoutine({
    id: row.id,
    text: row.text,
    type:
      row.type === "daily" || row.type === "weekly" || row.type === "biweekly" ||
      row.type === "monthly" || row.type === "lunar"
        ? row.type
        : "daily",
    startDate: row.start_date ?? undefined,
    ...frequencyConfig,
  });

  if (mapped.type === "monthly" && !mapped.monthDays && mapped.monthlyDay) {
    return { ...mapped, monthDays: [mapped.monthlyDay] };
  }
  return mapped;
}
```

**Step 4: Run test to verify it passes**

Run: `npx tsx --test tests/routines-mappers.test.js` → PASS

**Step 5: Commit**

```bash
git add app/api/routines.ts tests/routines-mappers.test.js
git commit -m "feat(routines): persist monthDays/lastDayOfMonth and weekly days"
```

---

### Task 5: Store — normalização e serialização local

**Files:**
- Modify: `app/features/routines/store/context.tsx:44-103`
- Test: `tests/routines-normalize.test.js`

**Step 1: Write the failing test**

Extrair helpers puros exportados e testar:

```js
import test from "node:test";
import assert from "node:assert/strict";
import { normalizeRoutineForType, buildFrequencyConfig } from "../app/features/routines/store/routineNormalization.ts";

test("weekly keeps days and interval; defaults days to Mon-Fri", () => {
  const r = normalizeRoutineForType({ id: "1", text: "x", type: "weekly" });
  assert.deepEqual(r.days, [1, 2, 3, 4, 5]);
  assert.equal(r.weekInterval, 1);
});

test("monthly keeps monthDays and lastDayOfMonth", () => {
  const r = normalizeRoutineForType({ id: "1", text: "x", type: "monthly", monthDays: [5], lastDayOfMonth: true });
  assert.deepEqual(r.monthDays, [5]);
  assert.equal(r.lastDayOfMonth, true);
});

test("buildFrequencyConfig serializes monthly", () => {
  const cfg = buildFrequencyConfig({ id: "1", text: "x", type: "monthly", monthDays: [5, 20] });
  assert.deepEqual(cfg, { monthDays: [5, 20], lastDayOfMonth: false });
});
```

**Step 2: Run test to verify it fails**

Run: `npx tsx --test tests/routines-normalize.test.js`
Expected: FAIL (módulo não existe)

**Step 3: Write minimal implementation**

Mover `normalizeRoutineForType` e `buildFrequencyConfig` de `context.tsx` para novo `app/features/routines/store/routineNormalization.ts`, ajustando:

```ts
const DEFAULT_DAYS = [1, 2, 3, 4, 5];

export function normalizeRoutineForType(input: Routine): Routine {
  const base = { id: input.id, text: input.text, type: input.type, startDate: input.startDate };

  if (input.type === "daily") {
    const days = input.days?.length ? input.days : DEFAULT_DAYS;
    return sanitizeRoutine({ ...base, days });
  }
  if (input.type === "weekly") {
    const days = input.days?.length ? input.days : DEFAULT_DAYS;
    const weekInterval = Number.isFinite(input.weekInterval) ? input.weekInterval : 1;
    return sanitizeRoutine({ ...base, days, weekInterval });
  }
  if (input.type === "biweekly") {
    const days = input.days?.length ? input.days : DEFAULT_DAYS;
    return sanitizeRoutine({ ...base, days, weekInterval: 2 });
  }
  if (input.type === "monthly") {
    const monthDays = input.monthDays?.length ? input.monthDays : (input.monthlyDay ? [input.monthlyDay] : []);
    return sanitizeRoutine({ ...base, monthDays, lastDayOfMonth: !!input.lastDayOfMonth });
  }
  if (input.type === "lunar") {
    return sanitizeRoutine({ ...base, moonPhase: input.moonPhase || "full" });
  }
  return sanitizeRoutine(base);
}

export function buildFrequencyConfig(routine: Routine): Record<string, unknown> {
  if (routine.type === "daily") return { days: routine.days ?? DEFAULT_DAYS };
  if (routine.type === "weekly") return { days: routine.days ?? [], weekInterval: routine.weekInterval ?? 1 };
  if (routine.type === "biweekly") return { days: routine.days ?? [], weekInterval: 2 };
  if (routine.type === "monthly") {
    return { monthDays: routine.monthDays ?? [], lastDayOfMonth: !!routine.lastDayOfMonth };
  }
  if (routine.type === "lunar") return { moon_phase: routine.moonPhase ?? "full" };
  return {};
}
```

Atualizar `context.tsx` para importar de `./routineNormalization` e remover as cópias locais (+ a const `DEFAULT_DAYS`).

**Step 4: Run test to verify it passes**

Run: `npx tsx --test tests/routines-normalize.test.js` → PASS
Run: `npm test` → sem novas falhas

**Step 5: Commit**

```bash
git add app/features/routines/store/routineNormalization.ts app/features/routines/store/context.tsx tests/routines-normalize.test.js
git commit -m "refactor(routines): extract pure normalization helpers"
```

---

### Task 6: Resumo em linguagem natural (função pura)

**Files:**
- Create: `app/features/routines/domain/routineDescription.ts`
- Test: `tests/routines-description.test.js`

**Step 1: Write the failing test**

```js
import test from "node:test";
import assert from "node:assert/strict";
import { describeRoutine } from "../app/features/routines/domain/routineDescription.ts";

test("daily", () => {
  assert.equal(describeRoutine({ id: "1", text: "x", type: "daily", days: [1, 2, 3, 4, 5] }), "toda semana · seg, ter, qua, qui, sex");
});
test("weekly interval 2", () => {
  assert.equal(describeRoutine({ id: "1", text: "x", type: "weekly", days: [1, 3], weekInterval: 2 }), "a cada 2 semanas · seg, qua");
});
test("monthly multi + last", () => {
  assert.equal(describeRoutine({ id: "1", text: "x", type: "monthly", monthDays: [5], lastDayOfMonth: true }), "todo mês · dia 5 e último dia");
});
test("lunar", () => {
  assert.equal(describeRoutine({ id: "1", text: "x", type: "lunar", moonPhase: "full" }), "a cada lua cheia");
});
```

**Step 2: Run test to verify it fails**

Run: `npx tsx --test tests/routines-description.test.js` → FAIL

**Step 3: Write minimal implementation**

`app/features/routines/domain/routineDescription.ts`:

```ts
import type { Routine, MoonPhase } from "@shared/types";

const WEEKDAYS = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
const MOON: Record<MoonPhase, string> = {
  new: "lua nova", "waxing-crescent": "lua crescente", "first-quarter": "quarto crescente",
  "waxing-gibbous": "gibosa crescente", full: "lua cheia", "waning-gibbous": "gibosa minguante",
  "last-quarter": "quarto minguante", "waning-crescent": "lua minguante",
};

const daysLabel = (days?: number[]) =>
  (days ?? []).map((d) => WEEKDAYS[d]).join(", ");

export function describeRoutine(routine: Routine): string {
  if (routine.type === "daily") return `toda semana · ${daysLabel(routine.days)}`;
  if (routine.type === "weekly") {
    const interval = routine.weekInterval && routine.weekInterval > 1 ? `a cada ${routine.weekInterval} semanas` : "toda semana";
    return `${interval} · ${daysLabel(routine.days)}`;
  }
  if (routine.type === "biweekly") return `a cada 2 semanas · ${daysLabel(routine.days)}`;
  if (routine.type === "monthly") {
    const parts: string[] = [];
    if (routine.monthDays?.length) parts.push(`dia ${routine.monthDays.join(", ")}`);
    if (routine.lastDayOfMonth) parts.push("último dia");
    return `todo mês · ${parts.join(" e ") || "—"}`;
  }
  if (routine.type === "lunar") return `a cada ${MOON[routine.moonPhase ?? "full"]}`;
  return "";
}
```

**Step 4: Run test to verify it passes**

Run: `npx tsx --test tests/routines-description.test.js` → PASS

**Step 5: Commit**

```bash
git add app/features/routines/domain/routineDescription.ts tests/routines-description.test.js
git commit -m "feat(routines): natural-language recurrence summary"
```

---

### Task 7: UI — RoutinesModal (segmentado, grades, resumo)

**Files:**
- Modify: `app/components/RoutinesModal/RoutinesModal.tsx`

> Sem teste unitário (UI). Validar no passo 3 com typecheck + `npm run dev`.

**Step 1: Trocar o tipo por segmented control**
Substituir o `<select>` dos tipos por botões (reusar `.routine-segment*` do CSS da Task 8). Mantém `routineType` no state.

**Step 2: Grades e campos por tipo**
- `weekly` / `biweekly`: reusar a grade `routine-day-btn` (Dom..Sáb) ligada a `selectedDays`; para `weekly`, manter o `UIInput` "a cada N semanas" (`weekInterval`).
- `monthly`: nova grade 1..31 (`.routine-month-grid`, classe `.routine-day-btn`) ligada a `monthDays` (novo state `selectedMonthDays: number[]`), + checkbox "Último dia do mês" (`lastDayOfMonth`).
- Atualizar `buildConfig()`, `startEditing()` e `resetForm()` para os novos campos/estado.

Exemplo de `buildConfig()`:

```ts
if (routineType === "weekly") {
  if (selectedDays.length === 0) return null;
  return { days: selectedDays, weekInterval: Math.max(1, weekInterval) };
}
if (routineType === "biweekly") {
  if (selectedDays.length === 0) return null;
  return { days: selectedDays, weekInterval: 2 };
}
if (routineType === "monthly") {
  if (selectedMonthDays.length === 0 && !lastDayOfMonth) return null;
  return { monthDays: selectedMonthDays, lastDayOfMonth };
}
```

**Step 3: Resumo em linguagem natural**
Importar `describeRoutine` e renderizar abaixo dos controles, usando o rascunho atual (montar um `Routine` parcial com `buildConfig()` e passar pro `describeRoutine`).

**Step 4: Validar**

Run: `npm run typecheck` → sem erros
Run: `npm run dev` → criar rotina semanal (seg+qua) e mensal (dia 5 + último dia) e conferir o resumo

**Step 5: Commit**

```bash
git add app/components/RoutinesModal/RoutinesModal.tsx
git commit -m "feat(routines): redesigned recurrence pickers with day grids and live summary"
```

---

### Task 8: CSS — segmented control e grade mensal

**Files:**
- Modify: `app/styles/components.css`
- Modify: `app/styles/mobile.css` (ajustes de toque, se preciso)

**Step 1: Adicionar estilos**

Adicionar perto de `.routine-day-btn` (~linha 1870):

```css
.routine-segment { @apply flex gap-1 flex-wrap; }
.routine-segment-btn {
  @apply flex-1 min-w-[72px] py-2 px-2 rounded-lg text-xs font-semibold border border-theme-border cursor-pointer transition-all;
  background: var(--color-theme-bg-tertiary);
  color: var(--color-theme-text-secondary);
}
.routine-segment-btn.active {
  background: var(--color-theme-accent-primary);
  color: white;
  border-color: var(--color-theme-accent-primary);
}
.routine-month-grid {
  @apply grid gap-1;
  grid-template-columns: repeat(7, minmax(0, 1fr));
}
.routine-summary {
  @apply text-xs text-theme-text-secondary italic;
  padding: 6px 2px;
}
```

**Step 2: Validar CSS**

Run: `npx stylelint --config config/styles/.stylelintrc.cjs "app/styles/components.css"` → OK
Run: `npx tsx --test tests/css-contracts.test.js` → PASS

**Step 3: Commit**

```bash
git add app/styles/components.css app/styles/mobile.css
git commit -m "style(routines): segmented control and month-day grid"
```

---

### Task 9: Verificação final

**Step 1:** `npm run typecheck` → sem erros (Task 1 corrigiu o bug pré-existente).
**Step 2:** `npm test` → sem novas falhas além das pré-existentes de auth/api/settings.
**Step 3:** `npm run build` → sucesso.
**Step 4:** QA manual (`npm run dev`): diário, semanal (1 e 2 semanas, multi-dia), quinzenal, mensal (multi-dia + último dia, mês curto), lunar; editar e excluir; mobile (testar no celular via Network URL).
**Step 5: Commit** (se houver ajustes finos):

```bash
git add -A && git commit -m "chore(routines): final QA fixes"
```

---

## Notas
- **Retrocompatibilidade:** semanais antigas sem `days` usam o dia do `startDate`; mensais antigas com `monthlyDay` viram `monthDays: [monthlyDay]`.
- **Fuso horário:** sempre instanciar datas locais `new Date(y, m-1, d)` nos testes; usar `T12:00:00` ao parsear `startDate` (evita off-by-one).
- **Ordem de execução:** Tasks 1→6 são independentes de UI e devem ser feitas com TDD. Tasks 7→8 são UI. Task 9 valida tudo.
