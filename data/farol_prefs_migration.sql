-- Preferências do farol do painel (ritmo, amplitude, brilho e motivo),
-- ajustadas pela Muse via MCP e lidas pelo app.
-- Aplicar manualmente no SQL editor do Supabase.

alter table public.profiles
  add column if not exists farol_prefs jsonb;

comment on column public.profiles.farol_prefs is
  'Preferências do farol do painel: {"ritmo":"lento|normal|rapido","amplitude":"baixa|media|alta","brilho":"suave|normal|intenso","motivo":"texto curto","updatedAt":"ISO8601"|null}';

-- A política "Users can update own profile" já cobre a escrita feita pelo app/MCP.
