-- ============================================================================
-- Welcome Onboarding migration
--
-- Tracks first access and welcome-note insertion by device type per user.
-- Safe to run multiple times.
-- ============================================================================

create table if not exists public.welcome_onboarding (
  user_id uuid not null references auth.users (id) on delete cascade,
  device_type text not null check (device_type in ('desktop', 'mobile')),
  first_seen_date date not null,
  first_seen_at timestamp with time zone not null default timezone('utc'::text, now()),
  welcome_inserted_at timestamp with time zone null,
  welcome_version text not null default 'v1',
  created_at timestamp with time zone not null default timezone('utc'::text, now()),
  updated_at timestamp with time zone not null default timezone('utc'::text, now()),
  primary key (user_id, device_type)
);

alter table public.welcome_onboarding enable row level security;

drop policy if exists "Users can CRUD own welcome onboarding state"
  on public.welcome_onboarding;

create policy "Users can CRUD own welcome onboarding state"
  on public.welcome_onboarding
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

