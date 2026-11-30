-- Routine order: lets the routines screen persist a custom drag order, mirroring
-- the notes "order" column.
-- Run this migration before deploying the app (the reorder write path needs it).
alter table routines
  add column if not exists "order" integer not null default 0;

-- Backfill: existing routines keep their current (created_at) sequence.
with ranked as (
  select id,
         row_number() over (partition by user_id order by created_at) - 1 as rn
  from routines
)
update routines r
set "order" = ranked.rn
from ranked
where ranked.id = r.id;
