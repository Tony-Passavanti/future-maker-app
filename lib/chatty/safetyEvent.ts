import { randomUUID } from "node:crypto";

import type { SupabaseClient } from "@supabase/supabase-js";

import { encryptSafetyContent, hashSafetyContent } from "@/lib/encryption";
import { resolveActivePseudonym } from "@/lib/projects/resolveActivePseudonym";
import { validateActiveSessionForPseudonym } from "@/lib/sessions/validateActiveSession";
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
  sessionId = null,
  requireSession = false,
  activeScopes,
  promptSafety,
}: {
  admin: SupabaseClient;
  authUserId: string;
  activeChildId: string;
  projectId: string;
  prompt: string;
  sessionId?: string | null;
  requireSession?: boolean;
  activeScopes: Set<string>;
  promptSafety: Extract<PromptSafetyDecision, { allowed: false }>;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  return writeSafetyEvent({
    admin,
    authUserId,
    activeChildId,
    projectId,
    triggerContent: prompt,
    sessionId,
    requireSession,
    activeScopes,
    guardrailType: promptSafety.guardrailType,
    layer: promptSafety.layer,
    severity: promptSafety.severity,
    systemResponse: promptSafety.systemResponse,
  });
}

export async function writeSafetyEvent({
  admin,
  authUserId,
  activeChildId,
  projectId,
  triggerContent,
  sessionId = null,
  requireSession = false,
  activeScopes,
  guardrailType,
  layer,
  severity,
  systemResponse,
}: {
  admin: SupabaseClient;
  authUserId: string;
  activeChildId: string;
  projectId: string;
  triggerContent: string;
  sessionId?: string | null;
  requireSession?: boolean;
  activeScopes: Set<string>;
  guardrailType: string;
  layer: string;
  severity: string;
  systemResponse: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const pseudonymId = await resolveActivePseudonym(admin, {
    authUserId,
    activeChildId,
  });
  const ageBracket = await childAgeBracket(admin, activeChildId);
  if (!ageBracket) {
    return { ok: false, error: "No active child profile." };
  }
  const activeSession = await validateActiveSessionForPseudonym(admin, {
    sessionId,
    pseudonymId,
    projectId,
    requireSession,
  });
  if (!activeSession.ok) {
    return activeSession;
  }

  const triggerContentHash = hashSafetyContent(triggerContent);
  const { error } = await admin.rpc("log_safety_event", {
    p_event_type: "safety_event",
    p_occurred_at: new Date().toISOString(),
    p_pseudonym_id: pseudonymId,
    p_user_age_bracket: ageBracket,
    p_session_id: activeSession.sessionId,
    p_consent_scope: Array.from(activeScopes),
    p_payload: toJson({
      project_id: projectId,
      trigger_content_hash: triggerContentHash,
    }),
    p_detail_id: randomUUID(),
    p_guardrail_type: guardrailType,
    p_layer: layer,
    p_severity: severity,
    p_trigger_content_encrypted: encryptSafetyContent(triggerContent),
    p_trigger_content_hash: triggerContentHash,
    p_system_response: systemResponse,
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
