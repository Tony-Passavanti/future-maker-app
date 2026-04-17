-- Custom Access Token hook: injects active pseudonym_id into the JWT.
--
-- Flow:
--   1. Parent signs in (email/password or Google OAuth).
--   2. Parent selects which child is "playing" via a server API route.
--   3. That route writes active_child_profile_id into auth.users.raw_app_meta_data
--      using the service_role key (app_metadata is not client-writable).
--   4. Client calls supabase.auth.refreshSession() to mint a new JWT.
--   5. This hook runs, reads app_metadata, resolves pseudonym_id, and adds it
--      to the JWT claims as `pseudonym_id`.
--   6. Server API routes read the pseudonym_id claim directly — no DB lookup
--      per event.

create or replace function public.custom_access_token_hook(event jsonb)
returns jsonb
language plpgsql
stable
as $$
declare
  claims jsonb := event -> 'claims';
  auth_user_id uuid := (event ->> 'user_id')::uuid;
  active_child_id uuid;
  resolved_pseudonym uuid;
begin
  select (raw_app_meta_data ->> 'active_child_profile_id')::uuid
    into active_child_id
  from auth.users
  where id = auth_user_id;

  if active_child_id is not null then
    select up.pseudonym_id
      into resolved_pseudonym
    from public.user_pseudonyms up
    join public.child_profiles cp on cp.id = up.child_profile_id
    join public.accounts a on a.id = cp.account_id
    where up.child_profile_id = active_child_id
      and a.auth_user_id = auth_user_id;

    if resolved_pseudonym is not null then
      claims := jsonb_set(claims, '{pseudonym_id}', to_jsonb(resolved_pseudonym::text));
      claims := jsonb_set(claims, '{active_child_profile_id}', to_jsonb(active_child_id::text));
    end if;
  end if;

  return jsonb_set(event, '{claims}', claims);
end;
$$;

grant execute on function public.custom_access_token_hook to supabase_auth_admin;
revoke execute on function public.custom_access_token_hook from authenticated, anon, public;

grant usage on schema public to supabase_auth_admin;
grant select on public.user_pseudonyms to supabase_auth_admin;
grant select on public.child_profiles to supabase_auth_admin;
grant select on public.accounts to supabase_auth_admin;
