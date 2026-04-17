-- Identity, cohort segmentation, pseudonymization, and consent.
--
-- Pseudonymization boundary: client code sees child_profile_id; server-side
-- writes resolve to pseudonym_id. Research-side tables (events, ai_interactions,
-- safety_events, sessions) reference pseudonym_id only.

create extension if not exists "uuid-ossp";
create extension if not exists "pgcrypto";

-- accounts: parent/guardian account, 1:1 with auth.users
create table public.accounts (
  id uuid primary key default uuid_generate_v4(),
  auth_user_id uuid not null unique references auth.users(id) on delete cascade,
  email text not null,
  timezone text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index accounts_auth_user_id_idx on public.accounts(auth_user_id);

-- Cohort enums: age_bracket is the primary research segment.
create type public.age_bracket as enum ('7-9', '10-12', '13+');
create type public.learning_environment as enum (
  'homeschool',
  'public_school',
  'private_school',
  'after_school_program',
  'other',
  'not_specified'
);

-- child_profiles: one row per child under a parent account
create table public.child_profiles (
  id uuid primary key default uuid_generate_v4(),
  account_id uuid not null references public.accounts(id) on delete cascade,
  display_name text not null,
  age_bracket public.age_bracket not null,
  birth_year smallint,
  prior_experience jsonb not null default '{}'::jsonb,
  skill_level_entry jsonb,
  learning_environment public.learning_environment not null default 'not_specified',
  cohort_id text,
  platform_version_at_join text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index child_profiles_account_id_idx on public.child_profiles(account_id);
create index child_profiles_cohort_idx on public.child_profiles(cohort_id);

-- user_pseudonyms: the bridge table. RLS-locked; no client-role grants.
-- Pseudonyms are permanent once assigned.
create table public.user_pseudonyms (
  pseudonym_id uuid primary key default uuid_generate_v4(),
  child_profile_id uuid not null unique references public.child_profiles(id) on delete restrict,
  created_at timestamptz not null default now()
);

create index user_pseudonyms_child_idx on public.user_pseudonyms(child_profile_id);

-- Consent catalog: lookup of available scopes, versioned with policy.
create table public.consent_scope_catalog (
  scope_key text primary key,
  display_name text not null,
  description text not null,
  required_for text,
  policy_version text not null,
  created_at timestamptz not null default now()
);

create type public.consent_mechanism as enum (
  'email_verify',
  'credit_card',
  'signed_form',
  'knowledge_based_auth'
);

-- consent_records: append-only. A revocation is a new row with revoked_at set,
-- not an update.
create table public.consent_records (
  id uuid primary key default uuid_generate_v4(),
  account_id uuid not null references public.accounts(id) on delete restrict,
  child_profile_id uuid references public.child_profiles(id) on delete restrict,
  scopes text[] not null,
  policy_version text not null,
  mechanism public.consent_mechanism not null,
  granted_at timestamptz not null default now(),
  revoked_at timestamptz,
  ip_address_hash text,
  user_agent text,
  notes jsonb,
  created_at timestamptz not null default now()
);

create index consent_records_account_idx on public.consent_records(account_id);
create index consent_records_child_idx on public.consent_records(child_profile_id);
create index consent_records_active_idx on public.consent_records(child_profile_id) where revoked_at is null;

-- Audit trail for data access.
create table public.data_access_log (
  id bigserial primary key,
  actor_type text not null,
  actor_id text not null,
  action text not null,
  target_table text not null,
  target_pseudonym_id uuid,
  records_touched int,
  reason text,
  at timestamptz not null default now()
);

create index data_access_log_pseudonym_idx on public.data_access_log(target_pseudonym_id);
create index data_access_log_at_idx on public.data_access_log(at);

-- COPPA-compliant export / deletion / rectification requests.
create type public.data_request_type as enum ('export', 'delete', 'rectify');
create type public.data_request_status as enum ('pending', 'in_progress', 'completed', 'rejected');

create table public.data_requests (
  id uuid primary key default uuid_generate_v4(),
  account_id uuid not null references public.accounts(id) on delete restrict,
  child_profile_id uuid references public.child_profiles(id) on delete restrict,
  request_type public.data_request_type not null,
  status public.data_request_status not null default 'pending',
  requested_at timestamptz not null default now(),
  completed_at timestamptz,
  notes text
);

create index data_requests_account_idx on public.data_requests(account_id);
create index data_requests_status_idx on public.data_requests(status);

-- updated_at maintenance
create or replace function public.set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

create trigger accounts_set_updated_at before update on public.accounts
  for each row execute function public.set_updated_at();

create trigger child_profiles_set_updated_at before update on public.child_profiles
  for each row execute function public.set_updated_at();
