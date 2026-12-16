# Agenda Architecture Phased Implementation Plan
<!-- docs-lint: allow-missing-paths: plano historico; cita arquivos de outro estado do repo. -->

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** reduzir acoplamento e aumentar testabilidade da arquitetura da Agenda sem alterar comportamento de UI.

**Architecture:** aplicar refatoração incremental em fases curtas, priorizando separação de responsabilidades (single source of truth, extração de módulos puros e redução de complexidade de orquestração). Cada fase deve preservar contratos públicos e ser validada por testes automatizados.

**Tech Stack:** React 19, React Router 7, TypeScript, Node test runner (`tsx --test`).

---

## Fases

### Fase 1: Mobile surface state como fonte única no interaction (concluída)

**Status:** ✅ concluída

**Files:**
- Modify: `app/features/mobile/store/state.ts`
- Modify: `app/features/mobile/store/actions.ts`
- Modify: `app/features/mobile/store/reducer.ts`
- Modify: `app/features/mobile/store/selectors.ts`
- Modify: `app/features/mobile/store/index.ts`
- Test: `tests/feature-stores.test.js`

**Entregável:** `mobile/store` mantém apenas estado auxiliar; superfície ativa fica centralizada em `features/interaction`.

---

### Fase 2: Extrair cache lunar do Calendar context para módulo dedicado

**Status:** ✅ concluída

**Files:**
- Create: `app/features/calendar/store/lunarCache.ts`
- Modify: `app/features/calendar/store/context.tsx`
- Test: `tests/calendar-lunar-cache.test.js`

**Step 1: Write the failing test**
- Criar testes para contrato do cache lunar:
  - reuso de mês cacheado
  - preload de múltiplas datas sem recomputar meses repetidos
  - fallback para cálculo unitário quando data não está no mês

**Step 2: Run test to verify it fails**
- Run: `NODE_ENV=test npx tsx --test tests/calendar-lunar-cache.test.js`
- Expected: FAIL (módulo/exports ausentes)

**Step 3: Write minimal implementation**
- Implementar `createLunarCache` puro e reutilizável.
- Criar instância default no `context` com dependências reais (`computeLunarMonth`, `computeLunarDay`).
- Expor `getLunarDay` e `getLunarDays` sem quebrar contrato público.

**Step 4: Integrate with existing context**
- Substituir implementação inline de cache no `CalendarProvider` por import do módulo.
- Manter assinatura pública de `DateNavigationValue` e `LunarDataValue`.

**Step 5: Run tests to verify pass**
- Run: `NODE_ENV=test npx tsx --test tests/calendar-lunar-cache.test.js`
- Expected: PASS

**Step 6: Commit**
```bash
git add app/features/calendar/store/lunarCache.ts app/features/calendar/store/context.tsx tests/calendar-lunar-cache.test.js
git commit -m "refactor(calendar): extract lunar cache module"
```

---

### Fase 3: Decompor orquestração do useAgendaController

**Status:** ✅ concluída

**Files:**
- Create: `app/routes/agenda/useAgendaDataSources.ts`
- Create: `app/routes/agenda/agendaDerivedCollections.ts`
- Create: `app/routes/agenda/useAgendaViewAssembly.ts`
- Modify: `app/routes/agenda/useAgendaController.ts`
- Test: `tests/agenda-controller-output.test.js`
- Test: `tests/agenda-workspace-props.test.js`

**Step 1: Write failing tests**
- Cobrir contratos dos novos módulos de montagem sem depender de render de componentes.

**Step 2: Run tests to verify failure**
- Run subset dos testes novos e confirmar falha por módulos ausentes.

**Step 3: Write minimal implementation**
- Extrair apenas montagem de dados/props; manter side effects no controller principal.

**Step 4: Verify**
- Rodar testes da Agenda e ajustar tipos.

**Step 5: Commit**
```bash
git add app/routes/agenda/useAgendaController.ts app/routes/agenda/useAgendaDataSources.ts app/routes/agenda/useAgendaViewAssembly.ts tests/agenda-controller-output.test.js tests/agenda-workspace-props.test.js
git commit -m "refactor(agenda): split controller orchestration"
```

---

### Fase 4: Limpeza de fronteiras dos providers de Pages/Calendar

**Status:** ✅ concluída

**Files:**
- Create: `app/features/pages/store/pageSyncService.ts`
- Create: `app/features/calendar/store/dateNavigationService.ts`
- Modify: `app/features/pages/store/context.tsx`
- Modify: `app/features/calendar/store/context.tsx`
- Test: `tests/pages-sync-service.test.js`
- Test: `tests/calendar-date-navigation-service.test.js`

**Step 1: Write failing tests**
- Cobrir efeitos principais sem dependência direta de detalhes de provider.

**Step 2: Implement minimal extraction**
- Mover transformação/sanitização de payload realtime para serviço dedicado (`pageSyncService`).
- Extrair resolução de data de rota e cálculo de deslocamento para serviço dedicado (`dateNavigationService`).

**Step 3: Verify**
- Rodar suíte dos stores e integração leve.

**Step 4: Commit**
```bash
git add app/features/pages/store/pageSyncService.ts app/features/pages/store/context.tsx app/features/calendar/store/dateNavigationService.ts app/features/calendar/store/context.tsx tests/pages-sync-service.test.js tests/calendar-date-navigation-service.test.js
git commit -m "refactor(stores): isolate provider sync services"
```

---

## Verification Gates (every phase)

- `NODE_ENV=test npx tsx --test <target-tests>`
- `npm test`
- `npm run typecheck`

## Rollout Rule

- Não avançar para a fase seguinte sem evidência verde da fase atual.
