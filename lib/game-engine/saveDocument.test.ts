import { randomUUID } from "node:crypto";

import { createClient } from "@supabase/supabase-js";
import { afterEach, beforeEach, describe, expect, test } from "vitest";

import { createDefaultGameDocument } from "./defaultDocument";
import {
  loadGameDocumentForUser,
  saveGameDocumentForUser,
} from "./saveDocument";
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
  const email = `new-engine-save-${label}-${randomUUID()}@fms.local`;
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

describe("V1 game document persistence", () => {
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

  test("saves a V1 game document version for an owned project", async () => {
    const document = createDefaultGameDocument();
    document.title = "Saved Crystal Garden";

    const saveResult = await saveGameDocumentForUser(admin, {
      authUserId: alice.authUserId,
      activeChildId: alice.childProfileId,
      projectId: alice.projectId,
      document,
      expectedVersionId: null,
    });

    expect(saveResult).toEqual(
      expect.objectContaining({
        ok: true,
        version: 1,
      }),
    );

    const loadResult = await loadGameDocumentForUser(admin, {
      authUserId: alice.authUserId,
      activeChildId: alice.childProfileId,
      projectId: alice.projectId,
    });

    expect(loadResult).toEqual(
      expect.objectContaining({
        ok: true,
        versionId: saveResult.ok ? saveResult.versionId : null,
        document: expect.objectContaining({
          title: "Saved Crystal Garden",
        }),
      }),
    );
    if (!loadResult.ok) {
      throw new Error(loadResult.error);
    }

    const { data: versions } = await admin
      .from("game_document_versions")
      .select("version, document")
      .eq("game_document_id", saveResult.ok ? saveResult.gameDocumentId : "")
      .order("version", { ascending: true });

    expect(versions).toHaveLength(1);
    expect(versions?.[0]?.version).toBe(1);
    expect(versions?.[0]?.document).toEqual(loadResult.document);
  });

  test("increments the saved document metadata version", async () => {
    const firstDocument = createDefaultGameDocument();
    firstDocument.title = "First Saved Garden";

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

    const secondDocument = {
      ...firstSave.document,
      title: "Second Saved Garden",
    };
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

    const loadResult = await loadGameDocumentForUser(admin, {
      authUserId: alice.authUserId,
      activeChildId: alice.childProfileId,
      projectId: alice.projectId,
    });
    if (!loadResult.ok || !loadResult.document) {
      throw new Error(
        loadResult.ok ? "Missing loaded document." : loadResult.error,
      );
    }

    expect(firstSave.version).toBe(1);
    expect(firstSave.document.metadata.documentVersion).toBe(1);
    expect(secondSave.version).toBe(2);
    expect(secondSave.document.metadata.documentVersion).toBe(2);
    expect(loadResult.version).toBe(2);
    expect(loadResult.versionId).toBe(secondSave.versionId);
    expect(loadResult.document.metadata.documentVersion).toBe(2);

    const { data: versions } = await admin
      .from("game_document_versions")
      .select("version, document")
      .eq("game_document_id", secondSave.gameDocumentId)
      .order("version", { ascending: true });

    expect(versions?.map((version) => version.version)).toEqual([1, 2]);
    expect(
      versions?.map(
        (version) =>
          (version.document as { metadata?: { documentVersion?: number } })
            .metadata?.documentVersion,
      ),
    ).toEqual([1, 2]);
  });

  test("allows exactly one save from two requests with the same expected version", async () => {
    const initial = await saveGameDocumentForUser(admin, {
      authUserId: alice.authUserId,
      activeChildId: alice.childProfileId,
      projectId: alice.projectId,
      document: createDefaultGameDocument(),
      expectedVersionId: null,
    });
    if (!initial.ok) {
      throw new Error(initial.error);
    }
    const firstCandidate = {
      ...initial.document,
      title: "Concurrent Crystal Garden",
    };
    const secondCandidate = {
      ...initial.document,
      title: "Concurrent Moon Garden",
    };

    const results = await Promise.all([
      saveGameDocumentForUser(admin, {
        authUserId: alice.authUserId,
        activeChildId: alice.childProfileId,
        projectId: alice.projectId,
        document: firstCandidate,
        expectedVersionId: initial.versionId,
      }),
      saveGameDocumentForUser(admin, {
        authUserId: alice.authUserId,
        activeChildId: alice.childProfileId,
        projectId: alice.projectId,
        document: secondCandidate,
        expectedVersionId: initial.versionId,
      }),
    ]);

    expect(results.filter((result) => result.ok)).toHaveLength(1);
    expect(results.filter((result) => !result.ok)).toEqual([
      expect.objectContaining({
        ok: false,
        error: expect.stringContaining("changed"),
      }),
    ]);
    const winner = results.find((result) => result.ok);
    if (!winner?.ok) {
      throw new Error("Expected one concurrent save winner.");
    }
    const { data: root } = await admin
      .from("game_documents")
      .select("current_version_id")
      .eq("project_id", alice.projectId)
      .single();
    const { data: versions } = await admin
      .from("game_document_versions")
      .select("id, version")
      .eq("game_document_id", winner.gameDocumentId)
      .order("version", { ascending: true });

    expect(root?.current_version_id).toBe(winner.versionId);
    expect(versions).toHaveLength(2);
    expect(versions?.map((version) => version.version)).toEqual([1, 2]);
  });

  test.each([
    ["an initial-save precondition", null],
    ["a mismatched version", randomUUID()],
    ["a malformed version", "not-a-version-id"],
  ])(
    "rejects %s after a document exists without appending history",
    async (_, expectedVersionId) => {
      const initial = await saveGameDocumentForUser(admin, {
        authUserId: alice.authUserId,
        activeChildId: alice.childProfileId,
        projectId: alice.projectId,
        document: createDefaultGameDocument(),
        expectedVersionId: null,
      });
      if (!initial.ok) {
        throw new Error(initial.error);
      }

      const staleSave = await saveGameDocumentForUser(admin, {
        authUserId: alice.authUserId,
        activeChildId: alice.childProfileId,
        projectId: alice.projectId,
        document: { ...initial.document, title: "Stale Garden" },
        expectedVersionId,
      });
      const { data: versions } = await admin
        .from("game_document_versions")
        .select("id")
        .eq("game_document_id", initial.gameDocumentId);

      expect(staleSave).toEqual({
        ok: false,
        error:
          "This game changed while you were editing. Reload it and try again.",
      });
      expect(versions).toEqual([{ id: initial.versionId }]);
    },
  );

  test("deletes saved V1 document versions when the project is deleted", async () => {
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

    const { error } = await admin
      .from("projects")
      .delete()
      .eq("id", alice.projectId);

    expect(error).toBeNull();

    const { data: documents } = await admin
      .from("game_documents")
      .select("id")
      .eq("project_id", alice.projectId);
    const { data: versions } = await admin
      .from("game_document_versions")
      .select("id")
      .eq("game_document_id", saveResult.gameDocumentId);

    expect(documents).toEqual([]);
    expect(versions).toEqual([]);
  });

  test("lets an authenticated parent read their own saved V1 document through RLS", async () => {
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

    const client = await authedClient(alice.email);
    const { data: documents, error: documentsError } = await client
      .from("game_documents")
      .select("project_id, current_version_id")
      .eq("project_id", alice.projectId);
    const { data: versions, error: versionsError } = await client
      .from("game_document_versions")
      .select("id, version")
      .eq("id", saveResult.versionId);

    expect(documentsError).toBeNull();
    expect(versionsError).toBeNull();
    expect(documents).toEqual([
      {
        project_id: alice.projectId,
        current_version_id: saveResult.versionId,
      },
    ]);
    expect(versions).toEqual([{ id: saveResult.versionId, version: 1 }]);
  });

  test("rejects saves to another child's project", async () => {
    const result = await saveGameDocumentForUser(admin, {
      authUserId: alice.authUserId,
      activeChildId: alice.childProfileId,
      projectId: bob.projectId,
      document: createDefaultGameDocument(),
      expectedVersionId: null,
    });

    expect(result).toEqual({ ok: false, error: "Project not found." });

    const { data: bobDocument } = await admin
      .from("game_documents")
      .select("id")
      .eq("project_id", bob.projectId)
      .maybeSingle();

    expect(bobDocument).toBeNull();
  });
});
