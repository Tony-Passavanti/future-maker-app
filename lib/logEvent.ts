import type { SupabaseClient } from "@supabase/supabase-js";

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

  const { data: inserted, error: insertError } = await supabase
    .from("events")
    .insert({
      event_type: input.eventType,
      occurred_at: (input.occurredAt ?? new Date()).toISOString(),
      pseudonym_id: pseudo.pseudonym_id,
      user_age_bracket: childProfile.age_bracket,
      session_id: input.sessionId ?? null,
      consent_scope: [],
      payload: input.payload ?? {},
    })
    .select("event_id")
    .single();

  if (insertError || !inserted) {
    throw new Error(`logEvent: insert failed: ${insertError?.message}`);
  }

  return { eventId: inserted.event_id };
}
