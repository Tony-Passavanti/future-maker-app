-- Slice E3a: projects_owner_select uses JWT pseudonym_id claim instead of
-- joining through user_pseudonyms.
--
-- Why: user_pseudonyms has RLS enabled with no SELECT policy (per the
-- security model — "the client never sees pseudonym_id directly"). RLS
-- applies to subqueries inside policy expressions, so the previous
-- join-based policy returned nothing for any authenticated user.
--
-- The custom_access_token_hook (migration 20260418000005 + the SECURITY
-- DEFINER fix in 20260423000001) injects `pseudonym_id` into the JWT
-- whenever `auth.users.raw_app_meta_data.active_child_profile_id` is set.
-- Cast the JWT claim to uuid (not the column to text) so the existing
-- `projects_pseudonym_idx` btree index remains usable.
--
-- A user without an active child has no pseudonym_id claim — the cast of
-- NULL produces NULL, the comparison is NULL (not true), so they see no
-- rows. That matches the parent-must-have-a-child gate the proxy already
-- enforces.

drop policy if exists "projects_owner_select" on public.projects;

create policy "projects_owner_select"
  on public.projects for select
  using (pseudonym_id = (auth.jwt() ->> 'pseudonym_id')::uuid);
