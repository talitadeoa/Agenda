-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- PROFILES (Users)
create table profiles (
  id uuid references auth.users not null primary key,
  username text,
  theme_prefs jsonb, -- { lightTheme, darkTheme, updatedAt } escolhidos pelo usuário
  farol_prefs jsonb, -- { ritmo, amplitude, brilho, motivo, updatedAt } do farol do painel
  updated_at timestamp with time zone,
  
  constraint username_length check (char_length(username) >= 3)
);

alter table profiles enable row level security;

create policy "Users can view own profile" on profiles
  for select using (auth.uid() = id);

create policy "Users can update own profile" on profiles
  for update using (auth.uid() = id);

-- Trigger to create profile on signup
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, username)
  values (new.id, new.raw_user_meta_data->>'username');
  return new;
end;
$$ language plpgsql security definer;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- PAGES
create table pages (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references auth.users not null,
  title text not null,
  content text,
  pinned boolean not null default false,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table pages enable row level security;

create policy "Users can CRUD own pages" on pages
  for all using (auth.uid() = user_id);

-- ROUTINES
create table routines (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references auth.users not null,
  text text not null,
  type text not null, -- 'daily', 'weekly', etc.
  frequency_config jsonb, -- stores 'days' array, 'monthlyDay', etc.
  subtasks jsonb default '[]'::jsonb, -- template of subtasks generated each occurrence
  start_date date,
  "order" integer not null default 0, -- custom display order on the routines screen
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table routines enable row level security;

create policy "Users can CRUD own routines" on routines
  for all using (auth.uid() = user_id);

-- METAS (Goals)
create table metas (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references auth.users not null,
  text text not null,
  period text not null default 'month', -- 'week', 'month', 'year', 'forever', 'custom'
  start_date date,
  end_date date,
  months jsonb, -- month recurrence (1-12); null/empty = all months
  texture text not null default 'aurora',
  active boolean not null default true,
  "order" integer not null default 0,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table metas enable row level security;

create policy "Users can CRUD own metas" on metas
  for all using (auth.uid() = user_id);

-- NOTES (Daily Notes)
create table notes (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references auth.users not null,
  date date not null, -- The date this note block belongs to
  text text,
  is_checkbox boolean default false,
  completed boolean default false,
  completed_at timestamp with time zone, -- When it was marked as done (null if never done)
  routine_id uuid, -- Optional reference to a routine that generated this note
  parent_id uuid references notes(id) on delete cascade, -- Subtarefa/ocorrência aponta para a nota pai
  "order" integer default 0, -- To maintain order
  start_time time, -- Time blocking: bloco começa neste horário
  end_time time, -- Time blocking: bloco termina neste horário
  project_id uuid, -- Projeto dono da nota (opcional)
  source_id uuid, -- Item do backlog que originou a nota (opcional)
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table notes enable row level security;

create policy "Users can CRUD own notes" on notes
  for all using (auth.uid() = user_id);

-- BACKLOG
create table backlog (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references auth.users not null,
  text text not null,
  completed boolean default false,
  completed_at timestamp with time zone, -- When it was marked as done (null if never done)
  subtasks jsonb default '[]'::jsonb, -- Nested subtasks of this pending item
  project_id uuid, -- Projeto dono da tarefa (opcional)
  section text, -- Seção da tarefa dentro do projeto
  "order" integer not null default 0, -- Ordem manual dentro do projeto
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table backlog enable row level security;

create policy "Users can CRUD own backlog" on backlog
  for all using (auth.uid() = user_id);

-- PROJECTS (coleções de tarefas com objetivo; tarefas vivem no backlog)
create table projects (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references auth.users not null,
  name text not null default 'Novo projeto',
  description text not null default '',
  area text not null default '',
  color integer not null default 0,
  image_url text not null default '',
  archived boolean not null default false,
  "order" integer not null default 0,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table projects enable row level security;

create policy "Users can CRUD own projects" on projects
  for all using (auth.uid() = user_id);

create index idx_projects_user_order on projects (user_id, "order");

-- WELCOME ONBOARDING (First access tracking per device)
create table welcome_onboarding (
  user_id uuid references auth.users not null,
  device_type text not null check (device_type in ('desktop', 'mobile')),
  first_seen_date date not null,
  first_seen_at timestamp with time zone default timezone('utc'::text, now()) not null,
  welcome_inserted_at timestamp with time zone,
  welcome_version text default 'v1' not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null,
  primary key (user_id, device_type)
);

alter table welcome_onboarding enable row level security;

create policy "Users can CRUD own welcome onboarding state" on welcome_onboarding
  for all using (auth.uid() = user_id);

-- DAY MOODS (humor do dia: emoji + nota opcional)
create table day_moods (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references auth.users not null,
  date date not null,
  emoji text not null default '',
  note text not null default '',
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null,
  unique (user_id, date)
);

alter table day_moods enable row level security;

create policy "Users can CRUD own day moods" on day_moods
  for all using (auth.uid() = user_id);

-- DAY MOOD HISTORY (append-only: cada humor registrado)
create table day_mood_history (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references auth.users not null,
  date date not null,
  emoji text not null,
  note text not null default '',
  selected_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table day_mood_history enable row level security;

create policy "Users can CRUD own day mood history" on day_mood_history
  for all using (auth.uid() = user_id);

create index idx_day_mood_history_user_date
  on day_mood_history (user_id, date, selected_at);
