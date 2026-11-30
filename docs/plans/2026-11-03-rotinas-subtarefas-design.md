# Rotinas com subtarefas

Data 2026-11-03
Status aprovado (implementando)

## Objetivo
Permitir que uma rotina defina um checklist de subtarefas uma única vez, no
`RoutinesModal`, e que essas subtarefas sejam geradas automaticamente todo dia
em que a rotina cai, aninhadas sob a tarefa da rotina naquele dia.

Hoje uma rotina é só uma regra de recorrência. Não existe template de tarefa. A
cada dia o `getInitialRoutines` cria uma tarefa-pai sintética com `routineId` e
o `NotesProvider` persiste como uma linha em `notes`. Subtarefa também é uma
linha em `notes`, ligada por `parent_id` (1 nível).

## Problema atual
1. O botão de subtarefa aparece na tarefa da rotina (`note.isCheckbox && !note.parentId`),
   mas `addChildNote` cria a filha sem `routineId`. Como `partitionNotesByRoutine`
   separa por `routineId`, a filha vai para a seção de notas normais. Pior, o pai
   dela não está nessa lista, então `groupNotesByParent` trata a filha como raiz.
   Resultado: uma tarefa solta fora de Rotinas, parecendo bug.
2. Não há como guardar subtarefas que se repetem: cada ocorrência nasce limpa.

## Decisões
- Subtarefa é template da rotina, guardada na própria rotina, não copiada entre
  ocorrências.
- Edição do template (texto, adicionar, remover) vale para ocorrências geradas a
  partir da edição. Ocorrências já criadas não são reescritas.
- A tarefa-pai da rotina e as filhas geradas carregam `routineId`. Stats contam
  só as pais (notas com `routineId` e sem `parentId`).
- O botão de subtarefa continua disponível na tarefa da rotina. Filha criada na
  mão herda o `routineId` do pai, então renderiza sob a rotina e nunca como
  tarefa solta. Se o pai já tem filhas (template), o botão só expande.

## Modelo de dados
- `Routine.subtasks?: RoutineSubtask[]`, com `RoutineSubtask = { id: string; text: string }`.
- Coluna `subtasks jsonb default '[]'::jsonb` em `routines`
  (`data/supabase_schema.sql` + `data/routine_subtasks_migration.sql`).
- `sanitizeRoutine` normaliza `subtasks`, remove vazias e descarta ids inválidos.
- `mapDbRoutineRow`, `toDbRoutineRow`, `insertRoutine` e `updateRoutineById`
  carregam `subtasks`.
- `normalizeRoutineForType` preserva `subtasks` (hoje ele reconstrói o objeto e
  perderia o campo).
- O handler de realtime de `routines` também lê `subtasks`.

## Geração do dia
- Novo módulo puro `app/features/notes/domain/routineGeneration.ts`
  - `buildRoutineNotes(routine, makeId)` devolve pai + filhas na ordem
    (filhas com `parentId` do pai e `routineId` da rotina).
  - `selectMissingRoutineNotes(generated, current)` decide o que persistir,
    deduplicando o grupo inteiro pela pai (só gera o grupo quando a pai ainda
    não existe). Evita o problema de o dedup por `routineId` bloquear as filhas.
- `FeatureProviders.getInitialRoutines` passa a usar `buildRoutineNotes`.
- `NotesProvider.getMissingRoutineNotes` passa a usar `selectMissingRoutineNotes`.
- `addChildNote` herda `routineId` do pai.

## Render
- `AgendaNotesContent` agrupa as `routineNotes` com `groupNotesByParent` e
  renderiza as filhas sob a pai (mesmo padrão do `subtask-group`). O
  `hasChildren` do disclosure passa a considerar o mapa de rotinas também.
- Badge de Rotinas conta só as pais.
- `onOutdent` não é oferecido para filha de rotina.

## Stats
- `StatsNote` ganha `parentId` (tipo, select `parent_id`, mapeamento local).
- `computeRoutineStats` separa ocorrências pai de subtarefas (`subtaskCompleted`,
  `subtaskExpected`, `subtaskRate`) e o card de subtarefas mostra as duas coisas.
- `computeRoutineWeekdayByRoutine` devolve `points`/`total` (pai) e
  `subtaskPoints`/`subtaskTotal`; o gráfico "Conclusões por dia da semana"
  alterna entre Rotinas e Subtarefas, igual ao gráfico semanal por rotina.
- `computeRoutineBucketSeries` já separa `parents` de `subtasks` por bucket e o
  `RoutineChart` alterna as duas métricas.

## Propagação
- `updateRoutineLinkedNoteText` atualiza só a pai (notas com `routineId` e sem
  `parentId`), senão renomear a rotina reescreveria as filhas.
- `remoteAdapter.updateTextByRoutineId` e `localAdapter.updateTextByRoutineId`
  idem, filtrando `parent_id is null`.
- `removeRoutineLinkedNotes` e `deleteByRoutineId` continuam removendo pai e
  filhas (apagar a rotina limpa tudo).

## UI
- `RoutinesModal` ganha um editor de subtarefas (input, adicionar com Enter ou
  botão, lista com remover), integrado ao `onAddRoutine`/`onUpdateRoutine`.

## Fora de escopo
- Multinível de subtarefas (permanece 1 nível).
- Reordenar subtarefas do template.
- Reintroduzir no dia uma filha do template já apagada naquele dia.
- Reescrever dados antigos com filhas órfãs geradas pelo bug.

## Testes
- `buildRoutineNotes` gera pai + filhas com os vínculos certos.
- `selectMissingRoutineNotes` inclui o grupo novo e ignora o que já existe.
- `sanitizeRoutine` preserva/dropa subtasks.
- `normalizeRoutineForType` mantém subtasks.
- Mappers `mapDbRoutineRow`/`toDbRoutineRow` com subtasks.
- `computeRoutineStats`/`computeRoutineWeekdayByRoutine` contam subtarefas em
  campos próprios, sem somar nas ocorrências pai.
- `updateRoutineLinkedNoteText` não mexe em filhas.
