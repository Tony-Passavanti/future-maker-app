import { randomUUID } from "node:crypto";

import { afterEach, describe, expect, test } from "vitest";

import { encryptSafetyContent, hashSafetyContent } from "@/lib/encryption";
import { DEFAULT_PLATFORMER_CONFIG } from "@/lib/platformer/defaultConfig";
import { createAdminClient } from "@/lib/test/supabaseAdmin";

import { listAdminSessions } from "./sessions";

const admin = createAdminClient();
const password = "correct-horse-battery-staple";

type SeededSession = {
  authUserId: string;
  accountId: string;
  childProfileId: string;
  pseudonymId: string;
  projectId: string;
  sessionId: string;
};

const seeded: SeededSession[] = [];

type FakeQueryResult = {
  data?: Array<Record<string, unknown>> | null;
  error: null;
  count?: number | null;
};

class FakeAdminSessionsQuery {
  selectColumns: string | null = null;
  selectOptions: { count?: string; head?: boolean } | null = null;
  equals: Array<{ column: string; value: unknown }> = [];
  inFilters: Array<{ column: string; values: unknown[] }> = [];

  constructor(
    private readonly owner: FakeAdminSessionsSupabase,
    readonly table: string,
  ) {}

  select(
    columns: string,
    options?: { count?: string; head?: boolean },
  ): FakeAdminSessionsQuery {
    this.selectColumns = columns;
    this.selectOptions = options ?? null;
    return this;
  }

  order(): FakeAdminSessionsQuery {
    return this;
  }

  limit(): FakeAdminSessionsQuery {
    return this;
  }

  eq(column: string, value: unknown): FakeAdminSessionsQuery {
    this.equals.push({ column, value });
    return this;
  }

  in(column: string, values: unknown[]): FakeAdminSessionsQuery {
    this.inFilters.push({ column, values });
    return this;
  }

  then<TResult1 = FakeQueryResult, TResult2 = never>(
    onfulfilled?:
      | ((value: FakeQueryResult) => TResult1 | PromiseLike<TResult1>)
      | null,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
  ): Promise<TResult1 | TResult2> {
    return Promise.resolve(this.owner.execute(this)).then(
      onfulfilled,
      onrejected,
    );
  }
}

class FakeAdminSessionsSupabase {
  readonly queries: FakeAdminSessionsQuery[] = [];
  readonly rpcCalls: Array<{ functionName: string; args: unknown }> = [];

  from(table: string): FakeAdminSessionsQuery {
    const query = new FakeAdminSessionsQuery(this, table);
    this.queries.push(query);
    return query;
  }

  async rpc(functionName: string, args: unknown): Promise<FakeQueryResult> {
    this.rpcCalls.push({ functionName, args });

    if (functionName === "list_admin_safety_session_ids") {
      return { data: [{ session_id: "session-with-safety" }], error: null };
    }

    return { data: [], error: null };
  }

  execute(query: FakeAdminSessionsQuery): FakeQueryResult {
    if (query.table === "sessions") {
      return {
        data: [
          {
            id: "session-with-safety",
            pseudonym_id: "pseudo-1",
            project_id: "project-1",
            started_at: "2099-01-01T00:00:00+00:00",
            ended_at: null,
          },
          {
            id: "session-without-safety",
            pseudonym_id: "pseudo-2",
            project_id: "project-2",
            started_at: "2098-01-01T00:00:00+00:00",
            ended_at: null,
          },
        ],
        error: null,
      };
    }

    if (query.table === "projects") {
      return {
        data: [
          { id: "project-1", name: "Safety project" },
          { id: "project-2", name: "Calm project" },
        ],
        error: null,
      };
    }

    if (query.table === "events" && query.selectOptions?.head) {
      const sessionId = query.equals.find(
        (filter) => filter.column === "session_id",
      )?.value;
      const refTable = query.equals.find(
        (filter) => filter.column === "ref_table",
      )?.value;
      if (refTable === "safety_events") {
        return {
          count: sessionId === "session-with-safety" ? 1 : 0,
          error: null,
        };
      }

      return { count: sessionId === "session-with-safety" ? 2 : 1, error: null };
    }

    if (
      query.table === "events" &&
      query.selectColumns === "session_id" &&
      query.inFilters.some((filter) => filter.column === "session_id") &&
      query.equals.some(
        (filter) =>
          filter.column === "ref_table" && filter.value === "safety_events",
      )
    ) {
      return { data: [{ session_id: "session-with-safety" }], error: null };
    }

    return { data: [], error: null };
  }

