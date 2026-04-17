-- Creative output (Domain 4) and engagement (Domain 5) operational entities.

create type public.project_status as enum ('draft', 'active', 'archived');
create type public.completion_status as enum ('in_progress', 'completed', 'published', 'abandoned');
create type public.project_genre as enum ('platformer', 'top_down', 'puzzle', 'story', 'freeform', 'other');
create type public.ai_attribution as enum ('manual', 'ai', 'hybrid');

create table public.projects (
  id uuid primary key default uuid_generate_v4(),
  pseudonym_id uuid not null references public.user_pseudonyms(pseudonym_id) on delete restrict,
  name text not null,
  genre public.project_genre not null default 'freeform',
  template_id text,
  status public.project_status not null default 'active',
  completion_status public.completion_status not null default 'in_progress',
  total_active_build_ms bigint not null default 0,
  iteration_count int not null default 0,
  created_at timestamptz not null default now(),
  last_edited_at timestamptz not null default now(),
  completed_at timestamptz
);

create index projects_pseudonym_idx on public.projects(pseudonym_id);
create index projects_status_idx on public.projects(status);

create type public.component_type as enum (
  'sprite',
  'scene',
  'logic_block',
  'sound',
  'interaction',
  'asset_image',
  'other'
);

create table public.project_components (
  id uuid primary key default uuid_generate_v4(),
  project_id uuid not null references public.projects(id) on delete cascade,
  component_type public.component_type not null,
  ai_attribution public.ai_attribution not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index project_components_project_idx on public.project_components(project_id);

-- Append-only version history. Supports iteration / refinement research.
create table public.project_snapshots (
  id uuid primary key default uuid_generate_v4(),
  project_id uuid not null references public.projects(id) on delete cascade,
  version int not null,
  game_state jsonb not null,
  triggered_by text,
  created_at timestamptz not null default now(),
  unique (project_id, version)
);

create index project_snapshots_project_idx on public.project_snapshots(project_id, version desc);

-- sessions: referenced by events.session_id. One row per session.
create table public.sessions (
  id uuid primary key default uuid_generate_v4(),
  pseudonym_id uuid not null references public.user_pseudonyms(pseudonym_id) on delete restrict,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  active_duration_ms bigint,
  idle_duration_ms bigint,
  device_context jsonb not null default '{}'::jsonb,
  platform_version text,
  re_engagement_trigger text,
  drop_off_action text
);

create index sessions_pseudonym_idx on public.sessions(pseudonym_id);
create index sessions_started_idx on public.sessions(started_at desc);
