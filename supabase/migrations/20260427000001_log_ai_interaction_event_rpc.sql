-- Atomic logEvent write path for AI interactions.
--
-- `events` is append-only and stores ref_table/ref_id for detail rows. Writing
-- the event and detail row from separate client calls can leave a permanent
-- dangling event if the detail insert fails. This RPC keeps both inserts in one
-- database transaction context: if either insert fails, neither row persists.

create or replace function public.log_ai_interaction_event(
  p_event_type text,
  p_occurred_at timestamptz,
  p_pseudonym_id uuid,
  p_user_age_bracket public.age_bracket,
  p_session_id uuid,
  p_consent_scope text[],
  p_payload jsonb,
  p_detail_id uuid,
  p_project_id uuid,
  p_prompt_text text,
  p_prompt_origin public.prompt_origin,
  p_prompt_complexity_score numeric,
  p_response_text text,
  p_model text,
  p_latency_ms int,
  p_input_tokens int,
  p_output_tokens int,
  p_response_disposition public.response_disposition,
  p_edit_delta jsonb,
  p_iteration_chain_id uuid,
  p_iteration_index int,
  p_time_to_prompt_ms int,
  p_game_context jsonb,
  p_safety_flags jsonb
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
    'ai_interactions',
    p_detail_id
  )
  returning event_id into inserted_event_id;

  insert into public.ai_interactions (
    id,
    pseudonym_id,
    session_id,
    project_id,
    prompt_text,
    prompt_origin,
    prompt_complexity_score,
    response_text,
    model,
    latency_ms,
    input_tokens,
    output_tokens,
    response_disposition,
    edit_delta,
    iteration_chain_id,
    iteration_index,
    time_to_prompt_ms,
    game_context,
    safety_flags
  )
  values (
    p_detail_id,
    p_pseudonym_id,
    p_session_id,
    p_project_id,
    p_prompt_text,
    p_prompt_origin,
    p_prompt_complexity_score,
    p_response_text,
    p_model,
    p_latency_ms,
    p_input_tokens,
    p_output_tokens,
    p_response_disposition,
    p_edit_delta,
    p_iteration_chain_id,
    p_iteration_index,
    p_time_to_prompt_ms,
    p_game_context,
    coalesce(p_safety_flags, '[]'::jsonb)
  );

  return inserted_event_id;
end;
$$;

revoke execute on function public.log_ai_interaction_event(
  text,
  timestamptz,
  uuid,
  public.age_bracket,
  uuid,
  text[],
  jsonb,
  uuid,
  uuid,
  text,
  public.prompt_origin,
  numeric,
  text,
  text,
  int,
  int,
  int,
  public.response_disposition,
  jsonb,
  uuid,
  int,
  int,
  jsonb,
  jsonb
) from authenticated, anon, public;

grant execute on function public.log_ai_interaction_event(
  text,
  timestamptz,
  uuid,
  public.age_bracket,
  uuid,
  text[],
  jsonb,
  uuid,
  uuid,
  text,
  public.prompt_origin,
  numeric,
  text,
  text,
  int,
  int,
  int,
  public.response_disposition,
  jsonb,
  uuid,
  int,
  int,
  jsonb,
  jsonb
) to service_role;
