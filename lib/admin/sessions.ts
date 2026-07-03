import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

export type AdminSessionRow = {
  id: string;
  pseudonymId: string;
  projectName: string;
  startedAt: string;
  endedAt: string | null;
  eventCount: number;
  hasSafetyEvent: boolean;
};

export async function listAdminSessions(
  supabase: SupabaseClient,
  { limit = 50 }: { limit?: number } = {},
): Promise<AdminSessionRow[]> {
  const { data: sessions, error: sessionsError } = await supabase
    .from("sessions")
    .select("id, pseudonym_id, project_id, started_at, ended_at")
    .order("started_at", { ascending: false })
    .limit(limit);
  if (sessionsError) {
    throw new Error(`Failed to load admin sessions: ${sessionsError.message}`);
  }
  if (!sessions || sessions.length === 0) {
    return [];
  }

  const projectIds = [
    ...new Set(
      sessions
        .map((session) => session.project_id)
        .filter((projectId): projectId is string => projectId !== null),
    ),
  ];
  const sessionIds = sessions.map((session) => session.id);

  const { data: projects, error: projectsError } =
    projectIds.length > 0
      ? await supabase.from("projects").select("id, name").in("id", projectIds)
      : { data: [], error: null };
  if (projectsError) {
    throw new Error(`Failed to load admin projects: ${projectsError.message}`);
  }

  const eventCountPairs = await Promise.all(
    sessionIds.map(async (sessionId) => {
      const { count, error } = await supabase
        .from("events")
        .select("*", { count: "exact", head: true })
        .eq("session_id", sessionId);
      if (error) {
        throw new Error(`Failed to load admin event count: ${error.message}`);
      }
      return [sessionId, count ?? 0] as const;
    }),
  );
  const { data: safetyEventRows, error: safetyEventsError } = await supabase.rpc(
    "list_admin_safety_session_ids",
    { p_session_ids: sessionIds },
  );
  if (safetyEventsError) {
    throw new Error(
      `Failed to load admin safety event flags: ${safetyEventsError.message}`,
    );
  }

  const projectNames = new Map(
    (projects ?? []).map((project) => [project.id, project.name]),
  );
  const eventCounts = new Map(eventCountPairs);
  const safetyEventSessionIds = new Set(
    ((safetyEventRows ?? []) as Array<{ session_id: string | null }>)
      .map((row) => row.session_id)
      .filter((sessionId): sessionId is string => sessionId !== null),
  );

  return sessions.map((session) => ({
    id: session.id,
    pseudonymId: session.pseudonym_id,
    projectName: projectNames.get(session.project_id) ?? "Unknown project",
    startedAt: session.started_at,
    endedAt: session.ended_at,
    eventCount: eventCounts.get(session.id) ?? 0,
    hasSafetyEvent: safetyEventSessionIds.has(session.id),
  }));
}
