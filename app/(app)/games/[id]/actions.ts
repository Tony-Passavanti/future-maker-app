"use server";

import { revalidatePath } from "next/cache";

import {
  acceptChattyImagePreviewForUser,
  type AcceptChattyImagePreviewResult,
  generateChattyImagePreviewForUser,
  type GenerateChattyImagePreviewResult,
  rejectChattyImagePreviewForUser,
  type RejectChattyImagePreviewResult,
} from "@/lib/chatty/imagePreview";
import { sendChattyMessageForUser } from "@/lib/chatty/sendMessage";
import {
  savePlatformerConfigForUser,
  type SavePlatformerConfigResult,
} from "@/lib/platformer/saveConfig";
import type { PlatformerConfig } from "@/lib/platformer/types";
import {
  renameProjectForUser,
  type RenameProjectResult,
} from "@/lib/projects/renameProject";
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

export async function renameProject(
  projectId: string,
  name: string,
): Promise<RenameProjectResult> {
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
  const result = await renameProjectForUser(admin, {
    authUserId: userData.user.id,
    activeChildId,
    projectId,
    name,
  });
  if (!result.ok) {
    return result;
  }

  revalidatePath(`/games/${projectId}`);
  revalidatePath("/my-games");
  return result;
}

export async function generateChattyImagePreview(
  projectId: string,
  prompt: string,
): Promise<GenerateChattyImagePreviewResult> {
  const supabase = await createClient();
  const admin = createAdminClient();
  return generateChattyImagePreviewForUser(supabase, admin, {
    projectId,
    prompt,
  });
}

export async function acceptChattyImagePreview(
  projectId: string,
  previewToken: string,
): Promise<AcceptChattyImagePreviewResult> {
  const supabase = await createClient();
  const admin = createAdminClient();
  const result = await acceptChattyImagePreviewForUser(supabase, admin, {
    projectId,
    previewToken,
  });
  if (!result.ok) {
    return result;
  }

  revalidatePath(`/games/${projectId}`);
  revalidatePath("/my-games");
  return result;
}

export async function rejectChattyImagePreview(
  projectId: string,
  previewToken: string,
): Promise<RejectChattyImagePreviewResult> {
  const supabase = await createClient();
  const admin = createAdminClient();
  return rejectChattyImagePreviewForUser(supabase, admin, {
    projectId,
    previewToken,
  });
}

export async function sendChattyMessage(
  projectId: string,
  prompt: string,
): Promise<Awaited<ReturnType<typeof sendChattyMessageForUser>>> {
  const supabase = await createClient();
  const admin = createAdminClient();
  const result = await sendChattyMessageForUser(supabase, admin, {
    projectId,
    prompt,
  });
  if (!result.ok) {
    return result;
  }

  revalidatePath(`/games/${projectId}`);
  revalidatePath("/my-games");
  return result;
}
