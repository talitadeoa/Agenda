-- Data da tarefa de projeto: define em qual dia ela aparece no painel.
-- Tarefas sem data continuam existindo no projeto, só não entram no painel.
alter table public.backlog
  add column if not exists scheduled_date date;

create index if not exists idx_backlog_user_scheduled_date
  on public.backlog (user_id, scheduled_date);

-- Recarrega o schema cache do PostgREST (Supabase) para a nova coluna aparecer na API.
notify pgrst, 'reload schema';
