import { randomUUID } from "node:crypto";

import { createClient } from "@supabase/supabase-js";
import { afterEach, beforeEach, describe, expect, test } from "vitest";

import { DEFAULT_PLATFORMER_CONFIG } from "@/lib/platformer/defaultConfig";
import { createAdminClient } from "@/lib/test/supabaseAdmin";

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

describe("sendChattyMessageForUser", () => {
  let alice: Parent;
  let bob: Parent;
  const modelClient = async () => ({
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

  test("does not echo for another parent's project", async () => {
    const client = await authedClient(alice.email);

    await expect(
      sendChattyMessageForUser(client, admin, {
        projectId: bob.projectId,
        prompt: "make the character blue",
        modelClient,
      }),
    ).resolves.toEqual({ ok: false, error: "Game not found." });
  });
});
