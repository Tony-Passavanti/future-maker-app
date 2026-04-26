import { randomUUID } from "node:crypto";

import { afterEach, beforeEach, describe, expect, test } from "vitest";

import { DEFAULT_PLATFORMER_CONFIG } from "./defaultConfig";
import { savePlatformerConfigForUser } from "./saveConfig";
import { createAdminClient } from "../test/supabaseAdmin";

const admin = createAdminClient();
const password = "correct-horse-battery-staple";

type Parent = {
  authUserId: string;
  accountId: string;
  childProfileId: string;
  pseudonymId: string;
  projectId: string;
};

async function createParentWithProject(label: string): Promise<Parent> {
  const email = `day6-${label}-${randomUUID()}@fms.local`;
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
  };
}

describe("savePlatformerConfigForUser", () => {
  let alice: Parent;
  let bob: Parent;

  beforeEach(async () => {
    alice = await createParentWithProject("alice");
    bob = await createParentWithProject("bob");
  });

  afterEach(async () => {
    for (const parent of [alice, bob]) {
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

  test("rejects saves to another child's project", async () => {
    const edited = {
      ...DEFAULT_PLATFORMER_CONFIG,
      levels: [
        {
          ...DEFAULT_PLATFORMER_CONFIG.levels[0],
          name: "Not Bob's Edit",
        },
      ],
    };

    const result = await savePlatformerConfigForUser(admin, {
      authUserId: alice.authUserId,
      activeChildId: alice.childProfileId,
      projectId: bob.projectId,
      config: edited,
    });

    const { data: bobProject } = await admin
      .from("projects")
      .select("game_state")
      .eq("id", bob.projectId)
      .single();

    expect(result).toEqual({ ok: false, error: "Project not found." });
    expect(bobProject?.game_state).toEqual(DEFAULT_PLATFORMER_CONFIG);
  });

  test("persists normalized config without unknown client keys", async () => {
    const edited = structuredClone(DEFAULT_PLATFORMER_CONFIG) as typeof DEFAULT_PLATFORMER_CONFIG & {
      extra?: unknown;
    };
    edited.extra = { giant: "x".repeat(100_000) };
    (
      edited.levels[0] as (typeof edited.levels)[number] & { extra?: unknown }
    ).extra = "ignored";
    edited.levels[0].name = "Crystal Cove";

    const result = await savePlatformerConfigForUser(admin, {
      authUserId: alice.authUserId,
      activeChildId: alice.childProfileId,
      projectId: alice.projectId,
      config: edited,
    });

    const { data: aliceProject } = await admin
      .from("projects")
      .select("game_state")
      .eq("id", alice.projectId)
      .single();

    expect(result).toEqual({ ok: true });
    expect(aliceProject?.game_state).toEqual({
      ...DEFAULT_PLATFORMER_CONFIG,
      levels: [
        { ...DEFAULT_PLATFORMER_CONFIG.levels[0], name: "Crystal Cove" },
        ...DEFAULT_PLATFORMER_CONFIG.levels.slice(1),
      ],
    });
  });
});
