import type { SupabaseClient } from "@supabase/supabase-js";

// Returns the set of consent scopes currently granted for the child.
//
// `consent_records` is append-only: a revocation is a NEW row mentioning the
// revoked scopes with `revoked_at` set, not an update on the original grant
// row (see supabase/migrations/20260418000001 line 80-81). Active state is
// therefore per-scope last-write-wins, ordered by created_at: a scope is
// granted iff the latest row mentioning it has `revoked_at IS NULL`. A
// later grant after a revocation re-activates the scope.
export async function activeScopesForChild(
  supabase: SupabaseClient,
  childProfileId: string,
): Promise<Set<string>> {
  const { data, error } = await supabase
    .from("consent_records")
    .select("scopes, revoked_at, created_at")
    .eq("child_profile_id", childProfileId)
    .order("created_at", { ascending: true });
  if (error) {
    throw new Error(`activeScopesForChild: ${error.message}`);
  }

  const latestGrantedByScope = new Map<string, boolean>();
  for (const row of data ?? []) {
    const isGranted = row.revoked_at === null;
    for (const key of row.scopes ?? []) {
      latestGrantedByScope.set(key, isGranted);
    }
  }

  const active = new Set<string>();
  for (const [scope, granted] of latestGrantedByScope) {
    if (granted) active.add(scope);
  }
  return active;
}
