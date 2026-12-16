-- ============================================================================
-- Vínculo de nota com projeto e ordem das tarefas do projeto
--
-- Aplicar no SQL Editor do Supabase. Idempotente: pode rodar mais de uma vez.
--
-- `notes.project_id` aponta o projeto dono da nota do dia; `notes.source_id`
-- guarda o id do item do backlog que originou a nota. A ordem manual das
-- tarefas dentro de um projeto fica em `backlog."order"` (0 = primeira).
-- ============================================================================

-- 1. Nota do dia -> projeto dono e item do backlog de origem
alter table public.notes add column if not exists project_id uuid;
alter table public.notes add column if not exists source_id uuid;

create index if not exists idx_notes_project_id on public.notes (project_id);
create index if not exists idx_notes_source_id on public.notes (source_id);

-- 2. Ordem manual das tarefas do projeto (ausente = ordem de chegada)
alter table public.backlog add column if not exists "order" integer not null default 0;

-- 3. Conferência
select table_name, column_name, data_type, column_default
from information_schema.columns
where table_schema = 'public'
  and table_name in ('notes', 'backlog')
  and column_name in ('project_id', 'source_id', 'order')
order by table_name, column_name;
