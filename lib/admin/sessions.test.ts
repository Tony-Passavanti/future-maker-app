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
});
