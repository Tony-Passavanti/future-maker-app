import { randomUUID } from "node:crypto";

import { afterEach, beforeEach, describe, expect, test } from "vitest";

import { createAdminClient } from "@/lib/test/supabaseAdmin";

import { createV1ProjectForUser } from "./actions";

const admin = createAdminClient();
const password = "correct-horse-battery-staple";

type Parent = {
  authUserId: string;
  accountId: string;
  childProfileId: string;
  pseudonymId: string;
};

async function createParentWithChild(): Promise<Parent> {
  const email = `new-engine-create-${randomUUID()}@fms.local`;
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

  return {
    authUserId: userData.user.id,
    accountId: account.id,
    childProfileId: child.id,
    pseudonymId: pseudo.pseudonym_id,
  };
}

describe("create V1 projects", () => {
  let parent: Parent;
  const projectIds: string[] = [];

  beforeEach(async () => {
    parent = await createParentWithChild();
  });

  afterEach(async () => {
    for (const id of projectIds) {
      await admin.from("projects").delete().eq("id", id);
    }
    await admin
      .from("user_pseudonyms")
      .delete()
      .eq("child_profile_id", parent.childProfileId);
    await admin.from("child_profiles").delete().eq("id", parent.childProfileId);
    await admin.from("accounts").delete().eq("id", parent.accountId);
    await admin.auth.admin.deleteUser(parent.authUserId);
  });

  test("creates a V1 engine project for the active child", async () => {
    const result = await createV1ProjectForUser(admin, {
      authUserId: parent.authUserId,
      activeChildId: parent.childProfileId,
    });
    projectIds.push(result.projectId);

    const { data: project } = await admin
      .from("projects")
      .select("name, genre, template_id, pseudonym_id")
      .eq("id", result.projectId)
      .single();
    const { data: documentRoot } = await admin
      .from("game_documents")
      .select("current_version_id")
      .eq("project_id", result.projectId)
      .single();
    const { data: version } = await admin
      .from("game_document_versions")
      .select("version, document")
      .eq("id", documentRoot!.current_version_id)
      .single();

    expect(result.name).toBe("Adventure 1");
    expect(project).toEqual({
      name: "Adventure 1",
      genre: "top_down",
      template_id: "new-engine-v1",
      pseudonym_id: parent.pseudonymId,
    });
    expect(version?.version).toBe(1);
    expect(version?.document).toEqual(
      expect.objectContaining({
        schemaVersion: "game-document-v1",
        title: "Forest Crossing Adventure",
      }),
    );
  });
});
