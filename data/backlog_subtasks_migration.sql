-- Subtarefas das pendências: guardadas junto do item (jsonb), mantendo a ordem.
-- Run this migration before deploying the app (writes include subtasks).
alter table backlog
  add column if not exists subtasks jsonb default '[]'::jsonb;

-- Itens antigos ficam com lista vazia.
update backlog set subtasks = '[]'::jsonb where subtasks is null;
