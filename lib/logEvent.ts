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
const AI_LOGGING_RESTRICTED_KEYS = ["prompt_text", "response_text"] as const;
const PROMPT_ORIGINS = [
  "free_form",
  "template",
  "suggestion_modified",
] as const;
const RESPONSE_DISPOSITIONS = ["accepted", "edited", "rejected"] as const;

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

async function writeAiInteractionDetail({
  supabase,
  eventId,
  pseudonymId,
  sessionId,
  payload,
}: {
  supabase: SupabaseClient;
  eventId: string;
  pseudonymId: string;
  sessionId: string | null;
  payload: Record<string, unknown>;
}) {
  const { data: detail, error: detailError } = await supabase
    .from("ai_interactions")
    .insert({
      pseudonym_id: pseudonymId,
      session_id: sessionId,
      project_id: stringValue(payload.project_id),
      prompt_text: stringValue(payload.prompt_text),
      prompt_origin: promptOriginValue(payload.prompt_origin),
      prompt_complexity_score: numberValue(payload.prompt_complexity_score),
      response_text: stringValue(payload.response_text),
      model: stringValue(payload.model) ?? "unknown",
      latency_ms: integerValue(payload.latency_ms),
      input_tokens: integerValue(payload.input_tokens),
      output_tokens: integerValue(payload.output_tokens),
      response_disposition: responseDispositionValue(
        payload.response_disposition,
      ),
      edit_delta: jsonValue(payload.edit_delta),
      iteration_chain_id:
        stringValue(payload.iteration_chain_id) ?? randomUUID(),
      iteration_index: integerValue(payload.iteration_index) ?? 0,
      time_to_prompt_ms: integerValue(payload.time_to_prompt_ms),
      game_context: jsonValue(payload.game_context),
      safety_flags: jsonValue(payload.safety_flags) ?? [],
    })
    .select("id")
    .single();

  if (detailError || !detail) {
    throw new Error(
      `logEvent: ai_interactions insert failed: ${detailError?.message}`,
    );
  }

  const { error: refError } = await supabase
    .from("events")
    .update({ ref_table: "ai_interactions", ref_id: detail.id })
    .eq("event_id", eventId);

  if (refError) {
    throw new Error(`logEvent: event ref update failed: ${refError.message}`);
  }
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

  const { data: inserted, error: insertError } = await supabase
    .from("events")
    .insert({
      event_type: input.eventType,
      occurred_at: (input.occurredAt ?? new Date()).toISOString(),
      pseudonym_id: pseudo.pseudonym_id,
      user_age_bracket: childProfile.age_bracket,
      session_id: input.sessionId ?? null,
      consent_scope: Array.from(activeScopes),
      payload: filteredPayload,
    })
    .select("event_id")
    .single();

  if (insertError || !inserted) {
    throw new Error(`logEvent: insert failed: ${insertError?.message}`);
  }

  if (input.eventType === "ai_interaction") {
    await writeAiInteractionDetail({
      supabase,
      eventId: inserted.event_id,
      pseudonymId: pseudo.pseudonym_id,
      sessionId: input.sessionId ?? null,
      payload: filteredPayload,
    });
  }

  return { eventId: inserted.event_id };
}
