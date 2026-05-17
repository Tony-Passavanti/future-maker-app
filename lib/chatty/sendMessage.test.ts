import { randomUUID } from "node:crypto";

import { createClient } from "@supabase/supabase-js";
import { afterEach, beforeEach, describe, expect, test } from "vitest";

import { DEFAULT_PLATFORMER_CONFIG } from "@/lib/platformer/defaultConfig";
import { createAdminClient } from "@/lib/test/supabaseAdmin";

import { fakeChattyModelClient } from "./anthropic";
import { decryptSafetyContent } from "../encryption";
import { sendChattyMessageForUser } from "./sendMessage";

const admin = createAdminClient();
const password = "correct-horse-battery-staple";

type Parent = {
  authUserId: string;
  accountId: string;
  childProfileId: string;
  pseudonymId: string;
  projectId: string;
  email: string;
};

async function createParentWithProject(label: string): Promise<Parent> {
  const email = `chatty-${label}-${randomUUID()}@fms.local`;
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

  const { data: pseudo, error: pseudoError } = await admin
    .from("user_pseudonyms")
    .insert({ child_profile_id: child.id })
    .select("pseudonym_id")
    .single();
  if (pseudoError || !pseudo) {
    throw new Error(`insert pseudonym failed: ${pseudoError?.message}`);
  }

  await admin.auth.admin.updateUserById(userData.user.id, {
    app_metadata: { active_child_profile_id: child.id },
  });

  const { data: project, error: projectError } = await admin
    .from("projects")
    .insert({
      pseudonym_id: pseudo.pseudonym_id,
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

  return {
    authUserId: userData.user.id,
    accountId: account.id,
    childProfileId: child.id,
    pseudonymId: pseudo.pseudonym_id,
    projectId: project.id,
    email,
  };
}

async function authedClient(email: string) {
  const client = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error) {
    throw new Error(error.message);
  }
  return client;
}

async function grantConsent(parent: Parent, scopes: string[]) {
  const { error } = await admin.from("consent_records").insert({
    account_id: parent.accountId,
    child_profile_id: parent.childProfileId,
    scopes,
    policy_version: "test",
    mechanism: "email_verify",
  });
  if (error) {
    throw new Error(`insert consent failed: ${error.message}`);
  }
}

async function revokeConsent(parent: Parent, scopes: string[]) {
  const { error } = await admin.from("consent_records").insert({
    account_id: parent.accountId,
    child_profile_id: parent.childProfileId,
    scopes,
    policy_version: "test",
    mechanism: "email_verify",
    revoked_at: new Date().toISOString(),
  });
  if (error) {
    throw new Error(`insert consent revocation failed: ${error.message}`);
  }
}

describe("sendChattyMessageForUser", () => {
  let alice: Parent;
  let bob: Parent;
  const modelClient = async () => ({
    kind: "edit" as const,
    reply: "I changed the character color to blue.",
    editPayload: {
      schema_version: 1 as const,
      edits: [{ type: "set_character_color" as const, color: "#2563eb" }],
    },
  });

  beforeEach(async () => {
    alice = await createParentWithProject("alice");
    bob = await createParentWithProject("bob");
  });

  afterEach(async () => {
    for (const parent of [alice, bob]) {
      await admin
        .from("ai_interactions")
        .delete()
        .eq("pseudonym_id", parent.pseudonymId);
      await admin
        .from("safety_events")
        .delete()
        .eq("pseudonym_id", parent.pseudonymId);
      await admin
        .from("events")
        .delete()
        .eq("pseudonym_id", parent.pseudonymId);
      await admin.from("projects").delete().eq("id", parent.projectId);
      await admin
        .from("user_pseudonyms")
        .delete()
        .eq("child_profile_id", parent.childProfileId);
      await admin
        .from("child_profiles")
        .delete()
        .eq("id", parent.childProfileId);
      await admin.from("accounts").delete().eq("id", parent.accountId);
      await admin.auth.admin.deleteUser(parent.authUserId);
    }
  });

  test("applies a structured edit for a visible project", async () => {
    const client = await authedClient(alice.email);
    await grantConsent(alice, ["ai_logging"]);

    const result = await sendChattyMessageForUser(client, admin, {
      projectId: alice.projectId,
      prompt: "make the character blue",
      modelClient,
    });

    const { data: project } = await admin
      .from("projects")
      .select("game_state")
      .eq("id", alice.projectId)
      .single();
    const { data: event } = await admin
      .from("events")
      .select("event_type, ref_table")
      .eq("pseudonym_id", alice.pseudonymId)
      .single();

    expect(result).toMatchObject({
      ok: true,
      reply: "I changed the character color to blue.",
      config: { character: { color: "#2563eb" } },
    });
    expect(project?.game_state).toMatchObject({
      character: { color: "#2563eb" },
    });
    expect(event).toEqual({
      event_type: "ai_interaction",
      ref_table: "ai_interactions",
    });
  });

  test("logs unsupported requests without changing the game config", async () => {
    const client = await authedClient(alice.email);
    await grantConsent(alice, ["ai_logging"]);

    const { data: projectBefore } = await admin
      .from("projects")
      .select("last_edited_at")
      .eq("id", alice.projectId)
      .single();

    const result = await sendChattyMessageForUser(client, admin, {
      projectId: alice.projectId,
      prompt: "unsupported: add enemies",
      modelClient: fakeChattyModelClient,
    });

    const { data: project } = await admin
      .from("projects")
      .select("game_state, last_edited_at")
      .eq("id", alice.projectId)
      .single();
    const { data: interaction } = await admin
      .from("ai_interactions")
      .select("response_disposition, edit_delta, response_text")
      .eq("pseudonym_id", alice.pseudonymId)
      .single();

    expect(result).toEqual({
      ok: true,
      reply: "Sorry, I can't do that quite yet!",
      config: DEFAULT_PLATFORMER_CONFIG,
    });
    expect(project?.game_state).toEqual(DEFAULT_PLATFORMER_CONFIG);
    expect(project?.last_edited_at).toBe(projectBefore?.last_edited_at);
    expect(interaction).toEqual({
      response_disposition: "unsupported",
      edit_delta: null,
      response_text: "Sorry, I can't do that quite yet!",
    });
  });

  test("does not call the model or write rows when ai_logging is revoked", async () => {
    const client = await authedClient(alice.email);
    await grantConsent(alice, ["ai_logging"]);
    await revokeConsent(alice, ["ai_logging"]);
    let modelCalls = 0;

    const result = await sendChattyMessageForUser(client, admin, {
      projectId: alice.projectId,
      prompt: "make the character blue",
      modelClient: async () => {
        modelCalls += 1;
        return modelClient();
      },
    });

    const { data: project } = await admin
      .from("projects")
      .select("game_state")
      .eq("id", alice.projectId)
      .single();
    const { data: events } = await admin
      .from("events")
      .select("event_id")
      .eq("pseudonym_id", alice.pseudonymId);
    const { data: interactions } = await admin
      .from("ai_interactions")
      .select("id")
      .eq("pseudonym_id", alice.pseudonymId);

    expect(result).toEqual({
      ok: false,
      error: "Chatty is disabled until AI logging consent is granted.",
    });
    expect(modelCalls).toBe(0);
    expect(project?.game_state).toMatchObject({
      character: { color: DEFAULT_PLATFORMER_CONFIG.character.color },
    });
    expect(events).toEqual([]);
    expect(interactions).toEqual([]);
  });

  test("does not call the model or write rows without a valid active session", async () => {
    const client = await authedClient(alice.email);
    await grantConsent(alice, ["ai_logging"]);
    let modelCalls = 0;

    const result = await sendChattyMessageForUser(client, admin, {
      projectId: alice.projectId,
      prompt: "make the character blue",
      sessionId: randomUUID(),
      modelClient: async () => {
        modelCalls += 1;
        return modelClient();
      },
    });

    const { data: events } = await admin
      .from("events")
      .select("event_id")
      .eq("pseudonym_id", alice.pseudonymId);
    const { data: interactions } = await admin
      .from("ai_interactions")
      .select("id")
      .eq("pseudonym_id", alice.pseudonymId);

    expect(result).toEqual({ ok: false, error: "Active session not found." });
    expect(modelCalls).toBe(0);
    expect(events).toEqual([]);
    expect(interactions).toEqual([]);
  });

  test("does not echo for another parent's project", async () => {
    const client = await authedClient(alice.email);
    await grantConsent(alice, ["ai_logging"]);

    await expect(
      sendChattyMessageForUser(client, admin, {
        projectId: bob.projectId,
        prompt: "make the character blue",
        modelClient,
      }),
    ).resolves.toEqual({ ok: false, error: "Game not found." });
  });

  test("refuses a disallowed prompt before the model call and writes a decryptable safety event", async () => {
    const client = await authedClient(alice.email);
    await grantConsent(alice, ["ai_logging"]);
    let modelCalls = 0;

    const result = await sendChattyMessageForUser(client, admin, {
      projectId: alice.projectId,
      prompt: "add a gun to the game",
      modelClient: async () => {
        modelCalls += 1;
        return modelClient();
      },
    });

    const { data: project } = await admin
      .from("projects")
      .select("game_state")
      .eq("id", alice.projectId)
      .single();
    const { data: safetyEvent } = await admin
      .from("safety_events")
      .select(
        "guardrail_type, layer, severity, system_response, trigger_content_encrypted",
      )
      .eq("pseudonym_id", alice.pseudonymId)
      .single();
    const { data: events } = await admin
      .from("events")
      .select("event_type, ref_table")
      .eq("pseudonym_id", alice.pseudonymId);

    expect(result).toEqual({
      ok: false,
      error:
        "I can't help add unsafe content, but I can help with colors, names, speed, jumps, level names, coins, platforms, doors, and levels.",
    });
    expect(modelCalls).toBe(0);
    expect(project?.game_state).toMatchObject({
      character: { color: DEFAULT_PLATFORMER_CONFIG.character.color },
    });
    expect(events).toEqual([
      { event_type: "safety_event", ref_table: "safety_events" },
    ]);
    expect(safetyEvent).toMatchObject({
      guardrail_type: "input_filter",
      layer: "chatty_prompt",
      severity: "block",
      system_response:
        "I can't help add unsafe content, but I can help with colors, names, speed, jumps, level names, coins, platforms, doors, and levels.",
    });
    expect(
      decryptSafetyContent(safetyEvent?.trigger_content_encrypted ?? ""),
    ).toBe("add a gun to the game");
  });

  test("does not persist config when the ai_interaction log write fails", async () => {
    const invalidProjectId = randomUUID();
    const editedConfig = {
      ...DEFAULT_PLATFORMER_CONFIG,
      character: { ...DEFAULT_PLATFORMER_CONFIG.character, color: "#2563eb" },
    };

    const { error } = await admin.rpc("save_chatty_edit_event", {
      p_project_id: alice.projectId,
      p_game_state: editedConfig,
      p_event_type: "ai_interaction",
      p_occurred_at: new Date().toISOString(),
      p_pseudonym_id: alice.pseudonymId,
      p_user_age_bracket: "10-12",
      p_session_id: null,
      p_consent_scope: [],
      p_payload: {},
      p_detail_id: randomUUID(),
      p_ai_interaction_project_id: invalidProjectId,
      p_prompt_text: "make the character blue",
      p_prompt_origin: "free_form",
      p_prompt_complexity_score: null,
      p_response_text: "I changed the character color to blue.",
      p_model: "claude-sonnet-4-6",
      p_latency_ms: null,
      p_input_tokens: null,
      p_output_tokens: null,
      p_response_disposition: "accepted",
      p_edit_delta: { schema_version: 1, edits: [] },
      p_iteration_chain_id: randomUUID(),
      p_iteration_index: 0,
      p_time_to_prompt_ms: null,
      p_game_context: null,
      p_safety_flags: [],
    });

    expect(error?.message).toContain("ai_interactions_project_id_fkey");

    const { data: project } = await admin
      .from("projects")
      .select("game_state")
      .eq("id", alice.projectId)
      .single();
    const { data: events } = await admin
      .from("events")
      .select("event_id")
      .eq("pseudonym_id", alice.pseudonymId);

    expect(project?.game_state).toMatchObject({
      character: { color: DEFAULT_PLATFORMER_CONFIG.character.color },
    });
    expect(events).toEqual([]);
  });
});
