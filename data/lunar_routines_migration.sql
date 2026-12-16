-- Migration: Add support for lunar routines
-- Date: 2026-02-26
-- Description: Extends the routines table to support moon phase-based recurrence
-- The frequency_config JSONB column already supports storing moon_phase for lunar routines
--
-- O index.js do Supabase nao roda migracoes: cole este arquivo no SQL Editor.
-- Idempotente: pode rodar de novo sem erro (constraint ja existente e ignorada).

-- Add constraint to validate routine types
do $$
begin
  alter table public.routines
    add constraint valid_routine_type
    check (type in ('daily', 'weekly', 'biweekly', 'monthly', 'lunar'));
exception
  when duplicate_object then null;
end $$;

-- Add index for faster routine queries by user and type
create index if not exists idx_routines_user_type on public.routines(user_id, type);

-- Migration complete: routine type 'lunar' is now supported
-- Expected frequency_config structure for lunar routines:
-- {
--   "moon_phase": "new" | "first-quarter" | "full" | "last-quarter"
-- }
--
-- Example INSERT:
-- INSERT INTO routines (user_id, text, type, frequency_config, start_date)
-- VALUES (
--   'uuid-user-id',
--   'Faxina',
--   'lunar',
--   '{"moon_phase": "full"}',
--   CURRENT_DATE
-- );
