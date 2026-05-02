import type { SupabaseClient } from "@supabase/supabase-js";

import { resolveActivePseudonym } from "../projects/resolveActivePseudonym";

export type OpenSessionResult =
  | { ok: true; sessionId: string }
  | { ok: false; error: string };

// Inserts a sessions row scoped to the active child's pseudonym + the
// given project. Verifies project ownership through the same pseudonym
// pair the JWT hook uses, so a stale active_child_profile_id can't open
// a session against a project the parent does not own.
export async function openSessionForUser(
  admin: SupabaseClient,
  {
    authUserId,
    activeChildId,
    projectId,
  }: {
    authUserId: string;
    activeChildId: string;
    projectId: string;
  },
): Promise<OpenSessionResult> {
  const pseudonymId = await resolveActivePseudonym(admin, {
    authUserId,
    activeChildId,
  });

  // Verify the project belongs to this child before creating the row.
  // The sessions FK to projects is enough to keep referential integrity,
  // but it does not enforce ownership — the project row could exist
  // under a different pseudonym.
  const { data: project, error: projectError } = await admin
    .from("projects")
    .select("id")
    .eq("id", projectId)
    .eq("pseudonym_id", pseudonymId)
    .maybeSingle();
  if (projectError) {
    return {
      ok: false,
      error: `Failed to verify project: ${projectError.message}`,
    };
  }
  if (!project) {
    return { ok: false, error: "Project not found." };
  }

  const { data, error } = await admin
    .from("sessions")
    .insert({ pseudonym_id: pseudonymId, project_id: projectId })
    .select("id")
    .single();
  if (error || !data) {
    return {
      ok: false,
      error: `Failed to open session: ${error?.message ?? "unknown error"}`,
    };
  }

  return { ok: true, sessionId: data.id };
}
