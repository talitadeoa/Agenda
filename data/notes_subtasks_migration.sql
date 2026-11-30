-- Subtasks: a note may point to another note of the same day as its parent.
-- Run this migration before deploying the app (writes include parent_id).
alter table notes
  add column if not exists parent_id uuid references notes(id) on delete cascade;

create index if not exists idx_notes_parent_id on notes(parent_id);
