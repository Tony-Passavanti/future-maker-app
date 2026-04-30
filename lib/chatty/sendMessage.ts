import { randomUUID } from "node:crypto";

import type { SupabaseClient } from "@supabase/supabase-js";

import { activeScopesForChild } from "@/lib/consent/activeScopes";
import { encryptSafetyContent, hashSafetyContent } from "@/lib/encryption";
import { resolvePlatformerConfig } from "@/lib/platformer/config";
import type { PlatformerConfig } from "@/lib/platformer/types";
import { resolveActivePseudonym } from "@/lib/projects/resolveActivePseudonym";
import type { Json } from "@/types/database.types";

import {
  anthropicChattyModelClient,
  type ChattyModelClient,
} from "./anthropic";
import { applyChattyEdits } from "./applyEdits";
import { filterChattyPrompt } from "./promptFilter";

export type SendChattyMessageResult =
  | { ok: true; reply: string; config: PlatformerConfig }
  | { ok: false; error: string };

function toJson(value: unknown): Json {
  return JSON.parse(JSON.stringify(value)) as Json;
}

function filterAiTextPayload(
  payload: Record<string, unknown>,
  activeScopes: Set<string>,
) {
  if (activeScopes.has("ai_logging")) {
    return payload;
  }

  const rest: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(payload)) {
    if (key !== "prompt_text" && key !== "response_text") {
      rest[key] = value;
    }
  }
  return rest;
}

async function childAgeBracket(
  admin: SupabaseClient,
  activeChildId: string,
): Promise<"7-9" | "10-12" | "13+" | null> {
  const { data: child, error } = await admin
    .from("child_profiles")
    .select("age_bracket")
    .eq("id", activeChildId)
    .single();
  if (error || !child) {
    return null;
  }

  return child.age_bracket;
}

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

  const activeScopes = await activeScopesForChild(admin, activeChildId);
  if (!activeScopes.has("ai_logging")) {
    return {
      ok: false,
      error: "Chatty is disabled until AI logging consent is granted.",
    };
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
  const promptSafety = filterChattyPrompt(trimmedPrompt);
  if (!promptSafety.allowed) {
    const pseudonymId = await resolveActivePseudonym(admin, {
      authUserId: userData.user.id,
      activeChildId,
    });
    const ageBracket = await childAgeBracket(admin, activeChildId);
    if (!ageBracket) {
      return { ok: false, error: "No active child profile." };
    }

    const triggerContentHash = hashSafetyContent(trimmedPrompt);
    const { error: safetyLogError } = await admin.rpc("log_safety_event", {
      p_event_type: "safety_event",
      p_occurred_at: new Date().toISOString(),
      p_pseudonym_id: pseudonymId,
      p_user_age_bracket: ageBracket,
      p_session_id: null,
      p_consent_scope: Array.from(activeScopes),
      p_payload: toJson({
        project_id: project.id,
        trigger_content_hash: triggerContentHash,
      }),
      p_detail_id: randomUUID(),
      p_guardrail_type: promptSafety.guardrailType,
      p_layer: promptSafety.layer,
      p_severity: promptSafety.severity,
      p_trigger_content_encrypted: encryptSafetyContent(trimmedPrompt),
      p_trigger_content_hash: triggerContentHash,
      p_system_response: promptSafety.systemResponse,
      p_child_next_action: "unknown",
      p_false_positive_flag: false,
    });

    if (safetyLogError) {
      return {
        ok: false,
        error: `Failed to save safety event: ${safetyLogError.message}`,
      };
    }

    return { ok: false, error: promptSafety.systemResponse };
  }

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

  const pseudonymId = await resolveActivePseudonym(admin, {
    authUserId: userData.user.id,
    activeChildId,
  });

  const ageBracket = await childAgeBracket(admin, activeChildId);
  if (!ageBracket) {
    return { ok: false, error: "No active child profile." };
  }

  const payload = filterAiTextPayload(
    {
      project_id: project.id,
      prompt_text: trimmedPrompt,
      response_text: modelResult.reply,
      prompt_origin: "free_form",
      model: "claude-sonnet-4-6",
      response_disposition: "accepted",
      edit_delta: modelResult.editPayload,
    },
    activeScopes,
  );

  const { error: saveLogError } = await admin.rpc("save_chatty_edit_event", {
    p_project_id: project.id,
    p_game_state: toJson(nextConfig),
    p_event_type: "ai_interaction",
    p_occurred_at: new Date().toISOString(),
    p_pseudonym_id: pseudonymId,
    p_user_age_bracket: ageBracket,
    p_session_id: null,
    p_consent_scope: Array.from(activeScopes),
    p_payload: toJson(payload),
    p_detail_id: randomUUID(),
    p_ai_interaction_project_id: project.id,
    p_prompt_text:
      typeof payload.prompt_text === "string" ? payload.prompt_text : null,
    p_prompt_origin: "free_form",
    p_prompt_complexity_score: null,
    p_response_text:
      typeof payload.response_text === "string" ? payload.response_text : null,
    p_model: "claude-sonnet-4-6",
    p_latency_ms: null,
    p_input_tokens: null,
    p_output_tokens: null,
    p_response_disposition: "accepted",
    p_edit_delta: toJson(modelResult.editPayload),
    p_iteration_chain_id: randomUUID(),
    p_iteration_index: 0,
    p_time_to_prompt_ms: null,
    p_game_context: null,
    p_safety_flags: [],
  });
  if (saveLogError) {
    return {
      ok: false,
      error: `Failed to save Chatty edit: ${saveLogError.message}`,
    };
  }

  return { ok: true, reply: modelResult.reply, config: nextConfig };
}
