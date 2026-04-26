"use server";

import { revalidatePath } from "next/cache";

import { isPlatformerConfig } from "@/lib/platformer/config";
import type { PlatformerConfig } from "@/lib/platformer/types";
import { resolveActivePseudonym } from "@/lib/projects/resolveActivePseudonym";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { Json } from "@/types/database.types";

type SavePlatformerConfigResult = { ok: true } | { ok: false; error: string };

function toJson(config: PlatformerConfig): Json {
  return JSON.parse(JSON.stringify(config)) as Json;
}

export async function savePlatformerConfig(
  projectId: string,
  config: PlatformerConfig,
): Promise<SavePlatformerConfigResult> {
  if (!isPlatformerConfig(config)) {
    return { ok: false, error: "Invalid platformer config." };
  }

  const supabase = await createClient();
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user) {
    return { ok: false, error: "Not authenticated." };
  }

  const activeChildId = (
    userData.user.app_metadata as { active_child_profile_id?: string } | null
  )?.active_child_profile_id;
  if (!activeChildId) {
    return { ok: false, error: "No active child profile." };
  }

  const admin = createAdminClient();
  const pseudonymId = await resolveActivePseudonym(admin, {
    authUserId: userData.user.id,
    activeChildId,
  });

  const { data, error } = await admin
    .from("projects")
    .update({
      game_state: toJson(config),
      last_edited_at: new Date().toISOString(),
    })
    .eq("id", projectId)
    .eq("pseudonym_id", pseudonymId)
    .select("id")
    .maybeSingle();
  if (error) {
    return { ok: false, error: `Failed to save project: ${error.message}` };
  }
  if (!data) {
    return { ok: false, error: "Project not found." };
  }

  revalidatePath(`/games/${projectId}`);
  revalidatePath("/my-games");
  return { ok: true };
}
