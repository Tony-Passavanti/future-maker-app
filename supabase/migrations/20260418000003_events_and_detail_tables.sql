-- The research log (events) plus high-fidelity detail tables for AI interactions
-- and safety events. Heavy text lives in detail tables; events carries a pointer.
--
-- COPPA gating: ai_interactions.prompt_text and response_text are NULLABLE.
-- The application layer (logEvent) must check active consent_scope before
-- persisting text. When ai_logging scope is missing, insert metadata only.

-- events: canonical append-only log. Every domain flows through here.
create table public.events (
  event_id uuid primary key default uuid_generate_v4(),
  event_type text not null,
  schema_version int not null default 1,
  occurred_at timestamptz not null,
  ingested_at timestamptz not null default now(),
  session_id uuid references public.sessions(id) on delete set null,
  pseudonym_id uuid not null references public.user_pseudonyms(pseudonym_id) on delete restrict,
  user_age_bracket public.age_bracket not null,
  platform_version text,
  device_context jsonb not null default '{}'::jsonb,
  consent_scope text[] not null,
  payload jsonb not null default '{}'::jsonb,
  ref_table text,
  ref_id uuid
);

create index events_pseudonym_occurred_idx on public.events(pseudonym_id, occurred_at desc);
create index events_type_occurred_idx on public.events(event_type, occurred_at desc);
create index events_session_idx on public.events(session_id);
create index events_age_bracket_idx on public.events(user_age_bracket, occurred_at desc);
create index events_payload_gin on public.events using gin (payload);

-- ai_interactions: Domain 1. Text fields nullable; gated by ai_logging consent.
create type public.prompt_origin as enum ('free_form', 'template', 'suggestion_modified');
create type public.response_disposition as enum ('accepted', 'edited', 'rejected');

create table public.ai_interactions (
  id uuid primary key default uuid_generate_v4(),
  pseudonym_id uuid not null references public.user_pseudonyms(pseudonym_id) on delete restrict,
  session_id uuid references public.sessions(id) on delete set null,
  project_id uuid references public.projects(id) on delete set null,
  prompt_text text,
  prompt_origin public.prompt_origin not null,
  prompt_complexity_score numeric(4,3),
  response_text text,
  model text not null,
  latency_ms int,
  input_tokens int,
  output_tokens int,
  response_disposition public.response_disposition,
  edit_delta jsonb,
  iteration_chain_id uuid not null,
  iteration_index int not null default 0,
  time_to_prompt_ms int,
  game_context jsonb,
  safety_flags jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create index ai_interactions_pseudonym_idx on public.ai_interactions(pseudonym_id, created_at desc);
create index ai_interactions_session_idx on public.ai_interactions(session_id);
create index ai_interactions_chain_idx on public.ai_interactions(iteration_chain_id, iteration_index);
create index ai_interactions_project_idx on public.ai_interactions(project_id);

-- safety_events: Domain 3. trigger_content encrypted at rest.
--
-- Encryption approach: application-layer AES-GCM using a key from Supabase Vault
-- (or an env var for local dev). Store ciphertext in trigger_content_encrypted,
-- SHA-256 of plaintext in trigger_content_hash for dedupe/search without decrypt.
create type public.guardrail_type as enum ('input_filter', 'output_validation', 'system_prompt');
create type public.safety_severity as enum ('info', 'warning', 'block');
create type public.child_next_action as enum (
  'rephrased',
  'abandoned',
  'workaround_attempt',
  'continued_normally',
  'unknown'
);

create table public.safety_events (
  id uuid primary key default uuid_generate_v4(),
  pseudonym_id uuid not null references public.user_pseudonyms(pseudonym_id) on delete restrict,
  session_id uuid references public.sessions(id) on delete set null,
  ai_interaction_id uuid references public.ai_interactions(id) on delete set null,
  guardrail_type public.guardrail_type not null,
  layer text not null,
  severity public.safety_severity not null,
  trigger_content_encrypted bytea,
  trigger_content_hash text,
  system_response text,
  child_next_action public.child_next_action not null default 'unknown',
  false_positive_flag boolean not null default false,
  created_at timestamptz not null default now()
);

create index safety_events_pseudonym_idx on public.safety_events(pseudonym_id, created_at desc);
create index safety_events_severity_idx on public.safety_events(severity, created_at desc);
create index safety_events_ai_interaction_idx on public.safety_events(ai_interaction_id);
create index safety_events_hash_idx on public.safety_events(trigger_content_hash);
