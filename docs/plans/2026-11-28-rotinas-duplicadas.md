# Rotinas duplicando tarefas no mesmo dia

<!-- docs-lint: allow-missing-paths: plano historico; cita arquivos de outro estado do repo. -->

Status: **corrigido** (2026-11-28).

## Sintoma

No dia 27 o dia abria com **3 tarefas para cada rotina** — e a duplicação voltava
depois de recarregar a página, logoff/login ou abrir o dia em outro device.

## Causa

A ocorrência da rotina era materializada com `generateId()` a cada carga do dia
(`buildRoutineNotes(routine, generateId)` em `FeatureProviders`). O app chamava
essa geração em mais de um caminho (load do dia, efeito de sincronização quando a
assinatura das rotinas mudava, segunda carga em paralelo) e cada chamada produzia
**ids novos**. Como o `upsert` do Supabase é idempotente apenas por `id`, cada
execução inseria uma linha nova em vez de atualizar a existente.

O `fa27a3d` (logoff/login) tratou o caso do logoff, mas não a causa raiz: gerar a
ocorrência duas vezes com ids diferentes continuava criando duplicatas em
qualquer reentrância (StrictMode, duplo load, realtime + load, outro device).

## Correção

1. **Id determinístico da ocorrência** — `routineOccurrenceNoteId(routineId,
   date)` e `routineSubtaskOccurrenceNoteId(routineId, date, subtaskKey, index)`
   (`app/shared/utils/stableId.ts`). A mesma rotina no mesmo dia reusa a mesma
   linha; gerar de novo nunca duplica. Duplicar deixa de ser possível por
   construção, não por disciplina de quem chama.

2. **Geração única e central** — `buildRoutineTemplatesForDate(routines, date,
   isVisible)` substitui a expansão espalhada. `FeatureProviders` passou a usá-la
   (não exporta mais `getInitialRoutines` com ids aleatórios).

3. **Reconciliação idempotente** — `syncRoutineTemplateNotes` não recebe mais
   `generateId`: subtarefas novas usam o id estável do template, reaproveitando a
   linha do dia quando ela já existe (evita conflito de chave primária).

4. **Colapso de duplicatas legadas** — `collapseRoutineOccurrences`
   (`app/features/notes/domain/routineOccurrenceDedupe.ts`) roda em qualquer dia
   carregado: mantém uma ocorrência por rotina (prefere a que tem texto e mais
   subtarefas), reaproveita subtarefas únicas dos pais descartados e devolve os
   ids que precisam sair da base. Os `deleteOne` acontecem **antes** do upsert.

5. **Banco como última linha de defesa** —
   `data/routine_occurrence_unique_migration.sql` + bloco 6 de
   `docs/MIGRATIONS_SUPABASE.md`: limpeza das duplicatas existentes e índice
   único parcial `(user_id, date, routine_id) where routine_id is not null and
   parent_id is null`. Nem um cliente antigo (aba aberta, app desatualizado, MCP)
   consegue inserir a segunda ocorrência.

## Testes

`tests/routines-dedupe.test.js` cobre: idempotência da geração, ids distintos por
dia/rotina, estabilidade do sync (rodar 2× não muda nada), colapso de 3 pais
legados em 1, herança de subtarefas, `appendMissingRoutineOccurrences` no dia e
preservação de notas que não são rotina.

`tests/routines-subtasks.test.js` (unificado em `tests/routines-domain.test.js`; removido) foi ajustado para a assinatura nova
(`buildRoutineNotes(routine, date)`).

## Ordem de deploy

1. Rodar `data/routine_occurrence_unique_migration.sql` no Supabase (limpa
   duplicatas e cria o índice).
2. Publicar o app.
3. Se sobrar alguma ocorrência estranha em dias antigos, rodar
   `node scripts/repair-routine-occurrences.mjs` (dry-run) e depois `--apply`.
