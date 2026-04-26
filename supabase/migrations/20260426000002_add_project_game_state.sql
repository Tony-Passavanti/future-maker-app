-- Slice Day 6: store the current editable game config on the project row.
-- project_snapshots remains the append-only history table for later versioning.
alter table public.projects
  add column game_state jsonb not null default '{}'::jsonb;
