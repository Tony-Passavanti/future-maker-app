import type { SupabaseClient } from "@supabase/supabase-js";

import { activeScopesForChild } from "@/lib/consent/activeScopes";
import { generateImagePreview } from "@/lib/imageGeneration/generateImagePreview";

import { filterChattyPrompt } from "./promptFilter";
import { writePromptSafetyEvent } from "./safetyEvent";

export type GenerateChattyImagePreviewResult =
  | {
      ok: true;
      imageDataUrl: string;
      revisedPrompt?: string;
      reply: string;
    }
  | { ok: false; error: string };

export async function generateChattyImagePreviewForUser(
  supabase: SupabaseClient,
  admin: SupabaseClient,
  input: { projectId: string; prompt: string },
): Promise<GenerateChattyImagePreviewResult> {
  const trimmedPrompt = input.prompt.trim();
  if (!trimmedPrompt) {
    return { ok: false, error: "Ask Chatty for an image first." };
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

  const activeScopes = await activeScopesForChild(admin, activeChildId);
  if (!activeScopes.has("ai_logging")) {
    return {
      ok: false,
      error: "Chatty is disabled until AI logging consent is granted.",
    };
  }

  const { data: project, error: projectError } = await supabase
    .from("projects")
    .select("id")
    .eq("id", input.projectId)
    .maybeSingle();
  if (projectError) {
    return { ok: false, error: "Could not load this game." };
  }
  if (!project) {
    return { ok: false, error: "Game not found." };
  }

  const promptSafety = filterChattyPrompt(trimmedPrompt);
  if (!promptSafety.allowed) {
    const safetyEvent = await writePromptSafetyEvent({
      admin,
      authUserId: userData.user.id,
      activeChildId,
      projectId: project.id,
      prompt: trimmedPrompt,
      activeScopes,
      promptSafety,
    });
    if (!safetyEvent.ok) {
      return safetyEvent;
    }

    return { ok: false, error: promptSafety.systemResponse };
  }

  try {
    const preview = await generateImagePreview(trimmedPrompt);
    return {
      ok: true,
      ...preview,
      reply: "I drew a preview. Choose it when you're ready to add it.",
    };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error ? error.message : "Image generation failed.",
    };
  }
}
