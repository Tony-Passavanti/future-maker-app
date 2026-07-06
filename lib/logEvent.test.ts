import { randomUUID } from "node:crypto";

import { createClient } from "@supabase/supabase-js";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { logEvent } from "./logEvent";
import { cleanupChild, seedChild, type SeededChild } from "./test/seed";
import { createAdminClient } from "./test/supabaseAdmin";

const admin = createAdminClient();
const password = "correct-horse-battery-staple";

async function grantScopes(seeded: SeededChild, scopes: string[]) {
  await admin.from("consent_records").insert({
    account_id: seeded.accountId,
    child_profile_id: seeded.childProfileId,
    scopes,
    policy_version: "1.0",
    mechanism: "email_verify",
  });
}

describe("logEvent — basic insert (Slice C1)", () => {
  let seeded: SeededChild;

  beforeEach(async () => {
    seeded = await seedChild(admin);
  });

  afterEach(async () => {
    await admin
      .from("consent_records")
      .delete()
      .eq("child_profile_id", seeded.childProfileId);
    await cleanupChild(admin, seeded);
  });

  it("inserts one events row with pseudonym_id resolved from child_profile_id", async () => {
    const { eventId } = await logEvent(admin, {
      childProfileId: seeded.childProfileId,
      eventType: "session_started",
      payload: { source: "test" },
    });

    const { data, error } = await admin
      .from("events")
      .select("event_id, event_type, pseudonym_id, user_age_bracket, payload")
      .eq("event_id", eventId)
      .single();

    expect(error).toBeNull();
    expect(data).toMatchObject({
      event_id: eventId,
      event_type: "session_started",
      pseudonym_id: seeded.pseudonymId,
      user_age_bracket: seeded.ageBracket,
      payload: { source: "test" },
    });
  });
});

