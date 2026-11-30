-- Conclusão com data/hora: guarda quando cada tarefa foi marcada como feita.
-- Vale para notas do dia (notes) e para as pendências (backlog).
-- Run this migration before deploying the app (writes include completed_at).
alter table notes
  add column if not exists completed_at timestamp with time zone;

alter table backlog
  add column if not exists completed_at timestamp with time zone;

-- Notas já concluídas antes desta migração ficam sem data (null).
