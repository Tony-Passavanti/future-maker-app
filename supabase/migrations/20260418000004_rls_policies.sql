-- Row-Level Security posture.
--
-- Parent-facing tables grant access scoped to auth.uid():
--   accounts, child_profiles, consent_records, data_requests, projects
--
-- Research tables have NO anon/authenticated policies. Only the service_role
-- (server-side API routes) can read/write them. The client never sees
-- pseudonym_id directly.
--   user_pseudonyms, events, ai_interactions, safety_events, sessions,
--   data_access_log, project_components, project_snapshots

alter table public.accounts enable row level security;
alter table public.child_profiles enable row level security;
alter table public.user_pseudonyms enable row level security;
alter table public.consent_scope_catalog enable row level security;
alter table public.consent_records enable row level security;
alter table public.data_access_log enable row level security;
alter table public.data_requests enable row level security;
alter table public.projects enable row level security;
alter table public.project_components enable row level security;
alter table public.project_snapshots enable row level security;
alter table public.sessions enable row level security;
alter table public.events enable row level security;
alter table public.ai_interactions enable row level security;
alter table public.safety_events enable row level security;

-- accounts: self-access only
create policy "accounts_self_select"
  on public.accounts for select
  using (auth_user_id = auth.uid());

create policy "accounts_self_update"
  on public.accounts for update
  using (auth_user_id = auth.uid());

-- child_profiles: scoped to owning account
create policy "child_profiles_owner_select"
  on public.child_profiles for select
  using (account_id in (select id from public.accounts where auth_user_id = auth.uid()));

create policy "child_profiles_owner_write"
  on public.child_profiles for all
  using (account_id in (select id from public.accounts where auth_user_id = auth.uid()))
  with check (account_id in (select id from public.accounts where auth_user_id = auth.uid()));

-- consent_records: parents read their own. Writes go through server API routes
-- (need service_role to record IP hash, user agent, etc.).
create policy "consent_records_owner_select"
  on public.consent_records for select
  using (account_id in (select id from public.accounts where auth_user_id = auth.uid()));

-- Consent scope catalog is public readable.
create policy "consent_scope_catalog_public_read"
  on public.consent_scope_catalog for select
  using (true);

-- data_requests: parents can read + file requests for their own account.
create policy "data_requests_owner_select"
  on public.data_requests for select
  using (account_id in (select id from public.accounts where auth_user_id = auth.uid()));

create policy "data_requests_owner_insert"
  on public.data_requests for insert
  with check (account_id in (select id from public.accounts where auth_user_id = auth.uid()));

-- projects: parents can read projects belonging to their child profiles.
-- Project writes go through server API routes.
create policy "projects_owner_select"
  on public.projects for select
  using (
    pseudonym_id in (
      select up.pseudonym_id
      from public.user_pseudonyms up
      join public.child_profiles cp on cp.id = up.child_profile_id
      join public.accounts a on a.id = cp.account_id
      where a.auth_user_id = auth.uid()
    )
  );

-- All other tables: no policies created = no anon/authenticated access.
-- Service role bypasses RLS for server-side writes.
