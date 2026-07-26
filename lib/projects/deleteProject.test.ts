import { randomUUID } from "node:crypto";

import { afterEach, beforeEach, describe, expect, test } from "vitest";

import { createDefaultGameDocument } from "@/lib/game-engine/defaultDocument";
import { saveGameDocumentForUser } from "@/lib/game-engine/saveDocument";
import { createAdminClient } from "@/lib/test/supabaseAdmin";

import { deleteProjectForUser } from "./deleteProject";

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
  const email = `delete-project-${label}-${randomUUID()}@fms.local`;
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
  };
}

describe("deleteProjectForUser", () => {
  let alice: Parent;
  let bob: Parent;

  beforeEach(async () => {
    alice = await createParentWithProject("alice");
    bob = await createParentWithProject("bob");
  });

  afterEach(async () => {
    for (const parent of [alice, bob]) {
      await admin.from("events").delete().eq("pseudonym_id", parent.pseudonymId);
      await admin
        .from("sessions")
        .delete()
        .eq("pseudonym_id", parent.pseudonymId);
      await admin
        .from("projects")
        .delete()
        .eq("pseudonym_id", parent.pseudonymId);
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

  test(
    "deletes the active child's project and its V1 document",
    async () => {
      const saveResult = await saveGameDocumentForUser(admin, {
        authUserId: alice.authUserId,
        activeChildId: alice.childProfileId,
        projectId: alice.projectId,
        document: createDefaultGameDocument(),
        expectedVersionId: null,
      });
      if (!saveResult.ok) {
        throw new Error(saveResult.error);
      }
      const imageBytes = Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p9sAAAAASUVORK5CYII=",
        "base64",
      );
      const publicAssetPaths = Array.from(
        { length: 101 },
        (_, index) => `projects/${alice.projectId}/asset-${index}.png`,
      );
      const previewAssetPath = `previews/${alice.projectId}/preview.png`;
      for (const publicAssetPath of publicAssetPaths) {
        const { error: publicUploadError } = await admin.storage
          .from("game-assets")
          .upload(publicAssetPath, imageBytes, {
            contentType: "image/png",
            upsert: false,
          });
        if (publicUploadError) {
          throw new Error(`public upload failed: ${publicUploadError.message}`);
        }
      }
      const { error: previewUploadError } = await admin.storage
        .from("image-previews")
        .upload(previewAssetPath, imageBytes, {
          contentType: "image/png",
          upsert: false,
        });
      if (previewUploadError) {
        throw new Error(`preview upload failed: ${previewUploadError.message}`);
      }

      const result = await deleteProjectForUser(admin, {
        authUserId: alice.authUserId,
        activeChildId: alice.childProfileId,
        projectId: alice.projectId,
      });

      const { data: project } = await admin
        .from("projects")
        .select("id")
        .eq("id", alice.projectId)
        .maybeSingle();
      const { data: documentRoot } = await admin
        .from("game_documents")
        .select("id")
        .eq("project_id", alice.projectId);
      const { data: versions } = await admin
        .from("game_document_versions")
        .select("id")
        .eq("game_document_id", saveResult.gameDocumentId);
      const { data: publicAssets } = await admin.storage
        .from("game-assets")
        .list(`projects/${alice.projectId}`);
      const { data: previewAssets } = await admin.storage
        .from("image-previews")
        .list(`previews/${alice.projectId}`);

      expect(result).toEqual({ ok: true });
      expect(project).toBeNull();
      expect(documentRoot).toEqual([]);
      expect(versions).toEqual([]);
      expect(publicAssets).toEqual([]);
      expect(previewAssets).toEqual([]);
    },
    30_000,
  );

  test("preserves session history when deleting a project", async () => {
    const { data: session, error: sessionError } = await admin
      .from("sessions")
      .insert({
        pseudonym_id: alice.pseudonymId,
        project_id: alice.projectId,
        started_at: "2026-07-03T12:00:00.000Z",
        ended_at: "2026-07-03T12:05:00.000Z",
      })
      .select("id")
      .single();
    if (sessionError || !session) {
      throw new Error(`insert session failed: ${sessionError?.message}`);
    }
    const { data: event, error: eventError } = await admin
      .from("events")
      .insert({
        event_type: "play_started",
        occurred_at: "2026-07-03T12:01:00.000Z",
        session_id: session.id,
        pseudonym_id: alice.pseudonymId,
        user_age_bracket: "10-12",
        consent_scope: ["basic_analytics"],
        payload: { project_id: alice.projectId },
      })
      .select("event_id")
      .single();
    if (eventError || !event) {
      throw new Error(`insert event failed: ${eventError?.message}`);
    }

    const result = await deleteProjectForUser(admin, {
      authUserId: alice.authUserId,
      activeChildId: alice.childProfileId,
      projectId: alice.projectId,
    });

    const { data: retainedSession } = await admin
      .from("sessions")
      .select("id, project_id")
      .eq("id", session.id)
      .maybeSingle();
    const { data: retainedEvent } = await admin
      .from("events")
      .select("event_id, session_id")
      .eq("event_id", event.event_id)
      .maybeSingle();

    expect(result).toEqual({ ok: true });
    expect(retainedSession).toEqual({
      id: session.id,
      project_id: null,
    });
    expect(retainedEvent).toEqual({
      event_id: event.event_id,
      session_id: session.id,
    });
  });

  test("preserves image generation request rate-limit rows when deleting a project", async () => {
    for (let index = 0; index < 5; index++) {
      const { data: reserved, error: reserveError } = await admin.rpc(
        "reserve_image_generation_request",
        {
          p_pseudonym_id: alice.pseudonymId,
          p_project_id: alice.projectId,
          p_limit: 5,
          p_window: "15 minutes",
        },
      );
      if (reserveError) {
        throw new Error(`reserve image request failed: ${reserveError.message}`);
      }
      expect(reserved).toBe(true);
    }

    const result = await deleteProjectForUser(admin, {
      authUserId: alice.authUserId,
      activeChildId: alice.childProfileId,
      projectId: alice.projectId,
    });
    const { data: replacementProject, error: replacementError } = await admin
      .from("projects")
      .insert({
        pseudonym_id: alice.pseudonymId,
        name: "replacement project",
        genre: "top_down",
        template_id: "new-engine-v1",
      })
      .select("id")
      .single();
    if (replacementError || !replacementProject) {
      throw new Error(`insert replacement project failed: ${replacementError?.message}`);
    }

    const { data: allowedAfterDelete, error: limitError } = await admin.rpc(
      "reserve_image_generation_request",
      {
        p_pseudonym_id: alice.pseudonymId,
        p_project_id: replacementProject.id,
        p_limit: 5,
        p_window: "15 minutes",
      },
    );
    if (limitError) {
      throw new Error(`reserve replacement image request failed: ${limitError.message}`);
    }
    const { data: retainedRequests } = await admin
      .from("image_generation_requests")
      .select("project_id")
      .eq("pseudonym_id", alice.pseudonymId);

    expect(result).toEqual({ ok: true });
    expect(allowedAfterDelete).toBe(false);
    expect(retainedRequests).toHaveLength(5);
    expect(retainedRequests?.every((request) => request.project_id === null)).toBe(true);
  });

  test("rejects deletion of another child's project", async () => {
    const result = await deleteProjectForUser(admin, {
      authUserId: alice.authUserId,
      activeChildId: alice.childProfileId,
      projectId: bob.projectId,
    });

    const { data: bobProject } = await admin
      .from("projects")
      .select("name")
      .eq("id", bob.projectId)
      .single();

    expect(result).toEqual({ ok: false, error: "Project not found." });
    expect(bobProject?.name).toBe("bob project");
  });

  test("rejects stale active-child metadata without deleting the project", async () => {
    const result = await deleteProjectForUser(admin, {
      authUserId: alice.authUserId,
      activeChildId: bob.childProfileId,
      projectId: alice.projectId,
    });

    const { data: aliceProject } = await admin
      .from("projects")
      .select("name")
      .eq("id", alice.projectId)
      .single();

    expect(result).toEqual({ ok: false, error: "Project not found." });
    expect(aliceProject?.name).toBe("alice project");
  });
});
