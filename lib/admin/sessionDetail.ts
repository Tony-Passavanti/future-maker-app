import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { decryptSafetyContent } from "@/lib/encryption";
import type { Json } from "@/types/database.types";

export type AdminTimelineEntry =
  | {
      kind: "event";
      eventId: string;
      eventType: string;
      occurredAt: string;
      payload: Json;
    }
  | {
      kind: "ai_interaction";
      eventId: string;
      eventType: string;
      occurredAt: string;
      payload: Json;
      promptText: string | null;
      responseText: string | null;
      responseDisposition: string | null;
      model: string;
      editDelta: Json | null;
    }
  | {
      kind: "safety_event";
      eventId: string;
      eventType: string;
      occurredAt: string;
      payload: Json;
      guardrailType: string;
      layer: string;
      severity: string;
      triggerContent: string | null;
      triggerContentError: string | null;
      systemResponse: string | null;
    };

export type AdminResponseCount = {
  key:
    | "successful_edit"
    | "successful_image"
    | "request_not_available"
    | "image_rejected"
    | "image_gen_limit_reached"
    | "other";
  label: string;
  count: number;
};

export type AdminSessionDetail = {
  id: string;
  pseudonymId: string;
  projectName: string;
  startedAt: string;
  endedAt: string | null;
  responseCounts: AdminResponseCount[];
  timeline: AdminTimelineEntry[];
};

type EventRow = {
  event_id: string;
  event_type: string;
  occurred_at: string;
  ingested_at: string;
  payload: Json;
  ref_table: string | null;
  ref_id: string | null;
};

const EVENT_PAGE_SIZE = 1000;
const DETAIL_ID_CHUNK_SIZE = 100;
const RESPONSE_COUNT_TEMPLATE = [
  { key: "successful_edit", label: "Successful Edit" },
  { key: "successful_image", label: "Successful Image" },
  { key: "request_not_available", label: "Request not available" },
  { key: "image_rejected", label: "Image rejected" },
  { key: "image_gen_limit_reached", label: "Image gen limit reached" },
  { key: "other", label: "Other" },
] as const satisfies ReadonlyArray<Omit<AdminResponseCount, "count">>;

async function loadAllSessionEvents(
  supabase: SupabaseClient,
  sessionId: string,
): Promise<EventRow[]> {
  const rows: EventRow[] = [];

  for (let from = 0; ; from += EVENT_PAGE_SIZE) {
    const to = from + EVENT_PAGE_SIZE - 1;
    const { data, error } = await supabase
      .from("events")
      .select(
        "event_id, event_type, occurred_at, ingested_at, payload, ref_table, ref_id",
      )
      .eq("session_id", sessionId)
      .order("occurred_at", { ascending: true })
      .order("ingested_at", { ascending: true })
      .range(from, to);
    if (error) {
      throw new Error(`Failed to load admin events: ${error.message}`);
    }

    rows.push(...((data ?? []) as EventRow[]));
    if (!data || data.length < EVENT_PAGE_SIZE) {
      return rows;
    }
  }
}

async function loadAiInteractionDetails(
  supabase: SupabaseClient,
  ids: string[],
  sessionId: string,
  pseudonymId: string,
) {
  const rows: Array<{
    id: string;
    prompt_text: string | null;
    response_text: string | null;
    response_disposition: string | null;
    model: string;
    edit_delta: Json | null;
  }> = [];

  for (let i = 0; i < ids.length; i += DETAIL_ID_CHUNK_SIZE) {
    const chunk = ids.slice(i, i + DETAIL_ID_CHUNK_SIZE);
    const { data, error } = await supabase
      .from("ai_interactions")
      .select(
        "id, prompt_text, response_text, response_disposition, model, edit_delta",
      )
      .in("id", chunk)
      .eq("session_id", sessionId)
      .eq("pseudonym_id", pseudonymId);
    if (error) {
      throw new Error(
        `Failed to load admin AI interactions: ${error.message}`,
      );
    }
    rows.push(...(data ?? []));
  }

  return rows;
}

async function loadSafetyEventDetails(
  supabase: SupabaseClient,
  ids: string[],
  sessionId: string,
  pseudonymId: string,
) {
  const rows: Array<{
    id: string;
    guardrail_type: string;
    layer: string;
    severity: string;
    trigger_content_encrypted: string | null;
    system_response: string | null;
  }> = [];

  for (let i = 0; i < ids.length; i += DETAIL_ID_CHUNK_SIZE) {
    const chunk = ids.slice(i, i + DETAIL_ID_CHUNK_SIZE);
    const { data, error } = await supabase
      .from("safety_events")
      .select(
        "id, guardrail_type, layer, severity, trigger_content_encrypted, system_response",
      )
      .in("id", chunk)
      .eq("session_id", sessionId)
      .eq("pseudonym_id", pseudonymId);
    if (error) {
      throw new Error(`Failed to load admin safety events: ${error.message}`);
    }
    rows.push(...(data ?? []));
  }

  return rows;
}

