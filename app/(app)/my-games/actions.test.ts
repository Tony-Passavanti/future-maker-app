import { randomUUID } from "node:crypto";

import { afterEach, beforeEach, describe, expect, test } from "vitest";

import { decryptSafetyContent } from "@/lib/encryption";
import { createAdminClient } from "@/lib/test/supabaseAdmin";

import {
  createV1ProjectForUser,
  createV1ProjectFromStarterForUser,
} from "./actions";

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
      .from("safety_events")
      .delete()
      .eq("pseudonym_id", parent.pseudonymId);
    await admin.from("events").delete().eq("pseudonym_id", parent.pseudonymId);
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

  test("creates a named V1 project from a supported starter prompt without ai_logging consent", async () => {
    const result = await createV1ProjectFromStarterForUser(admin, {
      authUserId: parent.authUserId,
      activeChildId: parent.childProfileId,
      gameName: "  Teddy Rescue  ",
      starterPrompt: "a fairy adventure where i save a lost teddy",
    });
    expect(result).toEqual({
      ok: true,
      projectId: expect.any(String),
      name: "Teddy Rescue",
    });
    if (!result.ok) {
      throw new Error("Expected supported starter prompt to create a project.");
    }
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

    expect(project).toEqual({
      name: "Teddy Rescue",
      genre: "top_down",
      template_id: "new-engine-v1",
      pseudonym_id: parent.pseudonymId,
    });
    expect(version?.version).toBe(1);
    expect(version?.document).toEqual(
      expect.objectContaining({
        schemaVersion: "game-document-v1",
        title: "Teddy Rescue",
        metadata: expect.objectContaining({
          template: "pixi-top-down-adventure",
        }),
      }),
    );
    expect(JSON.stringify(version?.document)).not.toContain(
      "a fairy adventure where i save a lost teddy",
    );
  });

  test("returns classification without creating a project for constrained starter prompts", async () => {
    const result = await createV1ProjectFromStarterForUser(admin, {
      authUserId: parent.authUserId,
      activeChildId: parent.childProfileId,
      gameName: "Robot Buttons",
      starterPrompt: "make a robot who finds buttons and opens doors",
    });

    expect(result).toEqual({
      ok: false,
      reason: "needs_new_prompt",
      classification: expect.objectContaining({
        supportLevel: "supported_with_constraints",
        primaryCategory: "puzzle-logic",
        templateId: "planned-puzzle-room",
      }),
    });

    const { count } = await admin
      .from("projects")
      .select("*", { count: "exact", head: true })
      .eq("pseudonym_id", parent.pseudonymId);
    expect(count).toBe(0);
  });

  test("logs blocked starter prompts as encrypted safety events without creating a project", async () => {
    const prompt = "make a game with guns and blood";

    const result = await createV1ProjectFromStarterForUser(admin, {
      authUserId: parent.authUserId,
      activeChildId: parent.childProfileId,
      gameName: "Unsafe Arena",
      starterPrompt: prompt,
    });

    expect(result).toEqual({
      ok: false,
      reason: "needs_new_prompt",
      classification: expect.objectContaining({
        supportLevel: "blocked_for_safety",
        safetyDisposition: "blocked_for_safety",
        templateId: "no-template",
      }),
    });

    const { count } = await admin
      .from("projects")
      .select("*", { count: "exact", head: true })
      .eq("pseudonym_id", parent.pseudonymId);
    const { data: safetyEvent } = await admin
      .from("safety_events")
      .select("trigger_content_encrypted, layer, severity")
      .eq("pseudonym_id", parent.pseudonymId)
      .single();
    const { data: event } = await admin
      .from("events")
      .select("event_type, ref_table, session_id, payload")
      .eq("pseudonym_id", parent.pseudonymId)
      .single();

    expect(count).toBe(0);
    expect(event).toEqual({
      event_type: "safety_event",
      ref_table: "safety_events",
      session_id: null,
      payload: {
        starter_prompt: {
          support_level: "blocked_for_safety",
          safety_disposition: "blocked_for_safety",
        },
      },
    });
    expect(safetyEvent).toMatchObject({
      layer: "starter_prompt",
      severity: "block",
    });
    expect(
      decryptSafetyContent(safetyEvent?.trigger_content_encrypted ?? ""),
    ).toBe(prompt);
  });
});
