-- Slice F4 follow-up: atomically persist a Chatty config edit and write the
-- required ai_interaction event/detail row.
--
-- A saved Chatty edit without an audit/detail row violates the event-log
-- contract. Keeping the project update and log insert in one RPC means any
-- detail-table failure rolls back the project mutation as well.

create or replace function public.save_chatty_edit_event(
  p_project_id uuid,
  p_game_state jsonb,
  p_event_type text,
  p_occurred_at timestamptz,
  p_pseudonym_id uuid,
  p_user_age_bracket public.age_bracket,
  p_session_id uuid,
  p_consent_scope text[],
  p_payload jsonb,
  p_detail_id uuid,
  p_ai_interaction_project_id uuid,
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
  updated_project_id uuid;
  inserted_event_id uuid;
begin
  update public.projects
  set
    game_state = p_game_state,
    last_edited_at = now()
  where id = p_project_id
    and pseudonym_id = p_pseudonym_id
  returning id into updated_project_id;

  if updated_project_id is null then
    raise exception 'Project not found.';
  end if;

  inserted_event_id := public.log_ai_interaction_event(
    p_event_type,
    p_occurred_at,
    p_pseudonym_id,
    p_user_age_bracket,
    p_session_id,
    p_consent_scope,
    p_payload,
    p_detail_id,
    p_ai_interaction_project_id,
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
    p_safety_flags
  );

  return inserted_event_id;
end;
$$;

revoke execute on function public.save_chatty_edit_event(
  uuid,
  jsonb,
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

grant execute on function public.save_chatty_edit_event(
  uuid,
  jsonb,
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
