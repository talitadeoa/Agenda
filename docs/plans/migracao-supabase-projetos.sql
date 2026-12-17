create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id),
  name text not null default 'Novo projeto',
  description text not null default '',
  area text not null default '',
  color integer not null default 0,
  archived boolean not null default false,
  "order" integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.projects enable row level security;

drop policy if exists "Users can CRUD own projects" on public.projects;

create policy "Users can CRUD own projects"
  on public.projects
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create index if not exists idx_projects_user_order
  on public.projects (user_id, "order");

alter table public.backlog add column if not exists project_id uuid;
alter table public.backlog add column if not exists section text;
alter table public.backlog add column if not exists "order" integer not null default 0;

create index if not exists idx_backlog_project_id
  on public.backlog (project_id);

alter table public.notes add column if not exists project_id uuid;
alter table public.notes add column if not exists source_id uuid;

create index if not exists idx_notes_project_id
  on public.notes (project_id);

create index if not exists idx_notes_source_id
  on public.notes (source_id);

do $$
begin
  if exists (
    select 1 from pg_publication
    where pubname = 'supabase_realtime' and puballtables = false
  ) then
    alter publication supabase_realtime add table public.projects;
  end if;
exception when duplicate_object then null;
end $$;