function decryptTriggerContent(
  encrypted: string | null,
): { triggerContent: string | null; triggerContentError: string | null } {
  if (!encrypted) {
    return { triggerContent: null, triggerContentError: null };
  }

  try {
    return {
      triggerContent: decryptSafetyContent(encrypted),
      triggerContentError: null,
    };
  } catch {
    return {
      triggerContent: null,
      triggerContentError: "Unable to decrypt safety content.",
    };
  }
}

function isImageModel(model: string): boolean {
  return model.toLowerCase().includes("image");
}

function responseCountKey(row: {
  model: string;
  response_disposition: string | null;
}): AdminResponseCount["key"] {
  if (
    row.response_disposition === "accepted" ||
    row.response_disposition === "edited"
  ) {
    return isImageModel(row.model) ? "successful_image" : "successful_edit";
  }
  if (row.response_disposition === "unsupported") {
    return "request_not_available";
  }
  if (row.response_disposition === "rejected") {
    return isImageModel(row.model) ? "image_rejected" : "other";
  }
  if (row.response_disposition === "rate_limited") {
    return "image_gen_limit_reached";
  }

  return "other";
}

function buildResponseCounts(
  rows: Array<{ model: string; response_disposition: string | null }>,
): AdminResponseCount[] {
  const counts = new Map<AdminResponseCount["key"], number>(
    RESPONSE_COUNT_TEMPLATE.map(({ key }) => [key, 0]),
  );

  for (const row of rows) {
    const key = responseCountKey(row);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  return RESPONSE_COUNT_TEMPLATE.map(({ key, label }) => ({
    key,
    label,
    count: counts.get(key) ?? 0,
  }));
}

export async function getAdminSessionDetail(
  supabase: SupabaseClient,
  sessionId: string,
): Promise<AdminSessionDetail | null> {
  const { data: session, error: sessionError } = await supabase
    .from("sessions")
    .select("id, pseudonym_id, project_id, started_at, ended_at")
    .eq("id", sessionId)
    .maybeSingle();
  if (sessionError) {
    throw new Error(`Failed to load admin session: ${sessionError.message}`);
  }
  if (!session) {
    return null;
  }

  const { data: project, error: projectError } = session.project_id
    ? await supabase
        .from("projects")
        .select("name")
        .eq("id", session.project_id)
        .maybeSingle()
    : { data: null, error: null };
  if (projectError) {
    throw new Error(`Failed to load admin project: ${projectError.message}`);
  }

  const eventRows = await loadAllSessionEvents(supabase, session.id);
  const aiInteractionIds = eventRows
    .filter(
      (event) => event.ref_table === "ai_interactions" && event.ref_id !== null,
    )
    .map((event) => event.ref_id!);
  const safetyEventIds = eventRows
    .filter(
      (event) => event.ref_table === "safety_events" && event.ref_id !== null,
    )
    .map((event) => event.ref_id!);

  const [aiInteractionRows, safetyEventRows] = await Promise.all([
    loadAiInteractionDetails(
      supabase,
      aiInteractionIds,
      session.id,
      session.pseudonym_id,
    ),
    loadSafetyEventDetails(
      supabase,
      safetyEventIds,
      session.id,
      session.pseudonym_id,
    ),
  ]);

  const aiInteractions = new Map(
    aiInteractionRows.map((row) => [row.id, row]),
  );
  const safetyEvents = new Map(
    safetyEventRows.map((row) => [row.id, row]),
  );

  const timeline = eventRows.map((event): AdminTimelineEntry => {
    if (event.ref_table === "ai_interactions" && event.ref_id) {
      const detail = aiInteractions.get(event.ref_id);
      if (detail) {
        return {
          kind: "ai_interaction",
          eventId: event.event_id,
          eventType: event.event_type,
          occurredAt: event.occurred_at,
          payload: event.payload,
          promptText: detail.prompt_text,
          responseText: detail.response_text,
          responseDisposition: detail.response_disposition,
          model: detail.model,
          editDelta: detail.edit_delta,
        };
      }
    }

    if (event.ref_table === "safety_events" && event.ref_id) {
      const detail = safetyEvents.get(event.ref_id);
      if (detail) {
        return {
          kind: "safety_event",
          eventId: event.event_id,
          eventType: event.event_type,
          occurredAt: event.occurred_at,
          payload: event.payload,
          guardrailType: detail.guardrail_type,
          layer: detail.layer,
          severity: detail.severity,
          ...decryptTriggerContent(detail.trigger_content_encrypted),
          systemResponse: detail.system_response,
        };
      }
    }

    return {
      kind: "event",
      eventId: event.event_id,
      eventType: event.event_type,
      occurredAt: event.occurred_at,
      payload: event.payload,
    };
  });

  return {
    id: session.id,
    pseudonymId: session.pseudonym_id,
    projectName: project?.name ?? "Unknown project",
    startedAt: session.started_at,
    endedAt: session.ended_at,
    responseCounts: buildResponseCounts(aiInteractionRows),
    timeline,
  };
}
