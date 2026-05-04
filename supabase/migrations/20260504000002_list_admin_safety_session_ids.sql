-- Admin session lists need a row-cap-safe safety marker.
--
-- Returning distinct session IDs inside Postgres avoids fetching raw safety
-- event rows through PostgREST, whose default row cap can truncate high-volume
-- sessions before every matching session_id is represented.

create or replace function public.list_admin_safety_session_ids(
  p_session_ids uuid[]
)
returns table(session_id uuid)
language sql
stable
security definer
set search_path = public
as $$
  select distinct events.session_id
  from public.events
  where events.session_id = any(p_session_ids)
    and events.ref_table = 'safety_events'
    and events.session_id is not null
$$;

revoke execute on function public.list_admin_safety_session_ids(uuid[])
from authenticated, anon, public;

grant execute on function public.list_admin_safety_session_ids(uuid[])
to service_role;
