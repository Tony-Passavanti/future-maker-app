-- Keep saved V1 game document JSON metadata aligned with DB version rows.
--
-- This is incremental because 20260504000004_game_documents.sql may already
-- exist in local or preview databases. Existing saved JSON gets a
-- `metadata.documentVersion` backfill, and future RPC writes stamp the same
-- value server-side so callers cannot drift from the append-only version.

update public.game_document_versions gdv
set document = jsonb_set(
  jsonb_set(
    gdv.document,
    '{metadata}',
    coalesce(gdv.document -> 'metadata', '{}'::jsonb),
    true
  ),
  '{metadata,documentVersion}',
  to_jsonb(gdv.version),
  true
)
where gdv.document #>> '{metadata,documentVersion}' is distinct from gdv.version::text;

create or replace function public.save_game_document_version(
  p_project_id uuid,
  p_pseudonym_id uuid,
  p_schema_version text,
  p_document jsonb
)
returns table (
  game_document_id uuid,
  version_id uuid,
  version int
)
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  target_document_id uuid;
  inserted_version_id uuid;
  next_version int;
begin
  if not exists (
    select 1
    from public.projects p
    where p.id = p_project_id
      and p.pseudonym_id = p_pseudonym_id
  ) then
    raise exception 'Project not found.' using errcode = 'P0002';
  end if;

  insert into public.game_documents (project_id, schema_version)
  values (p_project_id, p_schema_version)
  on conflict (project_id)
  do update
    set schema_version = excluded.schema_version,
        updated_at = now()
  returning id into target_document_id;

  perform 1
  from public.game_documents gd
  where gd.id = target_document_id
  for update;

  select coalesce(max(gdv.version), 0) + 1
  into next_version
  from public.game_document_versions gdv
  where gdv.game_document_id = target_document_id;

  insert into public.game_document_versions (
    game_document_id,
    version,
    document,
    saved_by_pseudonym_id
  )
  values (
    target_document_id,
    next_version,
    jsonb_set(
      p_document,
      '{metadata,documentVersion}',
      to_jsonb(next_version),
      true
    ),
    p_pseudonym_id
  )
  returning id into inserted_version_id;

  update public.game_documents
  set current_version_id = inserted_version_id,
      schema_version = p_schema_version,
      updated_at = now()
  where id = target_document_id;

  update public.projects
  set last_edited_at = now()
  where id = p_project_id;

  return query
  select target_document_id, inserted_version_id, next_version;
end;
$$;

revoke execute on function public.save_game_document_version(
  uuid,
  uuid,
  text,
  jsonb
) from authenticated, anon, public;

grant execute on function public.save_game_document_version(
  uuid,
  uuid,
  text,
  jsonb
) to service_role;
