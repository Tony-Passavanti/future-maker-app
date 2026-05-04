-- Persist Chatty image-generation preview attempts so the app can enforce a
-- per-child rolling rate limit before paying for another image generation.
create table public.image_generation_requests (
  id uuid primary key default gen_random_uuid(),
  pseudonym_id uuid not null references public.user_pseudonyms(pseudonym_id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  requested_at timestamptz not null default now()
);

alter table public.image_generation_requests enable row level security;

create index image_generation_requests_pseudonym_requested_at_idx
  on public.image_generation_requests (pseudonym_id, requested_at desc);

comment on table public.image_generation_requests is
  'Server-side audit counter for Chatty image preview generation rate limiting.';

create or replace function public.reserve_image_generation_request(
  p_pseudonym_id uuid,
  p_project_id uuid,
  p_limit integer default 5,
  p_window interval default interval '15 minutes'
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  recent_count integer;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_pseudonym_id::text, 0));

  select count(*)
    into recent_count
  from public.image_generation_requests
  where pseudonym_id = p_pseudonym_id
    and requested_at >= now() - p_window;

  if recent_count >= p_limit then
    return false;
  end if;

  insert into public.image_generation_requests (
    pseudonym_id,
    project_id
  )
  values (
    p_pseudonym_id,
    p_project_id
  );

  return true;
end;
$$;

revoke all on function public.reserve_image_generation_request(uuid, uuid, integer, interval) from public;
grant execute on function public.reserve_image_generation_request(uuid, uuid, integer, interval) to service_role;
