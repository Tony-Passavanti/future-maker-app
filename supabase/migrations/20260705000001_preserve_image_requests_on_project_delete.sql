-- Preserve image-generation rate-limit and audit rows when a project is
-- deleted from /my-games. Project-owned game data should still be removed, but
-- per-child request counters must continue to enforce the rolling quota.

alter table public.image_generation_requests
  drop constraint if exists image_generation_requests_project_id_fkey;

alter table public.image_generation_requests
  alter column project_id drop not null;

alter table public.image_generation_requests
  add constraint image_generation_requests_project_id_fkey
  foreign key (project_id)
  references public.projects(id)
  on delete set null;
