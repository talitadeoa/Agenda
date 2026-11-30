# CSS + Tailwind Refactor Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** reduzir risco de regressão visual e dívida técnica no CSS, unificando estado mobile, corrigindo escopo de tema/surface e padronizando o uso de tokens Tailwind.

**Architecture:** manter a separação atual por camadas (`themes.css`, `glass.css`, `components.css`, `mobile.css`), mas reforçar contratos explícitos de estado e escopo via testes de contrato + refatorações incrementais. O estado de overlays mobile deve ter uma única fonte de verdade (`data-mobile-surface`) e as regras glass devem ficar estritamente escopadas a `[data-surface="glass"]`.

**Tech Stack:** React 19, React Router 7, Tailwind CSS v4, CSS Layers, stylelint, Node test runner (`tsx --test`).

---

## Mapeamento Atual (baseline)

- CSS carregado por `app/app.css` em 4 camadas: tema, glass, componentes, mobile.
- Tamanho atual: `4970` linhas em `5` arquivos (`npm run css:audit`).
- Qualidade atual: `npm run css:lint` passando.
- Risco principal 1: regras em `app/styles/glass.css` sem escopo completo de surface.
- Risco principal 2: controle de visibilidade mobile duplicado (`data-mobile-surface` e `.open`).
- Risco principal 3: `components.css` concentra alto volume de regras e responsabilidades.

### Arquivos-chave do refactor

- `app/styles/glass.css`
- `app/styles/mobile.css`
- `app/layouts/mobile/MobileShell.tsx`
- `app/layouts/mobile/MobileDrawer.tsx`
- `app/layouts/mobile/CalendarSheet.tsx`
- `app/layouts/mobile/BacklogSheet.tsx`
- `app/layouts/mobile/PagesSheet.tsx`
- `app/layouts/mobile/mobileSurfaceProps.ts`
- `tailwind.config.ts`
- `scripts/css-audit.mjs`

### Testes e checks existentes

- `tests/mobile-surface-props.test.js`
- `tests/feature-stores.test.js` (inclui reducer de interaction/mobile)
- `npm run css:lint`
- `npm run css:audit`

---

### Task 1: Criar testes de contrato CSS/estado mobile (rede de segurança)

**Files:**
- Create: `tests/css-contracts.test.js`
- Test: `tests/mobile-surface-props.test.js`

**Steps (TDD):**
1. Escrever testes falhando para garantir:
   - seletores críticos de `glass.css` estão escopados por `[data-surface="glass"]`;
   - classes `.open` não controlam visibilidade principal de menu/calendar/backlog/pages.
2. Rodar: `npm test -- tests/css-contracts.test.js` e validar RED.
3. Rodar: `npm test -- tests/mobile-surface-props.test.js` para baseline.
4. Ajustar expectativas apenas para contratos necessários (sem acoplar em detalhes frágeis).
5. Confirmar RED confiável e commitar teste.

### Task 2: Unificar estado mobile em `data-mobile-surface`

**Files:**
- Modify: `app/styles/mobile.css`
- Modify: `app/layouts/mobile/MobileDrawer.tsx`
- Modify: `app/layouts/mobile/CalendarSheet.tsx`
- Modify: `app/layouts/mobile/BacklogSheet.tsx`
- Modify: `app/layouts/mobile/PagesSheet.tsx`
- Test: `tests/css-contracts.test.js`

**Steps (TDD):**
1. Com os testes RED, remover dependência de `.open` para visibilidade principal dos overlays/sheets.
2. Manter `.open` apenas em casos de microestado local que não seja superfície global (ex.: chevron/fab).
3. Garantir que os componentes mobile não precisem adicionar `.open` para menu/calendar/backlog/pages.
4. Rodar: `npm test -- tests/css-contracts.test.js` até GREEN.
5. Rodar regressão: `npm test -- tests/mobile-surface-props.test.js`.

### Task 3: Corrigir vazamento de escopo em `glass.css`

**Files:**
- Modify: `app/styles/glass.css`
- Test: `tests/css-contracts.test.js`

**Steps (TDD):**
1. Escrever/ajustar teste para falhar quando regra de tema dark em `glass.css` não estiver sob `[data-surface="glass"]`.
2. Corrigir os seletores de `glass.css` para escopo completo de surface + theme.
3. Rodar: `npm test -- tests/css-contracts.test.js` (GREEN).
4. Rodar: `npm run css:lint`.
5. Rodar: `npm run css:audit` e registrar baseline pós-correção.

### Task 4: Endurecer auditoria CSS para prevenir regressão

**Files:**
- Modify: `scripts/css-audit.mjs`
- Test: `tests/css-contracts.test.js` (ou novo `tests/css-audit-contract.test.js`)

**Steps (TDD):**
1. Escrever teste falhando para nova verificação de “surface scope leak” e uso indevido de `.open` em surface mobile.
2. Implementar checagem no `css-audit` (saída clara com arquivo/linha).
3. Validar RED -> GREEN no teste do auditor.
4. Rodar `npm run css:audit` e confirmar relatório sem novos erros.
5. Documentar no plano/comentário quais contratos agora são obrigatórios.

### Task 5: Padronizar tokens Tailwind para evitar drift

**Files:**
- Modify: `tailwind.config.ts`
- Modify: `app/styles/themes.css` (somente se necessário)
- Test: `tests/css-contracts.test.js` (contrato de token) ou teste dedicado

**Steps (TDD):**
1. Escrever teste falhando para garantir que tokens utilitários usados em componentes mapeiam para CSS vars (`var(--color-theme-*)`).
2. Remover duplicação desnecessária de tokens hardcoded no Tailwind quando não são fonte de verdade.
3. Garantir compatibilidade com classes existentes (`bg-theme-*`, `text-theme-*`, `border-theme-*`).
4. Rodar `npm run build` para validar geração Tailwind.
5. Rodar `npm run css:check` para fechamento de etapa.

---

## Sequência de execução recomendada

1. Task 1 + Task 2 (resolver estado mobile duplicado)
2. Task 3 (escopo glass)
3. Task 4 (auditoria preventiva)
4. Task 5 (padronização Tailwind/tokens)

## Critérios de aceite

- Não existe dependência de `.open` para abrir/fechar surfaces mobile principais.
- Regras dark/glass críticas não vazam para `data-surface="flat"`.
- `npm run css:lint` e `npm run css:audit` passam.
- Testes de contrato adicionados passam (`npm test -- tests/css-contracts.test.js`).
- Build passa (`npm run build`) sem regressão de tokens.

## Verificação final

- `npm test`
- `npm run css:check`
- `npm run build`

