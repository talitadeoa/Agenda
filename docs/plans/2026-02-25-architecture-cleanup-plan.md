# Architecture Cleanup Implementation Plan

<!-- docs-lint: allow-missing-paths: plano historico; cita arquivos de outro estado do repo. -->

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** reduzir acoplamento no app Agenda sem reescrita grande, mantendo comportamento.

**Architecture:** aplicar refatoração incremental em 3 etapas pequenas. Primeiro separar import/export de dados do provider de settings; depois reduzir vazamento de persistência local em hooks de notas; por fim decompor a orquestração da rota Agenda em hook dedicado.

**Tech Stack:** React 19, React Router 7, TypeScript, Supabase, Node test runner (`tsx --test`).

---

### Task 1: Extrair import/export de dados de settings (cohesion fix)

**Files:**
- Create: `app/features/settings/services/databaseTransfer.ts`
- Modify: `app/features/settings/store/context.tsx`
- Test: `tests/settings-database-transfer.test.js` (removido: a transferência CSV saiu do app)

**Steps (TDD):**
1. Escrever testes falhando para serialização/deserialização CSV.
2. Rodar apenas os testes novos e confirmar falha.
3. Implementar serviço com funções puras (`buildDatabaseExportCsv`, `parseDatabaseImportCsv`).
4. Migrar provider para usar o serviço.
5. Rodar testes da suíte e confirmar verde.

### Task 2: Centralizar leitura local de notas (boundary fix)

**Files:**
- Modify: `app/features/notes/hooks/useNoteIndicators.ts`
- Modify: `app/features/notes/hooks/useLunarNotes.ts`
- Modify: `app/api/notes.ts`
- Test: `tests/api-integration.test.js` (novos cenários)

**Steps (TDD):**
1. Criar testes falhando para leitura local via adapter (sem `localStorage` direto nos hooks).
2. Implementar helpers no adapter local de notes.
3. Atualizar hooks para usar adapter.
4. Rodar testes e validar sem regressão.

### Task 3: Decompor orquestração de AgendaContent (orchestration fix)

**Files:**
- Create: `app/routes/agenda/useAgendaController.ts` (ou equivalente)
- Modify: `app/routes/agenda/AgendaContent.tsx`
- Test: `tests/agenda-workspace-props.test.js`, `tests/agenda-view-props.test.js` (ajustes/cobertura adicional)

**Steps (TDD):**
1. Adicionar testes falhando para contratos do controller (props/result shape).
2. Extrair montagem de props e handlers do componente para hook/controller.
3. Manter `AgendaContent` como composição visual.
4. Rodar toda suíte.

### Verification

- `npm test`
- `npm run check:arch`
- (opcional local completo) `npm run validate`
