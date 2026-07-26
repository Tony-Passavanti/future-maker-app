import { randomUUID } from "node:crypto";

import { afterEach, beforeEach, describe, expect, test } from "vitest";

import { createDefaultGameDocument } from "./defaultDocument";
import { saveGameDocumentForUser } from "./saveDocument";
import type { GameDocument } from "./types";
import { createAdminClient } from "../test/supabaseAdmin";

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
  const email = `version-history-${label}-${randomUUID()}@fms.local`;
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
      genre: "top_down",
      template_id: "new-engine-v1",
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

async function listHistory(input: {
  authUserId: string;
  activeChildId: string;
  projectId: string;
}) {
  const { listGameDocumentVersionsForUser } = await import("./versionHistory");

  return listGameDocumentVersionsForUser(admin, input);
}

function documentWithPlayerSpeed(speed: number): GameDocument {
  const document = createDefaultGameDocument();
  const scene = document.scenes[0];
  const player = scene.entities.find((entity) => entity.id === "player");
  if (!player?.components.playerControl) {
    throw new Error("Default document is missing player control.");
  }

  player.components.playerControl.speed = speed;
  return document;
}

describe("V1 game document version history", () => {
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

  test("lists owned document versions with current markers and deterministic summaries", async () => {
    const rawPrompt = "make a story game about a dragon who lost its fire";
    const firstDocument = documentWithPlayerSpeed(220);
    firstDocument.title = rawPrompt;
    const firstSave = await saveGameDocumentForUser(admin, {
      authUserId: alice.authUserId,
      activeChildId: alice.childProfileId,
      projectId: alice.projectId,
      document: firstDocument,
      expectedVersionId: null,
    });
    if (!firstSave.ok) {
      throw new Error(firstSave.error);
    }

    const secondDocument = documentWithPlayerSpeed(260);
    secondDocument.title = rawPrompt;
    const secondSave = await saveGameDocumentForUser(admin, {
      authUserId: alice.authUserId,
      activeChildId: alice.childProfileId,
      projectId: alice.projectId,
      document: secondDocument,
      expectedVersionId: firstSave.versionId,
    });
    if (!secondSave.ok) {
      throw new Error(secondSave.error);
    }

    const history = await listHistory({
      authUserId: alice.authUserId,
      activeChildId: alice.childProfileId,
      projectId: alice.projectId,
    });

    expect(history).toEqual({
      ok: true,
      versions: [
        expect.objectContaining({
          versionId: secondSave.versionId,
          version: 2,
          title: "Version 2",
          summary: "Changed player speed",
          isCurrent: true,
          createdAt: expect.any(String),
        }),
        expect.objectContaining({
          versionId: firstSave.versionId,
          version: 1,
          title: "Version 1",
          summary: "Created first game",
          isCurrent: false,
          createdAt: expect.any(String),
        }),
      ],
    });
    if (!history.ok) {
      throw new Error(history.error);
    }
    expect(Date.parse(history.versions[0].createdAt)).not.toBeNaN();
    expect(JSON.stringify(history.versions)).not.toContain(rawPrompt);
  });

  test("returns empty history when an owned project has no document", async () => {
    const history = await listHistory({
      authUserId: alice.authUserId,
      activeChildId: alice.childProfileId,
      projectId: alice.projectId,
    });

    expect(history).toEqual({ ok: true, versions: [] });
  });

  test("skips invalid archived versions while keeping the current version visible", async () => {
    const firstSave = await saveGameDocumentForUser(admin, {
      authUserId: alice.authUserId,
      activeChildId: alice.childProfileId,
      projectId: alice.projectId,
      document: documentWithPlayerSpeed(220),
      expectedVersionId: null,
    });
    if (!firstSave.ok) {
      throw new Error(firstSave.error);
    }

    const secondSave = await saveGameDocumentForUser(admin, {
      authUserId: alice.authUserId,
      activeChildId: alice.childProfileId,
      projectId: alice.projectId,
      document: documentWithPlayerSpeed(260),
      expectedVersionId: firstSave.versionId,
    });
    if (!secondSave.ok) {
      throw new Error(secondSave.error);
    }

    const { error: corruptError } = await admin
      .from("game_document_versions")
      .update({ document: { invalid: "archived version" } })
      .eq("id", firstSave.versionId);
    expect(corruptError).toBeNull();

    const history = await listHistory({
      authUserId: alice.authUserId,
      activeChildId: alice.childProfileId,
      projectId: alice.projectId,
    });

    expect(history).toEqual({
      ok: true,
      versions: [
        expect.objectContaining({
          versionId: secondSave.versionId,
          version: 2,
          title: "Version 2",
          summary: "Created first game",
          isCurrent: true,
        }),
      ],
    });
  });

  test("returns an error when the current version is invalid", async () => {
    const firstSave = await saveGameDocumentForUser(admin, {
      authUserId: alice.authUserId,
      activeChildId: alice.childProfileId,
      projectId: alice.projectId,
      document: documentWithPlayerSpeed(220),
      expectedVersionId: null,
    });
    if (!firstSave.ok) {
      throw new Error(firstSave.error);
    }
    const currentSave = await saveGameDocumentForUser(admin, {
      authUserId: alice.authUserId,
      activeChildId: alice.childProfileId,
      projectId: alice.projectId,
      document: documentWithPlayerSpeed(260),
      expectedVersionId: firstSave.versionId,
    });
    if (!currentSave.ok) {
      throw new Error(currentSave.error);
    }

    const { error: corruptError } = await admin
      .from("game_document_versions")
      .update({ document: { invalid: "current version" } })
      .eq("id", currentSave.versionId);
    expect(corruptError).toBeNull();

    const history = await listHistory({
      authUserId: alice.authUserId,
      activeChildId: alice.childProfileId,
      projectId: alice.projectId,
    });

    expect(history).toEqual({
      ok: false,
      error: "Saved game document version is invalid.",
    });
  });

  test("rejects another child's document history", async () => {
    const bobSave = await saveGameDocumentForUser(admin, {
      authUserId: bob.authUserId,
      activeChildId: bob.childProfileId,
      projectId: bob.projectId,
      document: createDefaultGameDocument(),
      expectedVersionId: null,
    });
    if (!bobSave.ok) {
      throw new Error(bobSave.error);
    }

    const history = await listHistory({
      authUserId: alice.authUserId,
      activeChildId: alice.childProfileId,
      projectId: bob.projectId,
    });

    expect(history).toEqual({ ok: false, error: "Project not found." });
  });
});