  get perSessionSafetyCountQueries(): number {
    return this.queries.filter(
      (query) =>
        query.table === "events" &&
        query.selectOptions?.head === true &&
        query.equals.some(
          (filter) =>
            filter.column === "ref_table" && filter.value === "safety_events",
        ),
    ).length;
  }

  get rawSafetyPresenceQueries(): number {
    return this.queries.filter(
      (query) =>
        query.table === "events" &&
        query.selectColumns === "session_id" &&
        query.inFilters.some((filter) => filter.column === "session_id") &&
        query.equals.some(
          (filter) =>
            filter.column === "ref_table" && filter.value === "safety_events",
        ),
    ).length;
  }

  get distinctSafetySessionIdRpcCalls(): number {
    return this.rpcCalls.filter(
      (call) => call.functionName === "list_admin_safety_session_ids",
    ).length;
  }
}

async function seedSession({
  label,
  startedAt,
  endedAt = null,
  eventCount,
}: {
  label: string;
  startedAt: string;
  endedAt?: string | null;
  eventCount: number;
}): Promise<SeededSession> {
  const email = `admin-session-${label}-${randomUUID()}@fms.local`;
  const { data: userData, error: userError } =
    await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
  if (userError || !userData.user) {
    throw new Error(`createUser failed: ${userError?.message}`);
  }

  const { data: account, error: accountError } = await admin
    .from("accounts")
    .insert({ auth_user_id: userData.user.id, email })
    .select("id")
    .single();
  if (accountError || !account) {
    throw new Error(`insert account failed: ${accountError?.message}`);
  }

  const { data: child, error: childError } = await admin
    .from("child_profiles")
    .insert({
      account_id: account.id,
      display_name: "Ada",
      age_bracket: "10-12",
      birth_year: 2014,
    })
    .select("id")
    .single();
  if (childError || !child) {
    throw new Error(`insert child failed: ${childError?.message}`);
  }

  const { data: pseudonym, error: pseudonymError } = await admin
    .from("user_pseudonyms")
    .insert({ child_profile_id: child.id })
    .select("pseudonym_id")
    .single();
  if (pseudonymError || !pseudonym) {
    throw new Error(`insert pseudonym failed: ${pseudonymError?.message}`);
  }

  const { data: project, error: projectError } = await admin
    .from("projects")
    .insert({
      pseudonym_id: pseudonym.pseudonym_id,
      name: `${label} project`,
      genre: "platformer",
      template_id: "platformer-v1",
      game_state: DEFAULT_PLATFORMER_CONFIG,
    })
    .select("id")
    .single();
  if (projectError || !project) {
    throw new Error(`insert project failed: ${projectError?.message}`);
  }

  const { data: session, error: sessionError } = await admin
    .from("sessions")
    .insert({
      pseudonym_id: pseudonym.pseudonym_id,
      project_id: project.id,
      started_at: startedAt,
      ended_at: endedAt,
    })
    .select("id")
    .single();
  if (sessionError || !session) {
    throw new Error(`insert session failed: ${sessionError?.message}`);
  }

  if (eventCount > 0) {
    const events = Array.from({ length: eventCount }, (_, index) => ({
      event_type: "admin_test_event",
      occurred_at: startedAt,
      session_id: session.id,
      pseudonym_id: pseudonym.pseudonym_id,
      user_age_bracket: "10-12" as const,
      consent_scope: ["basic_analytics"],
      payload: { index },
    }));
    const { error: eventError } = await admin.from("events").insert(events);
    if (eventError) {
      throw new Error(`insert events failed: ${eventError.message}`);
    }
  }

  const seededSession = {
    authUserId: userData.user.id,
    accountId: account.id,
    childProfileId: child.id,
    pseudonymId: pseudonym.pseudonym_id,
    projectId: project.id,
    sessionId: session.id,
  };
  seeded.push(seededSession);
  return seededSession;
}

