-- Versioned V1 game document persistence.
--
-- `projects` remains the ownership and listing root. `game_documents` stores
-- one current document root per project, while `game_document_versions` keeps an
-- append-only JSONB history of normalized game documents. Writes are performed
-- server-side through `save_game_document_version`; authenticated clients get
-- read-only RLS scoped through project ownership.

create table public.game_documents (
  id uuid primary key default uuid_generate_v4(),
  project_id uuid not null references public.projects(id) on delete cascade,
  schema_version text not null,
  current_version_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (project_id)
);

create table public.game_document_versions (
  id uuid primary key default uuid_generate_v4(),
  game_document_id uuid not null references public.game_documents(id) on delete cascade,
  version int not null check (version > 0),
  document jsonb not null,
  saved_by_pseudonym_id uuid not null references public.user_pseudonyms(pseudonym_id) on delete restrict,
  created_at timestamptz not null default now(),
  unique (game_document_id, version)
);

alter table public.game_documents
  add constraint game_documents_current_version_id_fkey
  foreign key (current_version_id)
  references public.game_document_versions(id)
  on delete restrict;

create index game_documents_project_idx on public.game_documents(project_id);
create index game_document_versions_document_idx
  on public.game_document_versions(game_document_id, version desc);
create index game_document_versions_saved_by_idx
  on public.game_document_versions(saved_by_pseudonym_id);

alter table public.game_documents enable row level security;
alter table public.game_document_versions enable row level security;

create policy "game_documents_owner_select"
  on public.game_documents for select
  using (
    exists (
      select 1
      from public.projects p
      where p.id = game_documents.project_id
        and p.pseudonym_id = (auth.jwt() ->> 'pseudonym_id')::uuid
    )
  );

create policy "game_document_versions_owner_select"
  on public.game_document_versions for select
  using (
    exists (
      select 1
      from public.game_documents gd
      join public.projects p on p.id = gd.project_id
      where gd.id = game_document_versions.game_document_id
        and p.pseudonym_id = (auth.jwt() ->> 'pseudonym_id')::uuid
    )
  );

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
