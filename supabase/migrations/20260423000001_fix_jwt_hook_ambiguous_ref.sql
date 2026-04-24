-- Two fixes to the original hook (20260418000005):
--
-- 1. The local variable `auth_user_id` collided with public.accounts.auth_user_id
--    in the join predicate, raising "column reference auth_user_id is ambiguous"
--    (SQLSTATE 42702) and breaking every sign-in attempt. Renamed to
--    p_auth_user_id.
--
-- 2. RLS is enabled on accounts / child_profiles / user_pseudonyms, but no
--    policy admits the supabase_auth_admin role that runs the hook.
--    INVOKER-mode execution silently returned zero rows, leaving the JWT
--    without the pseudonym_id claim. Switching to SECURITY DEFINER runs the
--    function as its owner (postgres), bypassing RLS — the hook's own logic
--    enforces the scope (single user_id derived from the event).

create or replace function public.custom_access_token_hook(event jsonb)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, auth
as $$
declare
  claims jsonb := event -> 'claims';
  p_auth_user_id uuid := (event ->> 'user_id')::uuid;
  active_child_id uuid;
  resolved_pseudonym uuid;
begin
  select (raw_app_meta_data ->> 'active_child_profile_id')::uuid
    into active_child_id
  from auth.users
  where id = p_auth_user_id;

  if active_child_id is not null then
    select up.pseudonym_id
      into resolved_pseudonym
    from public.user_pseudonyms up
    join public.child_profiles cp on cp.id = up.child_profile_id
    join public.accounts a on a.id = cp.account_id
    where up.child_profile_id = active_child_id
      and a.auth_user_id = p_auth_user_id;

    if resolved_pseudonym is not null then
      claims := jsonb_set(claims, '{pseudonym_id}', to_jsonb(resolved_pseudonym::text));
      claims := jsonb_set(claims, '{active_child_profile_id}', to_jsonb(active_child_id::text));
    end if;
  end if;

  return jsonb_set(event, '{claims}', claims);
end;
$$;
