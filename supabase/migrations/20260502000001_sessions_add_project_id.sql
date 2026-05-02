-- Day 9 / G3: tie a session to the specific game it covers.
--
-- Sessions were introduced in 20260418000002 keyed by pseudonym_id only,
-- meaning one row described "the child had a sitting" without saying
-- which project. Day 9 introduces an editor-level session lifecycle so
-- chatty edits, image gens, saves, and play bursts can all be grouped
-- per game-sitting in the admin view. Adding project_id makes that
-- query trivial and matches the editor's open-on-mount / close-on-leave
-- behavior. Safe to require not null because no caller has written to
-- public.sessions yet (verified via git history through 2026-05-02).

alter table public.sessions
  add column project_id uuid not null
  references public.projects(id) on delete cascade;

create index sessions_project_started_idx
  on public.sessions(project_id, started_at desc);
