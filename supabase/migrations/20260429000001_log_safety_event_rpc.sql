-- Atomic logEvent write path for safety events.
--
-- Prompt-filter blocks need the same append-only event contract as AI
-- interactions: the canonical events row points at the safety_events detail row,
-- and both rows are inserted in one database transaction context.

create or replace function public.log_safety_event(
  p_event_type text,
  p_occurred_at timestamptz,
  p_pseudonym_id uuid,
  p_user_age_bracket public.age_bracket,
  p_session_id uuid,
  p_consent_scope text[],
  p_payload jsonb,
  p_detail_id uuid,
  p_guardrail_type public.guardrail_type,
  p_layer text,
  p_severity public.safety_severity,
  p_trigger_content_encrypted bytea,
  p_trigger_content_hash text,
  p_system_response text,
  p_child_next_action public.child_next_action,
  p_false_positive_flag boolean
)
returns uuid
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  inserted_event_id uuid;
begin
  insert into public.events (
    event_type,
    occurred_at,
    pseudonym_id,
    user_age_bracket,
    session_id,
    consent_scope,
    payload,
    ref_table,
    ref_id
  )
  values (
    p_event_type,
    p_occurred_at,
    p_pseudonym_id,
    p_user_age_bracket,
    p_session_id,
    p_consent_scope,
    p_payload,
    'safety_events',
    p_detail_id
  )
  returning event_id into inserted_event_id;

  insert into public.safety_events (
    id,
    pseudonym_id,
    session_id,
    guardrail_type,
    layer,
    severity,
    trigger_content_encrypted,
    trigger_content_hash,
    system_response,
    child_next_action,
    false_positive_flag
  )
  values (
    p_detail_id,
    p_pseudonym_id,
    p_session_id,
    p_guardrail_type,
    p_layer,
    p_severity,
    p_trigger_content_encrypted,
    p_trigger_content_hash,
    p_system_response,
    p_child_next_action,
    p_false_positive_flag
  );

  return inserted_event_id;
end;
$$;

revoke execute on function public.log_safety_event(
  text,
  timestamptz,
  uuid,
  public.age_bracket,
  uuid,
  text[],
  jsonb,
  uuid,
  public.guardrail_type,
  text,
  public.safety_severity,
  bytea,
  text,
  text,
  public.child_next_action,
  boolean
) from authenticated, anon, public;

grant execute on function public.log_safety_event(
  text,
  timestamptz,
  uuid,
  public.age_bracket,
  uuid,
  text[],
  jsonb,
  uuid,
  public.guardrail_type,
  text,
  public.safety_severity,
  bytea,
  text,
  text,
  public.child_next_action,
  boolean
) to service_role;