describe("admin session list", () => {
  afterEach(async () => {
    for (const row of seeded.splice(0).reverse()) {
      await admin
        .from("safety_events")
        .delete()
        .eq("pseudonym_id", row.pseudonymId);
      await admin.from("events").delete().eq("session_id", row.sessionId);
      await admin.from("sessions").delete().eq("id", row.sessionId);
      await admin.from("projects").delete().eq("id", row.projectId);
      await admin
        .from("user_pseudonyms")
        .delete()
        .eq("child_profile_id", row.childProfileId);
      await admin.from("child_profiles").delete().eq("id", row.childProfileId);
      await admin.from("accounts").delete().eq("id", row.accountId);
      await admin.auth.admin.deleteUser(row.authUserId);
    }
  });

  test("lists recent sessions with project name and event count", async () => {
    const older = await seedSession({
      label: "older",
      startedAt: "2098-01-01T00:00:00.000Z",
      endedAt: "2098-01-01T00:03:00.000Z",
      eventCount: 1,
    });
    const newer = await seedSession({
      label: "newer",
      startedAt: "2099-01-01T00:00:00.000Z",
      eventCount: 2,
    });

    const sessions = (await listAdminSessions(admin, { limit: 20 })).filter(
      (session) =>
        session.id === newer.sessionId || session.id === older.sessionId,
    );

    expect(sessions).toEqual([
      {
        id: newer.sessionId,
        pseudonymId: newer.pseudonymId,
        projectName: "newer project",
        startedAt: "2099-01-01T00:00:00+00:00",
        endedAt: null,
        eventCount: 2,
        hasSafetyEvent: false,
      },
      {
        id: older.sessionId,
        pseudonymId: older.pseudonymId,
        projectName: "older project",
        startedAt: "2098-01-01T00:00:00+00:00",
        endedAt: "2098-01-01T00:03:00+00:00",
        eventCount: 1,
        hasSafetyEvent: false,
      },
    ]);
  });

  test("lists retained sessions after their project is deleted", async () => {
    const retained = await seedSession({
      label: "deleted-project",
      startedAt: "2099-02-01T00:00:00.000Z",
      eventCount: 1,
    });

    await admin.from("projects").delete().eq("id", retained.projectId);

    const sessions = (await listAdminSessions(admin, { limit: 20 })).filter(
      (session) => session.id === retained.sessionId,
    );

    expect(sessions).toEqual([
      {
        id: retained.sessionId,
        pseudonymId: retained.pseudonymId,
        projectName: "Unknown project",
        startedAt: "2099-02-01T00:00:00+00:00",
        endedAt: null,
        eventCount: 1,
        hasSafetyEvent: false,
      },
    ]);
  });

  test("flags sessions that have safety events", async () => {
    const calm = await seedSession({
      label: "calm",
      startedAt: "2098-01-01T00:00:00.000Z",
      eventCount: 1,
    });
    const flagged = await seedSession({
      label: "flagged",
      startedAt: "2099-01-01T00:00:00.000Z",
      eventCount: 1,
    });
    const detailId = randomUUID();
    const triggerContent = "blocked prompt";

    const { error } = await admin.rpc("log_safety_event", {
      p_event_type: "safety_event",
      p_occurred_at: "2099-01-01T00:00:01.000Z",
      p_pseudonym_id: flagged.pseudonymId,
      p_user_age_bracket: "10-12",
      p_session_id: flagged.sessionId,
      p_consent_scope: ["basic_analytics"],
      p_payload: { trigger_content_hash: hashSafetyContent(triggerContent) },
      p_detail_id: detailId,
      p_guardrail_type: "input_filter",
      p_layer: "chatty_prompt",
      p_severity: "block",
      p_trigger_content_encrypted: encryptSafetyContent(triggerContent),
      p_trigger_content_hash: hashSafetyContent(triggerContent),
      p_system_response: "I can't help with that.",
      p_child_next_action: "unknown",
      p_false_positive_flag: false,
    });
    if (error) {
      throw new Error(`log_safety_event failed: ${error.message}`);
    }

    const sessions = (await listAdminSessions(admin, { limit: 20 })).filter(
      (session) =>
        session.id === flagged.sessionId || session.id === calm.sessionId,
    );

    expect(sessions).toEqual([
      expect.objectContaining({
        id: flagged.sessionId,
        eventCount: 2,
        hasSafetyEvent: true,
      }),
      expect.objectContaining({
        id: calm.sessionId,
        eventCount: 1,
        hasSafetyEvent: false,
      }),
    ]);
  });

  test("loads safety event flags with one distinct-session query", async () => {
    const fakeSupabase = new FakeAdminSessionsSupabase();

    const sessions = await listAdminSessions(
      fakeSupabase as unknown as Parameters<typeof listAdminSessions>[0],
      { limit: 20 },
    );

    expect(fakeSupabase.perSessionSafetyCountQueries).toBe(0);
    expect(fakeSupabase.rawSafetyPresenceQueries).toBe(0);
    expect(fakeSupabase.distinctSafetySessionIdRpcCalls).toBe(1);
    expect(sessions).toEqual([
      expect.objectContaining({
        id: "session-with-safety",
        hasSafetyEvent: true,
      }),
      expect.objectContaining({
        id: "session-without-safety",
        hasSafetyEvent: false,
      }),
    ]);
  });
});
