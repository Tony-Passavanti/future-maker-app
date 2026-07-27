import { randomUUID } from "node:crypto";

import { createClient } from "@supabase/supabase-js";
import { afterEach, beforeEach, describe, expect, test } from "vitest";

import { decryptSafetyContent } from "@/lib/encryption";
import { YOUNG_ARCADE_DIFFICULTY } from "@/lib/game-engine/agePolicy";
import {
  createStarterProjectWithInitialDocumentForUser,
  createTrustedYoungArcadeInitialBaseline,
} from "@/lib/game-engine/saveDocument";
import type { GameDocument } from "@/lib/game-engine/types";
import { buildStarterPromptCreationOutcome } from "@/lib/starter-prompts/starterGeneration";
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
  email: string;
};

function verifiedStarterDocument(gameName: string) {
  const outcome = buildStarterPromptCreationOutcome({
    gameName,
    prompt: "a fairy adventure where i save a lost teddy",
    ageBand: "11-13",
  });
  if (outcome.kind !== "create") {
    throw new Error("Expected a supported starter plan.");
  }
  return outcome.document;
}

async function deleteParent(parent: Parent): Promise<void> {
  await admin.from("projects").delete().eq("pseudonym_id", parent.pseudonymId);
  await admin
    .from("user_pseudonyms")
    .delete()
    .eq("child_profile_id", parent.childProfileId);
  await admin.from("child_profiles").delete().eq("id", parent.childProfileId);
  await admin.from("accounts").delete().eq("id", parent.accountId);
  await admin.auth.admin.deleteUser(parent.authUserId);
}

