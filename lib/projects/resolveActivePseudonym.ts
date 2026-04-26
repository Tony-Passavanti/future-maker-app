import type { SupabaseClient } from "@supabase/supabase-js";

export class ChildOwnershipError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ChildOwnershipError";
  }
}

// Resolves the active child's pseudonym_id while verifying the child
// belongs to the given auth user. Same gate the JWT hook applies — a
// stale or tampered active_child_profile_id can't be used to act under
// another parent's pseudonym.
export async function resolveActivePseudonym(
  admin: SupabaseClient,
  { authUserId, activeChildId }: { authUserId: string; activeChildId: string },
): Promise<string> {
  const { data, error } = await admin
    .from("user_pseudonyms")
    .select(
      "pseudonym_id, child_profiles!inner(account_id, accounts!inner(auth_user_id))",
    )
    .eq("child_profile_id", activeChildId)
    .eq("child_profiles.accounts.auth_user_id", authUserId)
    .maybeSingle();
  if (error) {
    throw new Error(`Failed to resolve pseudonym: ${error.message}`);
  }
  if (!data) {
    throw new ChildOwnershipError(
      "Active child profile does not belong to the authenticated user.",
    );
  }
  return data.pseudonym_id;
}
