# Tarefas duplicadas depois de logoff/login

Status: **corrigido** (2026-11-27).

## Sintoma

Depois de fazer logoff e login de novo, tarefas que já existiam apareciam
duplicadas — e, logo após o logoff, as tarefas da conta continuavam visíveis.

## Causa

Duas falhas se somavam:

1. **Estado da conta persistido como dado anônimo.** No commit em que o usuário
   deslogava, os providers ainda renderizavam (por um ciclo) o estado que veio
   do servidor. `useLocalFallbackSync` via `isLoggedIn === false` e gravava as
   tarefas da conta em `Agenda_notes_*` / `Agenda_backlog` / `Agenda_routines` /
   `Agenda_pages` / `Agenda_metas`. No login seguinte, `syncLocalDataToSupabase`
   reenviava tudo.
2. **Rotinas rematerializadas com ids novos.** Os efeitos dos providers filhos
   (`NotesProvider`) rodam *antes* dos efeitos do pai (`RoutinesProvider`), então
   o provider de notas ainda enxergava as rotinas da conta no commit do logoff e
   criava a ocorrência do dia com `generateId()` — ids novos, que o `upsert`
   (idempotente apenas por `id`) inseria como linhas novas.

## Correção

- `app/shared/hooks/useIdentityReset.ts` (novo): reset **durante o render**
  quando `user.id` muda. Aplicado em `RoutinesProvider`, `NotesProvider`,
  `BacklogProvider`, `PagesProvider` e `MetasProvider`, antes de qualquer efeito.
- `app/shared/utils/localFallback.ts` (novo) + `useLocalFallbackSync`: a
  transição logado → anônimo nunca grava no `localStorage`.
- `app/shared/utils/syncNoteDedupe.ts` (novo) + `app/api/sync.ts`: antes do
  upsert das notas locais, busca as linhas da data no servidor e descarta o que
  já existe — mesmo `id`, ocorrência da mesma rotina na data e subtarefas cujo
  pai não vai ser enviado. Chaves locais vazias também são limpas.

## Testes

`tests/logoff-login-sync.test.js` cobre: decisão de persistência do fallback na
transição, dedupe por id, dedupe por rotina+data, subtarefas órfãs e ids
repetidos.
