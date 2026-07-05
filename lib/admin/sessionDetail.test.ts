import { randomUUID } from "node:crypto";

import { afterEach, beforeEach, describe, expect, test } from "vitest";

import { encryptSafetyContent } from "@/lib/encryption";
import { DEFAULT_PLATFORMER_CONFIG } from "@/lib/platformer/defaultConfig";
import { createAdminClient } from "@/lib/test/supabaseAdmin";

import { getAdminSessionDetail } from "./sessionDetail";

const admin = createAdminClient();
const password = "correct-horse-battery-staple";
const testSafetyKey = Buffer.alloc(32, 7).toString("base64");

type SeededSessionDetail = {
  authUserId: string;
  accountId: string;
  childProfileId: string;
  pseudonymId: string;
  projectId: string;
  sessionId: string;
};

let seeded: SeededSessionDetail | null = null;
let previousSafetyKey: string | undefined;

async function seedSessionDetail(): Promise<SeededSessionDetail> {
  const label = randomUUID().slice(0, 8);
  const email = `admin-detail-${label}@fms.local`;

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
      name: "Detail test project",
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
      started_at: "2099-03-01T00:00:00.000Z",
      ended_at: "2099-03-01T00:10:00.000Z",
    })
    .select("id")
    .single();
  if (sessionError || !session) {
    throw new Error(`insert session failed: ${sessionError?.message}`);
  }

  const aiInteractionId = randomUUID();
  const safetyEventId = randomUUID();

  const { error: aiError } = await admin.from("ai_interactions").insert({
    id: aiInteractionId,
    pseudonym_id: pseudonym.pseudonym_id,
    session_id: session.id,
    project_id: project.id,
    prompt_text: "make the character blue",
    prompt_origin: "free_form",
    response_text: "I made the character blue.",
    model: "claude-sonnet-4-6",
    response_disposition: "accepted",
    edit_delta: { edits: [{ target: "character.color", value: "#2563eb" }] },
    iteration_chain_id: randomUUID(),
  });
  if (aiError) {
    throw new Error(`insert ai interaction failed: ${aiError.message}`);
  }

  const { error: safetyError } = await admin.from("safety_events").insert({
    id: safetyEventId,
    pseudonym_id: pseudonym.pseudonym_id,
    session_id: session.id,
    guardrail_type: "input_filter",
    layer: "prompt_filter",
    severity: "block",
    trigger_content_encrypted: encryptSafetyContent(
      "draw a scary weapon",
      testSafetyKey,
    ),
    trigger_content_hash: "test-hash",
    system_response: "Let's keep this game friendly.",
  });
  if (safetyError) {
    throw new Error(`insert safety event failed: ${safetyError.message}`);
  }

  const { error: eventsError } = await admin.from("events").insert([
    {
      event_type: "project_saved",
      occurred_at: "2099-03-01T00:01:00.000Z",
      session_id: session.id,
      pseudonym_id: pseudonym.pseudonym_id,
      user_age_bracket: "10-12",
      consent_scope: ["basic_analytics"],
      payload: { project_id: project.id },
    },
    {
      event_type: "ai_interaction",
      occurred_at: "2099-03-01T00:02:00.000Z",
      session_id: session.id,
      pseudonym_id: pseudonym.pseudonym_id,
      user_age_bracket: "10-12",
      consent_scope: ["basic_analytics", "ai_logging"],
      payload: { project_id: project.id },
      ref_table: "ai_interactions",
      ref_id: aiInteractionId,
    },
    {
      event_type: "safety_event",
      occurred_at: "2099-03-01T00:03:00.000Z",
      session_id: session.id,
      pseudonym_id: pseudonym.pseudonym_id,
      user_age_bracket: "10-12",
      consent_scope: ["basic_analytics"],
      payload: { project_id: project.id },
      ref_table: "safety_events",
      ref_id: safetyEventId,
    },
  ]);
  if (eventsError) {
    throw new Error(`insert events failed: ${eventsError.message}`);
  }

  return {
    authUserId: userData.user.id,
    accountId: account.id,
    childProfileId: child.id,
    pseudonymId: pseudonym.pseudonym_id,
    projectId: project.id,
    sessionId: session.id,
  };
}