describe("logEvent — consent filter (Slice F1 / C2)", () => {
  let seeded: SeededChild;

  beforeEach(async () => {
    seeded = await seedChild(admin);
  });

  afterEach(async () => {
    await admin
      .from("consent_records")
      .delete()
      .eq("child_profile_id", seeded.childProfileId);
    await cleanupChild(admin, seeded);
  });

  it("populates events.consent_scope with the child's active scopes", async () => {
    await grantScopes(seeded, ["basic_analytics", "ai_logging"]);

    const { eventId } = await logEvent(admin, {
      childProfileId: seeded.childProfileId,
      eventType: "session_started",
      payload: {},
    });

    const { data } = await admin
      .from("events")
      .select("consent_scope")
      .eq("event_id", eventId)
      .single();
    expect(new Set(data?.consent_scope ?? [])).toEqual(
      new Set(["basic_analytics", "ai_logging"]),
    );
  });

  it("preserves prompt_text and response_text when ai_logging is granted", async () => {
    await grantScopes(seeded, ["basic_analytics", "ai_logging"]);

    const { eventId } = await logEvent(admin, {
      childProfileId: seeded.childProfileId,
      eventType: "ai_interaction",
      payload: { prompt_text: "make him jump higher", response_text: "ok" },
    });

    const { data } = await admin
      .from("events")
      .select("payload")
      .eq("event_id", eventId)
      .single();
    expect(data?.payload).toMatchObject({
      prompt_text: "make him jump higher",
      response_text: "ok",
    });
  });

  it("strips prompt_text and response_text when ai_logging is not granted", async () => {
    await grantScopes(seeded, ["basic_analytics"]);

    const { eventId } = await logEvent(admin, {
      childProfileId: seeded.childProfileId,
      eventType: "ai_interaction",
      payload: {
        prompt_text: "make him jump higher",
        response_text: "ok",
        kept: 42,
      },
    });

    const { data } = await admin
      .from("events")
      .select("payload, consent_scope")
      .eq("event_id", eventId)
      .single();
    expect(data?.payload).toEqual({ kept: 42 });
    expect((data?.consent_scope ?? []).includes("ai_logging")).toBe(false);
  });

  it("strips derived planner metadata when ai_logging is not granted", async () => {
    await grantScopes(seeded, ["basic_analytics"]);

    const { eventId } = await logEvent(admin, {
      childProfileId: seeded.childProfileId,
      eventType: "ai_interaction",
      payload: {
        prompt_text: "make a laundry castle game",
        response_text: "I can make a rescue game.",
        starter_planner: {
          status: "plan_returned",
          recommended_game_name_length: 21,
          entity_label_slots: ["player", "questItem"],
        },
        edit_delta: {
          starter_plan: {
            origin: "ai",
            template_id: "pixi-top-down-adventure",
            customization_summary: {
              entity_label_slots: ["player", "questItem"],
            },
          },
        },
        kept: 42,
      },
    });

    const { data } = await admin
      .from("events")
      .select("payload, consent_scope")
      .eq("event_id", eventId)
      .single();
    expect(data?.payload).toEqual({ kept: 42 });
    expect((data?.consent_scope ?? []).includes("ai_logging")).toBe(false);
  });

  it("strips text when there are no consent_records at all (deny by default)", async () => {
    const { eventId } = await logEvent(admin, {
      childProfileId: seeded.childProfileId,
      eventType: "ai_interaction",
      payload: { prompt_text: "x", response_text: "y", kept: 1 },
    });

    const { data } = await admin
      .from("events")
      .select("payload, consent_scope")
      .eq("event_id", eventId)
      .single();
    expect(data?.payload).toEqual({ kept: 1 });
    expect(data?.consent_scope).toEqual([]);
  });

  it("treats an append-only revocation row as removing the scope", async () => {
    await grantScopes(seeded, ["basic_analytics", "ai_logging"]);
    // Append-only model: revocation is a NEW row mentioning the revoked
    // scopes with revoked_at set, not an update on the original grant row.
    await admin.from("consent_records").insert({
      account_id: seeded.accountId,
      child_profile_id: seeded.childProfileId,
      scopes: ["ai_logging"],
      policy_version: "1.0",
      mechanism: "email_verify",
      revoked_at: new Date().toISOString(),
    });

    const { eventId } = await logEvent(admin, {
      childProfileId: seeded.childProfileId,
      eventType: "ai_interaction",
      payload: { prompt_text: "x", response_text: "y", kept: 1 },
    });

    const { data } = await admin
      .from("events")
      .select("payload, consent_scope")
      .eq("event_id", eventId)
      .single();
    expect(data?.payload).toEqual({ kept: 1 });
    expect(new Set(data?.consent_scope ?? [])).toEqual(
      new Set(["basic_analytics"]),
    );
  });

  it("re-granting after revocation reactivates the scope (latest row wins)", async () => {
    await grantScopes(seeded, ["basic_analytics", "ai_logging"]);
    await admin.from("consent_records").insert({
      account_id: seeded.accountId,
      child_profile_id: seeded.childProfileId,
      scopes: ["ai_logging"],
      policy_version: "1.0",
      mechanism: "email_verify",
      revoked_at: new Date().toISOString(),
    });
    // Re-grant: a brand-new grant row, again append-only.
    await grantScopes(seeded, ["ai_logging"]);

    const { eventId } = await logEvent(admin, {
      childProfileId: seeded.childProfileId,
      eventType: "ai_interaction",
      payload: { prompt_text: "back on", response_text: "yep" },
    });

    const { data } = await admin
      .from("events")
      .select("payload, consent_scope")
      .eq("event_id", eventId)
      .single();
    expect(data?.payload).toMatchObject({
      prompt_text: "back on",
      response_text: "yep",
    });
    expect((data?.consent_scope ?? []).includes("ai_logging")).toBe(true);
  });
});

