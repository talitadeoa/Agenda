-- ============================================================================
-- Capa do projeto (link de imagem)
--
-- Aplicar no SQL Editor do Supabase. Idempotente: pode rodar mais de uma vez.
--
-- Guarda o link http(s) da foto exibida no card de Projetos do painel. Vazio
-- mantém a capa gerada pela cor do projeto.
-- ============================================================================

alter table public.projects
  add column if not exists image_url text not null default '';

-- Conferência
select column_name, data_type, column_default, is_nullable
from information_schema.columns
where table_schema = 'public'
  and table_name = 'projects'
  and column_name = 'image_url';
