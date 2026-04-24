import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

export type SetActiveChildInput = {
  authUserId: string;
  childProfileId: string;
};

// Writes active_child_profile_id into auth.users.raw_app_meta_data so the next
// JWT issued for this user picks up the pseudonym_id claim via the custom
// access token hook (see supabase/migrations/20260418000005_auth_jwt_hook.sql).
// Requires a service-role client — app_metadata is not client-writable.
export async function setActiveChild(
  admin: SupabaseClient,
  { authUserId, childProfileId }: SetActiveChildInput,
): Promise<void> {
  const { error } = await admin.auth.admin.updateUserById(authUserId, {
    app_metadata: { active_child_profile_id: childProfileId },
  });
  if (error) {
    throw new Error(`setActiveChild failed: ${error.message}`);
  }
}