describe("logEvent — ai_interactions detail writes (Slice F2 / C3)", () => {
  let seeded: SeededChild;

  beforeEach(async () => {
    seeded = await seedChild(admin);
  });

  afterEach(async () => {
    await admin
      .from("ai_interactions")
      .delete()
      .eq("pseudonym_id", seeded.pseudonymId);
    await admin
      .from("consent_records")
      .delete()
      .eq("child_profile_id", seeded.childProfileId);
    await cleanupChild(admin, seeded);
  });

  it("writes ai_interactions detail row for ai_interaction events", async () => {
    await grantScopes(seeded, ["basic_analytics", "ai_logging"]);
    const iterationChainId = randomUUID();

    const { eventId } = await logEvent(admin, {
      childProfileId: seeded.childProfileId,
      eventType: "ai_interaction",
      payload: {
        prompt_text: "make the character blue",
        response_text: "I made the character blue.",
        prompt_origin: "free_form",
        model: "claude-sonnet-4-6",
        latency_ms: 321,
        input_tokens: 12,
        output_tokens: 24,
        response_disposition: "accepted",
        edit_delta: { character: { color: "#2563eb" } },
        iteration_chain_id: iterationChainId,
        iteration_index: 2,
        time_to_prompt_ms: 456,
        game_context: { level: 1 },
        safety_flags: [],
      },
    });

    const { data: event } = await admin
      .from("events")
      .select("ref_table, ref_id")
      .eq("event_id", eventId)
      .single();
    const { data: detail } = await admin
      .from("ai_interactions")
      .select(
        "id, pseudonym_id, prompt_text, prompt_origin, response_text, model, latency_ms, input_tokens, output_tokens, response_disposition, edit_delta, iteration_chain_id, iteration_index, time_to_prompt_ms, game_context, safety_flags",
      )
      .eq("id", event!.ref_id!)
      .single();

    expect(event).toMatchObject({
      ref_table: "ai_interactions",
      ref_id: detail?.id,
    });
    expect(detail).toMatchObject({
      pseudonym_id: seeded.pseudonymId,
      prompt_text: "make the character blue",
      prompt_origin: "free_form",
      response_text: "I made the character blue.",
      model: "claude-sonnet-4-6",
      latency_ms: 321,
      input_tokens: 12,
      output_tokens: 24,
      response_disposition: "accepted",
      edit_delta: { character: { color: "#2563eb" } },
      iteration_chain_id: iterationChainId,
      iteration_index: 2,
      time_to_prompt_ms: 456,
      game_context: { level: 1 },
      safety_flags: [],
    });
  });

  it("preserves unsupported response disposition for ai_interaction events", async () => {
    await grantScopes(seeded, ["basic_analytics", "ai_logging"]);

    const { eventId } = await logEvent(admin, {
      childProfileId: seeded.childProfileId,
      eventType: "ai_interaction",
      payload: {
        prompt_text: "add enemies",
        response_text: "Sorry, I can't do that quite yet!",
        prompt_origin: "free_form",
        model: "claude-sonnet-4-6",
        response_disposition: "unsupported",
        edit_delta: null,
      },
    });

    const { data: event } = await admin
      .from("events")
      .select("ref_id")
      .eq("event_id", eventId)
      .single();
    const { data: detail } = await admin
      .from("ai_interactions")
      .select("response_disposition, edit_delta")
      .eq("id", event!.ref_id!)
      .single();

    expect(detail).toEqual({
      response_disposition: "unsupported",
      edit_delta: null,
    });
  });

  it("writes null prompt_text and response_text in ai_interactions when ai_logging is revoked", async () => {
    await grantScopes(seeded, ["basic_analytics", "ai_logging"]);
    await admin.from("consent_records").insert({
      account_id: seeded.accountId,
      child_profile_id: seeded.childProfileId,
      scopes: ["ai_logging"],
      policy_version: "1.0",
      mechanism: "email_verify",
      revoked_at: new Date().toISOString(),
    });

    const { eventId } = await logEvent(admin, {
      childProfileId: seeded.childProfileId,
      eventType: "ai_interaction",
      payload: {
        prompt_text: "secret prompt",
        response_text: "secret response",
        prompt_origin: "free_form",
        model: "claude-sonnet-4-6",
      },
    });

    const { data: event } = await admin
      .from("events")
      .select("ref_id")
      .eq("event_id", eventId)
      .single();
    const { data: detail } = await admin
      .from("ai_interactions")
      .select("prompt_text, response_text")
      .eq("id", event!.ref_id!)
      .single();

    expect(detail).toEqual({
      prompt_text: null,
      response_text: null,
    });
  });

  it("does not persist a dangling event when ai_interactions insert fails", async () => {
    await grantScopes(seeded, ["basic_analytics", "ai_logging"]);
    const marker = `failed-detail-${randomUUID()}`;

    await expect(
      logEvent(admin, {
        childProfileId: seeded.childProfileId,
        eventType: "ai_interaction",
        payload: {
          prompt_text: marker,
          response_text: "should not persist",
          prompt_origin: "free_form",
          model: "claude-sonnet-4-6",
          project_id: randomUUID(),
        },
      }),
    ).rejects.toThrow(/ai_interactions insert failed|log_ai_interaction_event/);

    const { data: danglingEvents } = await admin
      .from("events")
      .select("event_id, ref_table, ref_id, payload")
      .eq("pseudonym_id", seeded.pseudonymId)
      .contains("payload", { prompt_text: marker });
    const { data: detailRows } = await admin
      .from("ai_interactions")
      .select("id")
      .eq("prompt_text", marker);

    expect(danglingEvents).toEqual([]);
    expect(detailRows).toEqual([]);
  });
});

