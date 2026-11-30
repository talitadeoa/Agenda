-- METAS (Goals)
create table if not exists metas (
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

alter table metas add column if not exists months jsonb;

alter table metas enable row level security;

drop policy if exists "Users can CRUD own metas" on metas;
create policy "Users can CRUD own metas" on metas
  for all using (auth.uid() = user_id);

create index if not exists idx_metas_user on metas(user_id);
