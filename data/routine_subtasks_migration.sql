-- Routine subtasks: a routine may define a template of subtasks that is
-- materialized as child notes (parent_id) each day the routine occurs.
-- Run this migration before deploying the app (writes include subtasks).
alter table routines
  add column if not exists subtasks jsonb default '[]'::jsonb;

-- Each entry has the shape: { "id": uuid, "text": string }
