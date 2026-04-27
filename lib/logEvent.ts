import type { SupabaseClient } from "@supabase/supabase-js";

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

function filterPayload(
  payload: Record<string, unknown>,
  activeScopes: Set<string>,
): Record<string, unknown> {
  if (activeScopes.has("ai_logging")) return payload;
  const filtered: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(payload)) {
    if (
      (AI_LOGGING_RESTRICTED_KEYS as readonly string[]).includes(key)
    ) {
      continue;
    }
    filtered[key] = value;
  }
  return filtered;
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

  return { eventId: inserted.event_id };
}
