import { randomUUID } from "node:crypto";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Json } from "@/types/database.types";

import { activeScopesForChild } from "./consent/activeScopes";

export type LogEventInput = {
  childProfileId: string;
  eventType: string;
  payload?: Record<string, unknown>;
  occurredAt?: Date;
  sessionId?: string | null;
};

export type LogEventResult = {
  eventId: string;
};

// Payload keys whose values must be stripped when ai_logging is not granted.
// Anchored to the COPPA gate documented in
// supabase/migrations/20260418000003_events_and_detail_tables.sql.
const AI_LOGGING_RESTRICTED_KEYS = [
  "prompt_text",
  "response_text",
  "starter_planner",
  "edit_delta",
] as const;
const PROMPT_ORIGINS = [
  "free_form",
  "template",
  "suggestion_modified",
] as const;
const RESPONSE_DISPOSITIONS = [
  "accepted",
  "edited",
  "rejected",
  "unsupported",
  "rate_limited",
] as const;

function filterPayload(
  payload: Record<string, unknown>,
  activeScopes: Set<string>,
): Record<string, unknown> {
  if (activeScopes.has("ai_logging")) return payload;
  const filtered: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(payload)) {
    if ((AI_LOGGING_RESTRICTED_KEYS as readonly string[]).includes(key)) {
      continue;
    }
    filtered[key] = value;
  }
  return filtered;
}

function stringValue(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function numberValue(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function integerValue(value: unknown): number | null {
  return typeof value === "number" && Number.isInteger(value) ? value : null;
}

function jsonValue(value: unknown): Json | null {
  if (value === undefined) return null;
  return JSON.parse(JSON.stringify(value)) as Json;
}

function promptOriginValue(value: unknown): (typeof PROMPT_ORIGINS)[number] {
  return typeof value === "string" &&
    (PROMPT_ORIGINS as readonly string[]).includes(value)
    ? (value as (typeof PROMPT_ORIGINS)[number])
    : "free_form";
}

function responseDispositionValue(
  value: unknown,
): (typeof RESPONSE_DISPOSITIONS)[number] | null {
  return typeof value === "string" &&
    (RESPONSE_DISPOSITIONS as readonly string[]).includes(value)
    ? (value as (typeof RESPONSE_DISPOSITIONS)[number])
    : null;
}

async function writeAiInteractionEvent({
  supabase,
  occurredAt,
  detailId,
  pseudonymId,
  ageBracket,
  sessionId,
  consentScopes,
  payload,
}: {
  supabase: SupabaseClient;
  occurredAt: string;
  detailId: string;
  pseudonymId: string;
  ageBracket: "7-9" | "10-12" | "13+";
  sessionId: string | null;
  consentScopes: string[];
  payload: Record<string, unknown>;
}): Promise<string> {
  const { data: eventId, error } = await supabase.rpc(
    "log_ai_interaction_event",
    {
      p_event_type: "ai_interaction",
      p_occurred_at: occurredAt,
      p_pseudonym_id: pseudonymId,
      p_user_age_bracket: ageBracket,
      p_session_id: sessionId,
      p_consent_scope: consentScopes,
      p_payload: jsonValue(payload) ?? {},
      p_detail_id: detailId,
      p_project_id: stringValue(payload.project_id),
      p_prompt_text: stringValue(payload.prompt_text),
      p_prompt_origin: promptOriginValue(payload.prompt_origin),
      p_prompt_complexity_score: numberValue(payload.prompt_complexity_score),
      p_response_text: stringValue(payload.response_text),
      p_model: stringValue(payload.model) ?? "unknown",
      p_latency_ms: integerValue(payload.latency_ms),
      p_input_tokens: integerValue(payload.input_tokens),
      p_output_tokens: integerValue(payload.output_tokens),
      p_response_disposition: responseDispositionValue(
        payload.response_disposition,
      ),
      p_edit_delta: jsonValue(payload.edit_delta),
      p_iteration_chain_id:
        stringValue(payload.iteration_chain_id) ?? randomUUID(),
      p_iteration_index: integerValue(payload.iteration_index) ?? 0,
      p_time_to_prompt_ms: integerValue(payload.time_to_prompt_ms),
      p_game_context: jsonValue(payload.game_context),
      p_safety_flags: jsonValue(payload.safety_flags) ?? [],
    },
  );

  if (error || !eventId) {
    throw new Error(
      `logEvent: log_ai_interaction_event failed: ${error?.message}`,
    );
  }

  return eventId;
}

export async function logEvent(
  supabase: SupabaseClient,
  input: LogEventInput,
): Promise<LogEventResult> {
  const { data: pseudo, error: pseudoError } = await supabase
    .from("user_pseudonyms")
    .select("pseudonym_id, child_profiles!inner(age_bracket)")
    .eq("child_profile_id", input.childProfileId)
    .single();

  if (pseudoError || !pseudo) {
    throw new Error(
      `logEvent: no pseudonym for child_profile_id=${input.childProfileId}: ${pseudoError?.message}`,
    );
  }

  const childProfile = Array.isArray(pseudo.child_profiles)
    ? pseudo.child_profiles[0]
    : pseudo.child_profiles;

  const activeScopes = await activeScopesForChild(
    supabase,
    input.childProfileId,
  );
  const filteredPayload = filterPayload(input.payload ?? {}, activeScopes);
  const occurredAt = (input.occurredAt ?? new Date()).toISOString();
  const consentScopes = Array.from(activeScopes);
  const aiInteractionId =
    input.eventType === "ai_interaction" ? randomUUID() : null;

  if (aiInteractionId) {
    const eventId = await writeAiInteractionEvent({
      supabase,
      occurredAt,
      detailId: aiInteractionId,
      pseudonymId: pseudo.pseudonym_id,
      ageBracket: childProfile.age_bracket,
      sessionId: input.sessionId ?? null,
      consentScopes,
      payload: filteredPayload,
    });

    return { eventId };
  }

  const { data: inserted, error: insertError } = await supabase
    .from("events")
    .insert({
      event_type: input.eventType,
      occurred_at: occurredAt,
      pseudonym_id: pseudo.pseudonym_id,
      user_age_bracket: childProfile.age_bracket,
      session_id: input.sessionId ?? null,
      consent_scope: consentScopes,
      payload: filteredPayload,
    })
    .select("event_id")
    .single();

  if (insertError || !inserted) {
    throw new Error(`logEvent: insert failed: ${insertError?.message}`);
  }

  return { eventId: inserted.event_id };
}
