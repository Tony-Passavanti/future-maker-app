import { randomUUID } from "node:crypto";

import type { SupabaseClient } from "@supabase/supabase-js";

import { activeScopesForChild } from "@/lib/consent/activeScopes";
import { resolvePlatformerConfig } from "@/lib/platformer/config";
import type { PlatformerConfig } from "@/lib/platformer/types";
import { resolveActivePseudonym } from "@/lib/projects/resolveActivePseudonym";
import { validateActiveSessionForPseudonym } from "@/lib/sessions/validateActiveSession";
import type { Json } from "@/types/database.types";

import {
  anthropicChattyModelClient,
  type ChattyModelClient,
} from "./anthropic";
import { applyChattyEdits } from "./applyEdits";
import { filterChattyPrompt } from "./promptFilter";
import { childAgeBracket, writePromptSafetyEvent } from "./safetyEvent";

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

export async function sendChattyMessageForUser(
  supabase: SupabaseClient,
  admin: SupabaseClient,
  input: {
    projectId: string;
    prompt: string;
    sessionId?: string | null;
    modelClient?: ChattyModelClient;
  },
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

  const shouldRequireSession = Object.hasOwn(input, "sessionId");
  const currentConfig = resolvePlatformerConfig(project.game_state);
  const pseudonymId = await resolveActivePseudonym(admin, {
    authUserId: userData.user.id,
    activeChildId,
  });
  const activeSession = await validateActiveSessionForPseudonym(admin, {
    sessionId: input.sessionId ?? null,
    pseudonymId,
    projectId: project.id,
    requireSession: shouldRequireSession,
  });
  if (!activeSession.ok) {
    return activeSession;
  }

  const promptSafety = filterChattyPrompt(trimmedPrompt);
  if (!promptSafety.allowed) {
    const safetyEvent = await writePromptSafetyEvent({
      admin,
      authUserId: userData.user.id,
      activeChildId,
      projectId: project.id,
      prompt: trimmedPrompt,
      sessionId: activeSession.sessionId,
      activeScopes,
      promptSafety,
    });
    if (!safetyEvent.ok) {
      return safetyEvent;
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

  let nextConfig = currentConfig;
  let responseDisposition: "accepted" | "unsupported" = "unsupported";
  let editDelta: Json | null = null;
  if (modelResult.kind === "edit") {
    try {
      nextConfig = applyChattyEdits(currentConfig, modelResult.editPayload);
    } catch {
      return { ok: false, error: "Chatty returned an invalid edit." };
    }
    responseDisposition = "accepted";
    editDelta = toJson(modelResult.editPayload);
  }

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
      response_disposition: responseDisposition,
      edit_delta: editDelta,
    },
    activeScopes,
  );

  if (modelResult.kind === "decline") {
    const { error: logError } = await admin.rpc("log_ai_interaction_event", {
      p_event_type: "ai_interaction",
      p_occurred_at: new Date().toISOString(),
      p_pseudonym_id: pseudonymId,
      p_user_age_bracket: ageBracket,
      p_session_id: activeSession.sessionId,
      p_consent_scope: Array.from(activeScopes),
      p_payload: toJson(payload),
      p_detail_id: randomUUID(),
      p_project_id: project.id,
      p_prompt_text:
        typeof payload.prompt_text === "string" ? payload.prompt_text : null,
      p_prompt_origin: "free_form",
      p_prompt_complexity_score: null,
      p_response_text:
        typeof payload.response_text === "string"
          ? payload.response_text
          : null,
      p_model: "claude-sonnet-4-6",
      p_latency_ms: null,
      p_input_tokens: null,
      p_output_tokens: null,
      p_response_disposition: responseDisposition,
      p_edit_delta: editDelta,
      p_iteration_chain_id: randomUUID(),
      p_iteration_index: 0,
      p_time_to_prompt_ms: null,
      p_game_context: null,
      p_safety_flags: [],
    });

    if (logError) {
      return {
        ok: false,
        error: `Failed to log Chatty response: ${logError.message}`,
      };
    }

    return { ok: true, reply: modelResult.reply, config: currentConfig };
  }

  const { error: saveLogError } = await admin.rpc("save_chatty_edit_event", {
    p_project_id: project.id,
    p_game_state: toJson(nextConfig),
    p_event_type: "ai_interaction",
    p_occurred_at: new Date().toISOString(),
    p_pseudonym_id: pseudonymId,
    p_user_age_bracket: ageBracket,
    p_session_id: activeSession.sessionId,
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
    p_response_disposition: responseDisposition,
    p_edit_delta: editDelta,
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
