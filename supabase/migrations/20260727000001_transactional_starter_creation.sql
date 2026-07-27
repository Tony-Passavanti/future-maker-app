-- Create a starter project's ownership row and first validated document version
-- as one database transaction. Only the server service role may call this RPC;
-- prompt text and other untrusted planning fields never cross this boundary.

create function public.create_starter_project_with_document(
  p_pseudonym_id uuid,
  p_name text,
  p_genre public.project_genre,
  p_template_id text,
  p_schema_version text,
  p_document jsonb
)
returns table (
  project_id uuid,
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
  inserted_project_id uuid;
  inserted_document_id uuid;
  inserted_version_id uuid;
begin
  insert into public.projects (
    pseudonym_id,
    name,
    genre,
    template_id
  )
  values (
    p_pseudonym_id,
    p_name,
    p_genre,
    p_template_id
  )
  returning id into inserted_project_id;

  insert into public.game_documents (
    project_id,
    schema_version
  )
  values (
    inserted_project_id,
    p_schema_version
  )
  returning id into inserted_document_id;

  insert into public.game_document_versions (
    game_document_id,
    version,
    document,
    saved_by_pseudonym_id
  )
  values (
    inserted_document_id,
    1,
    jsonb_set(
      p_document,
      '{metadata,documentVersion}',
      to_jsonb(1),
      true
    ),
    p_pseudonym_id
  )
  returning id into inserted_version_id;

  update public.game_documents
  set current_version_id = inserted_version_id,
      updated_at = now()
  where id = inserted_document_id;

  return query
  select inserted_project_id, inserted_document_id, inserted_version_id, 1;
end;
$$;

revoke execute on function public.create_starter_project_with_document(
  uuid,
  text,
  public.project_genre,
  text,
  text,
  jsonb
) from authenticated, anon, public;

grant execute on function public.create_starter_project_with_document(
  uuid,
  text,
  public.project_genre,
  text,
  text,
  jsonb
) to service_role;
