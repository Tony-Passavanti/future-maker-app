-- Require every game-document write to compare against the exact version the
-- caller edited. This keeps the append-only history and current pointer in one
-- atomic transaction while preventing stale editor state from overwriting a
-- newer save.

drop function if exists public.save_game_document_version(
  uuid,
  uuid,
  text,
  jsonb
);

create function public.save_game_document_version(
  p_project_id uuid,
  p_pseudonym_id uuid,
  p_schema_version text,
  p_document jsonb,
  p_expected_version_id uuid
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
  current_version_id uuid;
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

  if p_expected_version_id is null then
    insert into public.game_documents (project_id, schema_version)
    values (p_project_id, p_schema_version)
    on conflict (project_id) do nothing
    returning id into target_document_id;

    if target_document_id is null then
      raise exception 'GAME_DOCUMENT_VERSION_CONFLICT'
        using errcode = 'P0001';
    end if;
  else
    select gd.id, gd.current_version_id
    into target_document_id, current_version_id
    from public.game_documents gd
    where gd.project_id = p_project_id
    for update;

    if target_document_id is null
      or current_version_id is distinct from p_expected_version_id then
      raise exception 'GAME_DOCUMENT_VERSION_CONFLICT'
        using errcode = 'P0001';
    end if;
  end if;

  -- The initial insert owns a brand-new row. Existing rows were locked by the
  -- SELECT FOR UPDATE above, so checking and advancing the head is atomic.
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
  jsonb,
  uuid
) from authenticated, anon, public;

grant execute on function public.save_game_document_version(
  uuid,
  uuid,
  text,
  jsonb,
  uuid
) to service_role;
