import type { SupabaseClient } from "@supabase/supabase-js";

// Returns the set of consent scopes currently granted for the child, computed
// as the union of `scopes` arrays across all consent_records rows for the
// child where revoked_at IS NULL. Append-only revocations: a revoked row is
// excluded entirely, even if a later non-revoked row re-grants the same key.
export async function activeScopesForChild(
  supabase: SupabaseClient,
  childProfileId: string,
): Promise<Set<string>> {
  const { data, error } = await supabase
    .from("consent_records")
    .select("scopes")
    .eq("child_profile_id", childProfileId)
    .is("revoked_at", null);
  if (error) {
    throw new Error(`activeScopesForChild: ${error.message}`);
  }
  const scopes = new Set<string>();
  for (const row of data ?? []) {
    for (const key of row.scopes ?? []) {
      scopes.add(key);
    }
  }
  return scopes;
}
