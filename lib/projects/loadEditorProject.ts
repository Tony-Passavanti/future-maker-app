import type { SupabaseClient } from "@supabase/supabase-js";

import type { Json } from "@/types/database.types";

import {
  ChildOwnershipError,
  resolveActivePseudonym,
} from "./resolveActivePseudonym";

export type EditorProject = {
  id: string;
  name: string;
  genre: string;
  template_id: string | null;
  game_state: Json;
};

export type LoadEditorProjectResult =
  | { ok: true; project: EditorProject }
  | { ok: false; error: string };

export async function loadEditorProjectForUser(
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
): Promise<LoadEditorProjectResult> {
  let pseudonymId: string;
  try {
    pseudonymId = await resolveActivePseudonym(admin, {
      authUserId,
      activeChildId,
    });
  } catch (error) {
    if (error instanceof ChildOwnershipError) {
      return { ok: false, error: "Project not found." };
    }
    throw error;
  }

  const { data: project, error } = await admin
    .from("projects")
    .select("id, name, genre, template_id, game_state")
    .eq("id", projectId)
    .eq("pseudonym_id", pseudonymId)
    .maybeSingle();
  if (error) {
    return { ok: false, error: `Failed to load project: ${error.message}` };
  }
  if (!project) {
    return { ok: false, error: "Project not found." };
  }

  return { ok: true, project };
}
