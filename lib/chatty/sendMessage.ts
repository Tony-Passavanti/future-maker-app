import type { SupabaseClient } from "@supabase/supabase-js";

import { logEvent } from "@/lib/logEvent";
import { resolvePlatformerConfig } from "@/lib/platformer/config";
import { savePlatformerConfigForUser } from "@/lib/platformer/saveConfig";
import type { PlatformerConfig } from "@/lib/platformer/types";

import {
  anthropicChattyModelClient,
  type ChattyModelClient,
} from "./anthropic";
import { applyChattyEdits } from "./applyEdits";

export type SendChattyMessageResult =
  | { ok: true; reply: string; config: PlatformerConfig }
  | { ok: false; error: string };

export async function sendChattyMessageForUser(
  supabase: SupabaseClient,
  admin: SupabaseClient,
  input: { projectId: string; prompt: string; modelClient?: ChattyModelClient },
): Promise<SendChattyMessageResult> {
  const trimmedPrompt = input.prompt.trim();
  if (!trimmedPrompt) {
    return { ok: false, error: "Ask Chatty for a change first." };
  }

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

  const { data: project, error: projectError } = await supabase
    .from("projects")
    .select("id, game_state")
    .eq("id", input.projectId)
    .maybeSingle();
  if (projectError) {
    return { ok: false, error: "Could not load this game." };
  }
  if (!project) {
    return { ok: false, error: "Game not found." };
  }

  const currentConfig = resolvePlatformerConfig(project.game_state);
  let modelResult;
  try {
    modelResult = await (input.modelClient ?? anthropicChattyModelClient)({
      prompt: trimmedPrompt,
      config: currentConfig,
    });
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Chatty failed.",
    };
  }

  let nextConfig: PlatformerConfig;
  try {
    nextConfig = applyChattyEdits(currentConfig, modelResult.editPayload);
  } catch {
    return { ok: false, error: "Chatty returned an invalid edit." };
  }

  const saveResult = await savePlatformerConfigForUser(admin, {
    authUserId: userData.user.id,
    activeChildId,
    projectId: project.id,
    config: nextConfig,
  });
  if (!saveResult.ok) {
    return saveResult;
  }

  await logEvent(admin, {
    childProfileId: activeChildId,
    eventType: "ai_interaction",
    payload: {
      project_id: project.id,
      prompt_text: trimmedPrompt,
      response_text: modelResult.reply,
      prompt_origin: "free_form",
      model: "claude-sonnet-4-6",
      response_disposition: "accepted",
      edit_delta: modelResult.editPayload,
    },
  });

  return { ok: true, reply: modelResult.reply, config: nextConfig };
}
