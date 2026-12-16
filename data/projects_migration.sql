-- ============================================================================
-- Projetos
--
-- Aplicar no SQL Editor do Supabase. Idempotente: pode rodar mais de uma vez.
--
-- Um projeto é uma coleção de tarefas com um objetivo. As tarefas continuam
-- sendo itens do backlog (`backlog.project_id`), então não existe segunda
-- lista: o projeto organiza, o backlog carrega o estado e o dia recebe a
-- tarefa pelo fluxo já existente de "mover para notas".
-- ============================================================================

-- 1. Projetos
create table if not exists public.projects (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references auth.users not null,
  name text not null default 'Novo projeto',
  description text not null default '',
  area text not null default '',
  color integer not null default 0,
  archived boolean not null default false,
  "order" integer not null default 0,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Lista lateral: projetos ativos na ordem do usuário.
create index if not exists idx_projects_user_order
  on public.projects (user_id, "order");

alter table public.projects enable row level security;

drop policy if exists "Users can CRUD own projects" on public.projects;
create policy "Users can CRUD own projects" on public.projects
  for all using (auth.uid() = user_id);

-- 2. Tarefa -> projeto (nullable: pendência solta continua funcionando)
alter table public.backlog
  add column if not exists project_id uuid;

create index if not exists idx_backlog_project_id
  on public.backlog (project_id);

-- 3. Seção da tarefa dentro do projeto ("Esta semana", "Em breve"...)
alter table public.backlog
  add column if not exists section text;

-- 4. Realtime (opcional, mas mantém abas/dispositivos sincronizados)
do $$
begin
  if exists (
    select 1 from pg_publication where pubname = 'supabase_realtime'
  ) then
    begin
      alter publication supabase_realtime add table public.projects;
    exception when duplicate_object then null;
    end;
  end if;
end $$;

-- 5. Conferência
select table_name, column_name, data_type, column_default
from information_schema.columns
where table_schema = 'public'
  and table_name in ('projects', 'backlog')
order by table_name, column_name;
