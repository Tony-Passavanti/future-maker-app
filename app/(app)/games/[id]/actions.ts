"use server";

import { revalidatePath } from "next/cache";

import {
  savePlatformerConfigForUser,
  type SavePlatformerConfigResult,
} from "@/lib/platformer/saveConfig";
import type { PlatformerConfig } from "@/lib/platformer/types";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export async function savePlatformerConfig(
  projectId: string,
  config: PlatformerConfig,
): Promise<SavePlatformerConfigResult> {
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
  const result = await savePlatformerConfigForUser(admin, {
    authUserId: userData.user.id,
    activeChildId,
    projectId,
    config,
  });
  if (!result.ok) {
    return result;
  }

  revalidatePath(`/games/${projectId}`);
  revalidatePath("/my-games");
  return result;
}
