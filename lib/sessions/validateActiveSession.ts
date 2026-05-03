import type { SupabaseClient } from "@supabase/supabase-js";

export type ValidateActiveSessionResult =
  | { ok: true; sessionId: string | null }
  | { ok: false; error: string };

export async function validateActiveSessionForPseudonym(
  admin: SupabaseClient,
  {
    sessionId,
    pseudonymId,
    projectId,
    requireSession = false,
  }: {
    sessionId: string | null | undefined;
    pseudonymId: string;
    projectId: string;
    requireSession?: boolean;
  },
): Promise<ValidateActiveSessionResult> {
  if (!sessionId) {
    if (requireSession) {
      return { ok: false, error: "Active session not found." };
    }
    return { ok: true, sessionId: null };
  }

  const { data, error } = await admin
    .from("sessions")
    .select("id")
    .eq("id", sessionId)
    .eq("pseudonym_id", pseudonymId)
    .eq("project_id", projectId)
    .is("ended_at", null)
    .maybeSingle();
  if (error) {
    return {
      ok: false,
      error: `Failed to load active session: ${error.message}`,
    };
  }
  if (!data) {
    return { ok: false, error: "Active session not found." };
  }

  return { ok: true, sessionId: data.id };
}