describe("logEvent — JWT round-trip (deferred Day 4 verification)", () => {
  let seeded: SeededChild;
  let email: string;

  beforeEach(async () => {
    email = `f1-jwt-${randomUUID()}@fms.local`;
    const { data: userData, error } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
    if (error || !userData.user) throw new Error(error?.message);
    const authUserId = userData.user.id;

    const { data: account } = await admin
      .from("accounts")
      .insert({ auth_user_id: authUserId, email })
      .select("id")
      .single();
    const { data: child } = await admin
      .from("child_profiles")
      .insert({
        account_id: account!.id,
        display_name: "JWT Kid",
        age_bracket: "10-12",
      })
      .select("id")
      .single();
    const { data: pseudo } = await admin
      .from("user_pseudonyms")
      .insert({ child_profile_id: child!.id })
      .select("pseudonym_id")
      .single();

    // Set active_child_profile_id so the JWT hook injects pseudonym_id on sign-in.
    await admin.auth.admin.updateUserById(authUserId, {
      app_metadata: { active_child_profile_id: child!.id },
    });

    seeded = {
      authUserId,
      accountId: account!.id,
      childProfileId: child!.id,
      pseudonymId: pseudo!.pseudonym_id,
      ageBracket: "10-12",
    };
  });

  afterEach(async () => {
    await admin.from("events").delete().eq("pseudonym_id", seeded.pseudonymId);
    await admin
      .from("consent_records")
      .delete()
      .eq("child_profile_id", seeded.childProfileId);
    await admin
      .from("user_pseudonyms")
      .delete()
      .eq("child_profile_id", seeded.childProfileId);
    await admin.from("child_profiles").delete().eq("id", seeded.childProfileId);
    await admin.from("accounts").delete().eq("id", seeded.accountId);
    await admin.auth.admin.deleteUser(seeded.authUserId);
  });

  it("pseudonym_id in events row matches the parent's JWT claim", async () => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
    const browser = createClient(url, anon, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: signed } = await browser.auth.signInWithPassword({
      email,
      password,
    });
    const accessToken = signed.session!.access_token;
    const claims = JSON.parse(
      Buffer.from(accessToken.split(".")[1], "base64url").toString("utf8"),
    );

    const { eventId } = await logEvent(admin, {
      childProfileId: seeded.childProfileId,
      eventType: "session_started",
      payload: {},
    });
    const { data } = await admin
      .from("events")
      .select("pseudonym_id")
      .eq("event_id", eventId)
      .single();

    expect(data?.pseudonym_id).toBe(claims.pseudonym_id);
    expect(data?.pseudonym_id).toBe(seeded.pseudonymId);
  });
});
