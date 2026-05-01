import { randomUUID } from "node:crypto";

import type { SupabaseClient } from "@supabase/supabase-js";

import { encryptSafetyContent, hashSafetyContent } from "@/lib/encryption";
import { resolveActivePseudonym } from "@/lib/projects/resolveActivePseudonym";
import type { Json } from "@/types/database.types";

import type { PromptSafetyDecision } from "./promptFilter";

function toJson(value: unknown): Json {
  return JSON.parse(JSON.stringify(value)) as Json;
}

export async function childAgeBracket(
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

export async function writePromptSafetyEvent({
  admin,
  authUserId,
  activeChildId,
  projectId,
  prompt,
  activeScopes,
  promptSafety,
}: {
  admin: SupabaseClient;
  authUserId: string;
  activeChildId: string;
  projectId: string;
  prompt: string;
  activeScopes: Set<string>;
  promptSafety: Extract<PromptSafetyDecision, { allowed: false }>;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const pseudonymId = await resolveActivePseudonym(admin, {
    authUserId,
    activeChildId,
  });
  const ageBracket = await childAgeBracket(admin, activeChildId);
  if (!ageBracket) {
    return { ok: false, error: "No active child profile." };
  }

  const triggerContentHash = hashSafetyContent(prompt);
  const { error } = await admin.rpc("log_safety_event", {
    p_event_type: "safety_event",
    p_occurred_at: new Date().toISOString(),
    p_pseudonym_id: pseudonymId,
    p_user_age_bracket: ageBracket,
    p_session_id: null,
    p_consent_scope: Array.from(activeScopes),
    p_payload: toJson({
      project_id: projectId,
      trigger_content_hash: triggerContentHash,
    }),
    p_detail_id: randomUUID(),
    p_guardrail_type: promptSafety.guardrailType,
    p_layer: promptSafety.layer,
    p_severity: promptSafety.severity,
    p_trigger_content_encrypted: encryptSafetyContent(prompt),
    p_trigger_content_hash: triggerContentHash,
    p_system_response: promptSafety.systemResponse,
    p_child_next_action: "unknown",
    p_false_positive_flag: false,
  });

  if (error) {
    return {
      ok: false,
      error: `Failed to save safety event: ${error.message}`,
    };
  }

  return { ok: true };
}
