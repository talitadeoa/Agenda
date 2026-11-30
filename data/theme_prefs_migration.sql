-- Preferências de tema por usuário (claro/escuro escolhidos).
-- Aplicar manualmente no SQL editor do Supabase.

alter table public.profiles
  add column if not exists theme_prefs jsonb;

comment on column public.profiles.theme_prefs is
  'Preferências de tema: {"lightTheme": ThemeName|null, "darkTheme": ThemeName|null, "updatedAt": ISO8601|null}';

-- A política "Users can update own profile" já cobre o upsert feito pelo app.
