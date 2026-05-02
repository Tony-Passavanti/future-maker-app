import type { SupabaseClient } from "@supabase/supabase-js";

import { resolveActivePseudonym } from "../projects/resolveActivePseudonym";

export type CloseSessionResult =
  | { ok: true }
  | { ok: false; error: string };

// Sets ended_at on the given session row, scoped by the active child's
// pseudonym so a parent cannot close another child's session. Idempotent:
// once ended_at is set we leave the original timestamp alone, so a
// pagehide beacon racing the unmount close cannot rewrite the duration.
export async function closeSessionForUser(
  admin: SupabaseClient,
  {
    authUserId,
    activeChildId,
    sessionId,
  }: {
    authUserId: string;
    activeChildId: string;
    sessionId: string;
  },
): Promise<CloseSessionResult> {
  const pseudonymId = await resolveActivePseudonym(admin, {
    authUserId,
    activeChildId,
  });

  const { data, error } = await admin
    .from("sessions")
    .update({ ended_at: new Date().toISOString() })
    .eq("id", sessionId)
    .eq("pseudonym_id", pseudonymId)
    .is("ended_at", null)
    .select("id")
    .maybeSingle();
  if (error) {
    return { ok: false, error: `Failed to close session: ${error.message}` };
  }

  if (!data) {
    // Either the session does not exist for this child, or it is
    // already closed. Distinguish so a wrong-owner attempt surfaces an
    // error while a duplicate close is a silent no-op.
    const { data: existing } = await admin
      .from("sessions")
      .select("id, ended_at")
      .eq("id", sessionId)
      .eq("pseudonym_id", pseudonymId)
      .maybeSingle();
    if (!existing) {
      return { ok: false, error: "Session not found." };
    }
    // Already closed — idempotent success.
  }

  return { ok: true };
}
