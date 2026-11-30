-- ============================================================================
-- Time Blocking migration
--
-- Adds the schedule of a task block (start/end time) to notes.
-- Safe to run multiple times.
-- ============================================================================

alter table public.notes
  add column if not exists start_time time;

alter table public.notes
  add column if not exists end_time time;

-- A agenda semanal lê um intervalo de datas por usuário.
create index if not exists idx_notes_user_date_start_time
  on public.notes (user_id, date, start_time);