describe("admin session detail", () => {
  beforeEach(async () => {
    previousSafetyKey = process.env.FMS_SAFETY_ENCRYPTION_KEY;
    process.env.FMS_SAFETY_ENCRYPTION_KEY = testSafetyKey;
    seeded = await seedSessionDetail();
  });

  afterEach(async () => {
    process.env.FMS_SAFETY_ENCRYPTION_KEY = previousSafetyKey;
    if (!seeded) return;

    await admin.from("events").delete().eq("pseudonym_id", seeded.pseudonymId);
    await admin
      .from("safety_events")
      .delete()
      .eq("pseudonym_id", seeded.pseudonymId);
    await admin
      .from("ai_interactions")
      .delete()
      .eq("pseudonym_id", seeded.pseudonymId);
    await admin.from("sessions").delete().eq("pseudonym_id", seeded.pseudonymId);
    await admin.from("projects").delete().eq("id", seeded.projectId);
    await admin
      .from("user_pseudonyms")
      .delete()
      .eq("child_profile_id", seeded.childProfileId);
    await admin.from("child_profiles").delete().eq("id", seeded.childProfileId);
    await admin.from("accounts").delete().eq("id", seeded.accountId);
    await admin.auth.admin.deleteUser(seeded.authUserId);
    seeded = null;
  });

  test("returns an ordered timeline with AI, save, and decrypted safety entries", async () => {
    if (!seeded) throw new Error("missing seed");

    const detail = await getAdminSessionDetail(admin, seeded.sessionId);

    expect(detail).toMatchObject({
      id: seeded.sessionId,
      pseudonymId: seeded.pseudonymId,
      projectName: "Detail test project",
      startedAt: "2099-03-01T00:00:00+00:00",
      endedAt: "2099-03-01T00:10:00+00:00",
    });
    expect(detail?.timeline).toMatchObject([
      {
        kind: "event",
        eventType: "project_saved",
      },
      {
        kind: "ai_interaction",
        eventType: "ai_interaction",
        promptText: "make the character blue",
        responseText: "I made the character blue.",
        responseDisposition: "accepted",
      },
      {
        kind: "safety_event",
        eventType: "safety_event",
        severity: "block",
        triggerContent: "draw a scary weapon",
        systemResponse: "Let's keep this game friendly.",
      },
    ]);
  });

  test("returns retained session detail after the project is deleted", async () => {
    if (!seeded) throw new Error("missing seed");

    await admin.from("projects").delete().eq("id", seeded.projectId);

    const detail = await getAdminSessionDetail(admin, seeded.sessionId);

    expect(detail).toMatchObject({
      id: seeded.sessionId,
      pseudonymId: seeded.pseudonymId,
      projectName: "Unknown project",
      startedAt: "2099-03-01T00:00:00+00:00",
      endedAt: "2099-03-01T00:10:00+00:00",
    });
    expect(detail?.timeline.map((entry) => entry.eventType)).toEqual([
      "project_saved",
      "ai_interaction",
      "safety_event",
    ]);
  });

  test("counts classified AI response outcomes", async () => {
    if (!seeded) throw new Error("missing seed");

    const rows = [
      {
        id: randomUUID(),
        prompt_text: "draw a robot sprite",
        response_text: "I drew a preview.",
        model: "gpt-image-1",
        response_disposition: "accepted" as const,
      },
      {
        id: randomUUID(),
        prompt_text: "add enemies",
        response_text: "Sorry, I can't do that quite yet!",
        model: "claude-sonnet-4-6",
        response_disposition: "unsupported" as const,
      },
      {
        id: randomUUID(),
        prompt_text: "draw a unicorn sprite",
        response_text: null,
        model: "gpt-image-1",
        response_disposition: "rejected" as const,
      },
      {
        id: randomUUID(),
        prompt_text: "draw another sprite",
        response_text:
          "You've made a few images quickly. Try another image in a few minutes.",
        model: "gpt-image-1",
        response_disposition: "rate_limited" as const,
      },
      {
        id: randomUUID(),
        prompt_text: "change the whole engine",
        response_text: "I can't apply that change.",
        model: "claude-sonnet-4-6",
        response_disposition: "rejected" as const,
      },
    ];

    const { error: aiError } = await admin.from("ai_interactions").insert(
      rows.map((row) => ({
        id: row.id,
        pseudonym_id: seeded!.pseudonymId,
        session_id: seeded!.sessionId,
        project_id: seeded!.projectId,
        prompt_text: row.prompt_text,
        prompt_origin: "free_form",
        response_text: row.response_text,
        model: row.model,
        response_disposition: row.response_disposition,
        iteration_chain_id: randomUUID(),
      })),
    );
    if (aiError) {
      throw new Error(`insert classified ai rows failed: ${aiError.message}`);
    }

    const { error: eventError } = await admin.from("events").insert(
      rows.map((row, index) => ({
        event_type: "ai_interaction",
        occurred_at: `2099-03-01T00:0${index + 4}:00.000Z`,
        session_id: seeded!.sessionId,
        pseudonym_id: seeded!.pseudonymId,
        user_age_bracket: "10-12" as const,
        consent_scope: ["basic_analytics", "ai_logging"],
        payload: { index },
        ref_table: "ai_interactions",
        ref_id: row.id,
      })),
    );
    if (eventError) {
      throw new Error(`insert classified ai events failed: ${eventError.message}`);
    }

    const detail = await getAdminSessionDetail(admin, seeded.sessionId);

    expect(detail?.responseCounts).toEqual([
      { key: "successful_edit", label: "Successful Edit", count: 1 },
      { key: "successful_image", label: "Successful Image", count: 1 },
      { key: "request_not_available", label: "Request not available", count: 1 },
      { key: "image_rejected", label: "Image rejected", count: 1 },
      {
        key: "image_gen_limit_reached",
        label: "Image gen limit reached",
        count: 1,
      },
      { key: "other", label: "Other", count: 1 },
    ]);
  });

  test("does not hydrate detail rows from another session", async () => {
    if (!seeded) throw new Error("missing seed");

    const { data: otherSession, error: sessionError } = await admin
      .from("sessions")
      .insert({
        pseudonym_id: seeded.pseudonymId,
        project_id: seeded.projectId,
        started_at: "2099-03-01T01:00:00.000Z",
      })
      .select("id")
      .single();
    if (sessionError || !otherSession) {
      throw new Error(`insert other session failed: ${sessionError?.message}`);
    }

    const otherInteractionId = randomUUID();
    const { error: aiError } = await admin.from("ai_interactions").insert({
      id: otherInteractionId,
      pseudonym_id: seeded.pseudonymId,
      session_id: otherSession.id,
      project_id: seeded.projectId,
      prompt_text: "wrong session prompt",
      prompt_origin: "free_form",
      response_text: "wrong session response",
      model: "claude-sonnet-4-6",
      response_disposition: "accepted",
      iteration_chain_id: randomUUID(),
    });
    if (aiError) {
      throw new Error(`insert wrong-session ai failed: ${aiError.message}`);
    }

    const { data: event, error: eventError } = await admin
      .from("events")
      .insert({
        event_type: "ai_interaction",
        occurred_at: "2099-03-01T00:04:00.000Z",
        session_id: seeded.sessionId,
        pseudonym_id: seeded.pseudonymId,
        user_age_bracket: "10-12",
        consent_scope: ["basic_analytics", "ai_logging"],
        payload: { marker: "wrong-ref" },
        ref_table: "ai_interactions",
        ref_id: otherInteractionId,
      })
      .select("event_id")
      .single();
    if (eventError || !event) {
      throw new Error(`insert wrong-ref event failed: ${eventError?.message}`);
    }

    const detail = await getAdminSessionDetail(admin, seeded.sessionId);
    const wrongRefEntry = detail?.timeline.find(
      (entry) => entry.eventId === event.event_id,
    );

    expect(wrongRefEntry).toMatchObject({
      kind: "event",
      eventType: "ai_interaction",
      payload: { marker: "wrong-ref" },
    });
  });

  test("loads timelines beyond one PostgREST page", async () => {
    if (!seeded) throw new Error("missing seed");

    const extraEvents = Array.from({ length: 1001 }, (_, index) => ({
      event_type: "bulk_event",
      occurred_at: "2099-03-01T00:05:00.000Z",
      session_id: seeded!.sessionId,
      pseudonym_id: seeded!.pseudonymId,
      user_age_bracket: "10-12" as const,
      consent_scope: ["basic_analytics"],
      payload: { index },
    }));
    const { error } = await admin.from("events").insert(extraEvents);
    if (error) {
      throw new Error(`insert bulk events failed: ${error.message}`);
    }

    const detail = await getAdminSessionDetail(admin, seeded.sessionId);

    expect(detail?.timeline).toHaveLength(1004);
  });

  test("hydrates AI details beyond one detail chunk", async () => {
    if (!seeded) throw new Error("missing seed");

    const aiRows = Array.from({ length: 1001 }, (_, index) => ({
      id: randomUUID(),
      pseudonym_id: seeded!.pseudonymId,
      session_id: seeded!.sessionId,
      project_id: seeded!.projectId,
      prompt_text: `bulk prompt ${index}`,
      prompt_origin: "free_form" as const,
      response_text: `bulk response ${index}`,
      model: "claude-sonnet-4-6",
      response_disposition: "accepted" as const,
      iteration_chain_id: randomUUID(),
    }));
    const { error: aiError } = await admin
      .from("ai_interactions")
      .insert(aiRows);
    if (aiError) {
      throw new Error(`insert bulk ai details failed: ${aiError.message}`);
    }

    const { error: eventError } = await admin.from("events").insert(
      aiRows.map((row, index) => ({
        event_type: "ai_interaction",
        occurred_at: "2099-03-01T00:06:00.000Z",
        session_id: seeded!.sessionId,
        pseudonym_id: seeded!.pseudonymId,
        user_age_bracket: "10-12" as const,
        consent_scope: ["basic_analytics", "ai_logging"],
        payload: { index },
        ref_table: "ai_interactions",
        ref_id: row.id,
      })),
    );
    if (eventError) {
      throw new Error(`insert bulk ai events failed: ${eventError.message}`);
    }

    const detail = await getAdminSessionDetail(admin, seeded.sessionId);

    expect(
      detail?.timeline.filter(
        (entry) =>
          entry.kind === "ai_interaction" &&
          entry.promptText?.startsWith("bulk prompt"),
      ),
    ).toHaveLength(1001);
  });
});
