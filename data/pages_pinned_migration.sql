-- Fixar páginas no topo da lista (desktop e mobile)
-- Execute no Supabase (SQL Editor) antes de publicar o app.

alter table pages
  add column if not exists pinned boolean not null default false;