async function createParentWithChild(birthYear = 2014): Promise<Parent> {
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
      birth_year: birthYear,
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
  if (error) throw new Error(error.message);
  return client;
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

  test("rolls back starter creation when the initial document insert fails", async () => {
    const rollbackName = `Atomic rollback ${randomUUID()}`;
    const { error } = await admin.rpc(
      "create_starter_project_with_document" as never,
      {
        p_pseudonym_id: parent.pseudonymId,
        p_name: rollbackName,
        p_genre: "top_down",
        p_template_id: "new-engine-v1",
        p_schema_version: "game-document-v1",
        p_document: null,
      } as never,
    );

    expect(error?.message).toContain(
      'null value in column "document" of relation "game_document_versions" violates not-null constraint',
    );

    const { data: projects } = await admin
      .from("projects")
      .select("id")
      .eq("pseudonym_id", parent.pseudonymId)
      .eq("name", rollbackName);
    const projectIdsAfterFailure = (projects ?? []).map(
      (project) => project.id,
    );
    const { count: documentCount } = await admin
      .from("game_documents")
      .select("id", { count: "exact", head: true })
      .in("project_id", projectIdsAfterFailure);
    const { count: versionCount } = await admin
      .from("game_document_versions")
      .select("id", { count: "exact", head: true })
      .eq("saved_by_pseudonym_id", parent.pseudonymId);

    expect(projects).toEqual([]);
    expect(documentCount).toBe(0);
    expect(versionCount).toBe(0);
  });

  test("denies transactional starter creation to anonymous and authenticated clients", async () => {
    const document = verifiedStarterDocument("Forbidden Direct Starter");
    const args = {
      p_pseudonym_id: parent.pseudonymId,
      p_name: document.title,
      p_genre: "top_down" as const,
      p_template_id: "new-engine-v1",
      p_schema_version: document.schemaVersion,
      p_document: document,
    };
    const anonymous = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      { auth: { persistSession: false, autoRefreshToken: false } },
    );
    const authenticated = await authedClient(parent.email);

    for (const client of [anonymous, authenticated]) {
      const { error } = await client.rpc(
        "create_starter_project_with_document",
        args,
      );
      expect(error?.message).toContain("permission denied for function");
    }

    const { count } = await admin
      .from("projects")
      .select("id", { count: "exact", head: true })
      .eq("pseudonym_id", parent.pseudonymId)
      .eq("name", document.title);
    expect(count).toBe(0);
  });

  test("persists a verified starter confirmation as one complete aggregate", async () => {
    const document = verifiedStarterDocument("Verified Teddy Rescue");
    const result = await createStarterProjectWithInitialDocumentForUser(admin, {
      authUserId: parent.authUserId,
      activeChildId: parent.childProfileId,
      name: document.title,
      templateId: "new-engine-v1",
      document,
      trustedYoungArcadeInitialBaseline:
        createTrustedYoungArcadeInitialBaseline(document),
    });
    expect(result).toMatchObject({
      ok: true,
      projectId: expect.any(String),
      version: 1,
    });
    if (!result.ok) {
      throw new Error(result.error);
    }
    projectIds.push(result.projectId);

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

    expect(version?.version).toBe(1);
    expect(version?.document).toEqual(
      expect.objectContaining({
        title: "Verified Teddy Rescue",
        metadata: expect.objectContaining({ documentVersion: 1 }),
      }),
    );
  });

  test("persists verified hazard tuning in the same initial aggregate", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Tuned Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "11-13",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected an arcade starter document.");
    }
    const arcade = outcome.document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    if (!arcade || arcade.id !== "arcade-loop" || !arcade.hazards) {
      throw new Error("Expected arcade hazard configuration.");
    }
    arcade.difficulty = {
      preset: "hard",
      speedMultiplier: 1.25,
      spawnRateMultiplier: 1.25,
    };
    arcade.hazards.tuning = {
      maxConcurrent: 3,
      frequencyMultiplier: 1.2,
      globalSpeedMultiplier: 1.2,
    };

    const result = await createStarterProjectWithInitialDocumentForUser(admin, {
      authUserId: parent.authUserId,
      activeChildId: parent.childProfileId,
      name: outcome.document.title,
      templateId: "new-engine-v1",
      document: outcome.document,
    });
    if (!result.ok) throw new Error(result.error);
    projectIds.push(result.projectId);

    const { data: version } = await admin
      .from("game_document_versions")
      .select("version, document")
      .eq("id", result.versionId)
      .single();
    const persisted = version?.document as GameDocument | undefined;
    const persistedArcade = persisted?.systems.find(
      (system) => system.id === "arcade-loop",
    );
    expect(version?.version).toBe(1);
    expect(persistedArcade).toEqual(
      expect.objectContaining({
        difficulty: {
          preset: "hard",
          speedMultiplier: 1.25,
          spawnRateMultiplier: 1.25,
        },
        hazards: expect.objectContaining({
          tuning: {
            maxConcurrent: 3,
            frequencyMultiplier: 1.2,
            globalSpeedMultiplier: 1.2,
          },
        }),
      }),
    );
  });

  test("rejects starter creation for a child outside the authenticated account", async () => {
    const otherParent = await createParentWithChild();
    try {
      await expect(
        createStarterProjectWithInitialDocumentForUser(admin, {
          authUserId: parent.authUserId,
          activeChildId: otherParent.childProfileId,
          name: "Wrong Child Starter",
          templateId: "new-engine-v1",
          document: verifiedStarterDocument("Wrong Child Starter"),
        }),
      ).rejects.toThrow();

      const { count } = await admin
        .from("projects")
        .select("id", { count: "exact", head: true })
        .eq("pseudonym_id", otherParent.pseudonymId);
      expect(count).toBe(0);
    } finally {
      await deleteParent(otherParent);
    }
  });

  test("persists duplicate confirmations as distinct complete aggregates", async () => {
    const document = verifiedStarterDocument("Repeatable Teddy Rescue");
    const input = {
      authUserId: parent.authUserId,
      activeChildId: parent.childProfileId,
      name: document.title,
      templateId: "new-engine-v1",
      document,
      trustedYoungArcadeInitialBaseline:
        createTrustedYoungArcadeInitialBaseline(document),
    };
    const first = await createStarterProjectWithInitialDocumentForUser(
      admin,
      input,
    );
    const second = await createStarterProjectWithInitialDocumentForUser(
      admin,
      input,
    );
    if (!first.ok || !second.ok) {
      throw new Error("Expected both confirmations to persist.");
    }
    projectIds.push(first.projectId, second.projectId);
    expect(second.projectId).not.toBe(first.projectId);

    const { data: roots } = await admin
      .from("game_documents")
      .select("id, project_id, current_version_id")
      .in("project_id", [first.projectId, second.projectId]);
    const versionIds = (roots ?? []).map((root) => root.current_version_id);
    const { data: versions } = await admin
      .from("game_document_versions")
      .select("id, version")
      .in("id", versionIds);

    expect(roots).toHaveLength(2);
    expect(versions).toHaveLength(2);
    expect(versions?.every((version) => version.version === 1)).toBe(true);
  });

  test("requires a trusted baseline before transactionally creating a young arcade starter", async () => {
    const youngParent = await createParentWithChild(
      new Date().getFullYear() - 6,
    );
    const arcadeDocument = buildStarterPromptCreationOutcome({
      gameName: "Young Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "5-7",
    });
    if (arcadeDocument.kind !== "create") {
      throw new Error("Expected a young arcade starter document.");
    }
    const input = {
      authUserId: youngParent.authUserId,
      activeChildId: youngParent.childProfileId,
      name: arcadeDocument.document.title,
      templateId: "new-engine-v1",
      document: arcadeDocument.document,
    };

    try {
      await expect(
        createStarterProjectWithInitialDocumentForUser(admin, input),
      ).resolves.toEqual({
        ok: false,
        error: "Could not verify this game's age settings.",
      });
      const { count: rejectedCount } = await admin
        .from("projects")
        .select("id", { count: "exact", head: true })
        .eq("pseudonym_id", youngParent.pseudonymId);
      expect(rejectedCount).toBe(0);

      const created = await createStarterProjectWithInitialDocumentForUser(
        admin,
        {
          ...input,
          trustedYoungArcadeInitialBaseline:
            createTrustedYoungArcadeInitialBaseline(arcadeDocument.document),
        },
      );
      if (!created.ok) throw new Error(created.error);

      const { data: version } = await admin
        .from("game_document_versions")
        .select("version, document")
        .eq("id", created.versionId)
        .single();
      const persisted = version?.document as GameDocument | undefined;
      const arcade = persisted?.systems.find(
        (system) => system.id === "arcade-loop",
      );
      const player = persisted?.scenes
        .flatMap((scene) => scene.entities)
        .find((entity) => entity.kind === "player");

      expect(version?.version).toBe(1);
      expect(arcade?.difficulty).toEqual(YOUNG_ARCADE_DIFFICULTY);
      expect(arcade?.hazards?.tuning).toEqual({
        maxConcurrent: 1,
        movementVariety: "straight-only",
      });
      expect(player?.components.playerControl?.speed).toBe(220);
    } finally {
      await deleteParent(youngParent);
    }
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
