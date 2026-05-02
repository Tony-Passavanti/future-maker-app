import type { SupabaseClient } from "@supabase/supabase-js";

import { resolveActivePseudonym } from "./resolveActivePseudonym";

export type RenameProjectResult =
  | { ok: true }
  | { ok: false; error: string };

const MAX_NAME_LENGTH = 80;

export async function renameProjectForUser(
  admin: SupabaseClient,
  {
    authUserId,
    activeChildId,
    projectId,
    name,
  }: {
    authUserId: string;
    activeChildId: string;
    projectId: string;
    name: string;
  },
): Promise<RenameProjectResult> {
  const trimmed = name.trim();
  if (trimmed.length === 0) {
    return { ok: false, error: "Name cannot be empty." };
  }
  if (trimmed.length > MAX_NAME_LENGTH) {
    return {
      ok: false,
      error: `Name must be ${MAX_NAME_LENGTH} characters or fewer.`,
    };
  }

  const pseudonymId = await resolveActivePseudonym(admin, {
    authUserId,
    activeChildId,
  });

  const { data, error } = await admin
    .from("projects")
    .update({ name: trimmed })
    .eq("id", projectId)
    .eq("pseudonym_id", pseudonymId)
    .select("id")
    .maybeSingle();
  if (error) {
    return { ok: false, error: `Failed to rename project: ${error.message}` };
  }
  if (!data) {
    return { ok: false, error: "Project not found." };
  }

  return { ok: true };
}
