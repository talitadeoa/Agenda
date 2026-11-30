-- ============================================================================
-- Humor do dia + histórico de humores
--
-- Aplicar no SQL editor do Supabase. Idempotente: pode rodar mais de uma vez.
-- ============================================================================

-- 1. Registro atual do dia (um por user_id + date)
create table if not exists public.day_moods (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references auth.users not null,
  date date not null,
  emoji text not null default '',
  note text not null default '',
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Necessário para o upsert do app (`on conflict (user_id, date)`).
create unique index if not exists day_moods_user_date_key
  on public.day_moods (user_id, date);

alter table public.day_moods enable row level security;

drop policy if exists "Users can CRUD own day moods" on public.day_moods;
create policy "Users can CRUD own day moods" on public.day_moods
  for all using (auth.uid() = user_id);

-- 2. Histórico append-only: uma linha por humor/emoji registrado
create table if not exists public.day_mood_history (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references auth.users not null,
  date date not null,
  emoji text not null,
  note text not null default '',
  selected_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.day_mood_history enable row level security;

drop policy if exists "Users can CRUD own day mood history" on public.day_mood_history;
create policy "Users can CRUD own day mood history" on public.day_mood_history
  for all using (auth.uid() = user_id);

create index if not exists idx_day_mood_history_user_date
  on public.day_mood_history (user_id, date, selected_at desc);

-- 3. Realtime (opcional, mas mantém o app sincronizado entre abas/dispositivos)
do $$
begin
  if exists (
    select 1 from pg_publication where pubname = 'supabase_realtime'
  ) then
    begin
      alter publication supabase_realtime add table public.day_moods;
    exception when duplicate_object then null;
    end;
    begin
      alter publication supabase_realtime add table public.day_mood_history;
    exception when duplicate_object then null;
    end;
  end if;
end $$;

-- 4. Conferência
select table_name, column_name, data_type, column_default
from information_schema.columns
where table_schema = 'public'
  and table_name in ('day_moods', 'day_mood_history')
order by table_name, column_name;
