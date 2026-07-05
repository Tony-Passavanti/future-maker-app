-- Preserve admin-visible session history when a project is deleted from
-- /my-games. Project-owned game data should still be removed, but sessions and
-- their linked events are research/admin history and must survive.

alter table public.sessions
  drop constraint if exists sessions_project_id_fkey;

alter table public.sessions
  alter column project_id drop not null;

alter table public.sessions
  add constraint sessions_project_id_fkey
  foreign key (project_id)
  references public.projects(id)
  on delete set null;
