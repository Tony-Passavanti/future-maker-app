import { afterEach, beforeEach, describe, expect, test } from "vitest";

import { createDefaultGameDocument } from "./defaultDocument";
import {
  loadGameDocumentForUser,
  saveGameDocumentForUser,
} from "./saveDocument";
import type { GameDocument } from "./types";
import { buildStarterPromptCreationOutcome } from "../starter-prompts/starterGeneration";
import { cleanupChild, seedChild, type SeededChild } from "../test/seed";
import { createAdminClient } from "../test/supabaseAdmin";

const admin = createAdminClient();

type Parent = SeededChild & {
  projectId: string;
  sessionId: string;
};

async function createParentWithProject(label: string): Promise<Parent> {
  const seeded = await seedChild(admin);

  const { data: project, error: projectError } = await admin
    .from("projects")
    .insert({
      pseudonym_id: seeded.pseudonymId,
      name: `${label} project`,
      genre: "top_down",
      template_id: "new-engine-v1",
    })
    .select("id")
    .single();
  if (projectError || !project) {
    throw new Error(`insert project failed: ${projectError?.message}`);
  }

  const { data: session, error: sessionError } = await admin
    .from("sessions")
    .insert({
      pseudonym_id: seeded.pseudonymId,
      project_id: project.id,
    })
    .select("id")
    .single();
  if (sessionError || !session) {
    throw new Error(`insert session failed: ${sessionError?.message}`);
  }

  return {
    ...seeded,
    projectId: project.id,
    sessionId: session.id,
  };
}

async function createAdditionalProject(parent: Parent, label: string) {
  const { data: project, error } = await admin
    .from("projects")
    .insert({
      pseudonym_id: parent.pseudonymId,
      name: `${label} project`,
      genre: "top_down",
      template_id: "new-engine-v1",
    })
    .select("id")
    .single();
  if (error || !project) {
    throw new Error(`insert additional project failed: ${error?.message}`);
  }

  return project.id;
}

async function restoreVersion(input: {
  authUserId: string;
  activeChildId: string;
  projectId: string;
  versionId: string;
  expectedVersionId: string;
  sessionId: string | null;
}) {
  const { restoreGameDocumentVersionForUser } =
    await import("./restoreDocument");

  return restoreGameDocumentVersionForUser(admin, input);
}

function documentWithTitle(title: string): GameDocument {
  const document = createDefaultGameDocument();
  document.title = title;
  return document;
}

function youngArcadeDocument(title: string): GameDocument {
  const outcome = buildStarterPromptCreationOutcome({
    gameName: title,
    prompt: "catch falling stars and avoid rocks",
    ageBand: "5-7",
  });
  if (outcome.kind !== "create") {
    throw new Error("Expected a young arcade fixture.");
  }
  return outcome.document;
}

describe("V1 game document restore", () => {
  let alice: Parent;
  let bob: Parent;
  const extraProjectIds: string[] = [];

  beforeEach(async () => {
    alice = await createParentWithProject("alice");
    bob = await createParentWithProject("bob");
    extraProjectIds.length = 0;
  });

  afterEach(async () => {
    for (const projectId of extraProjectIds) {
      await admin.from("projects").delete().eq("id", projectId);
    }
    for (const parent of [alice, bob]) {
      await admin.from("sessions").delete().eq("id", parent.sessionId);
      await admin.from("projects").delete().eq("id", parent.projectId);
      await cleanupChild(admin, parent);
    }
  });

  test("restores an owned old version as a new current version", async () => {
    const firstSave = await saveGameDocumentForUser(admin, {
      authUserId: alice.authUserId,
      activeChildId: alice.childProfileId,
      projectId: alice.projectId,
      document: documentWithTitle("First Saved Garden"),
      expectedVersionId: null,
    });
    if (!firstSave.ok) {
      throw new Error(firstSave.error);
    }

    const secondSave = await saveGameDocumentForUser(admin, {
      authUserId: alice.authUserId,
      activeChildId: alice.childProfileId,
      projectId: alice.projectId,
      document: documentWithTitle("Second Saved Garden"),
      expectedVersionId: firstSave.versionId,
    });
    if (!secondSave.ok) {
      throw new Error(secondSave.error);
    }

    const restore = await restoreVersion({
      authUserId: alice.authUserId,
      activeChildId: alice.childProfileId,
      projectId: alice.projectId,
      versionId: firstSave.versionId,
      expectedVersionId: secondSave.versionId,
      sessionId: alice.sessionId,
    });

    expect(restore).toEqual(
      expect.objectContaining({
        ok: true,
        restoredFromVersion: 1,
        newVersion: 3,
        document: expect.objectContaining({
          title: "First Saved Garden",
          metadata: expect.objectContaining({ documentVersion: 3 }),
        }),
      }),
    );
    if (!restore.ok) {
      throw new Error(restore.error);
    }

    const loaded = await loadGameDocumentForUser(admin, {
      authUserId: alice.authUserId,
      activeChildId: alice.childProfileId,
      projectId: alice.projectId,
    });
    expect(loaded).toEqual(
      expect.objectContaining({
        ok: true,
        version: 3,
        document: expect.objectContaining({
          title: "First Saved Garden",
          metadata: expect.objectContaining({ documentVersion: 3 }),
        }),
      }),
    );

    const { data: documentRoot } = await admin
      .from("game_documents")
      .select("current_version_id")
      .eq("project_id", alice.projectId)
      .single();
    expect(documentRoot?.current_version_id).toBe(restore.versionId);
    expect(documentRoot?.current_version_id).not.toBe(firstSave.versionId);
    expect(documentRoot?.current_version_id).not.toBe(secondSave.versionId);

    const { data: versions } = await admin
      .from("game_document_versions")
      .select("id, version, document")
      .eq("game_document_id", restore.gameDocumentId)
      .order("version", { ascending: true });
    expect(versions?.map((version) => version.version)).toEqual([1, 2, 3]);
    expect(versions?.map((version) => version.id)).toEqual([
      firstSave.versionId,
      secondSave.versionId,
      restore.versionId,
    ]);

    const { data: event } = await admin
      .from("events")
      .select("event_type, session_id, payload")
      .eq("session_id", alice.sessionId)
      .eq("event_type", "v1_game_version_restored")
      .single();

    expect(event).toMatchObject({
      event_type: "v1_game_version_restored",
      session_id: alice.sessionId,
      payload: {
        project_id: alice.projectId,
        game_document_id: restore.gameDocumentId,
        restored_from_version: 1,
        new_version: 3,
        engine: "new-engine-v1",
      },
    });
    expect(JSON.stringify(event?.payload)).not.toContain("First Saved Garden");
  });

  test("preserves historical content while reapplying the current young arcade profile", async () => {
    const firstSave = await saveGameDocumentForUser(admin, {
      authUserId: alice.authUserId,
      activeChildId: alice.childProfileId,
      projectId: alice.projectId,
      document: youngArcadeDocument("First Arcade"),
      expectedVersionId: null,
    });
    if (!firstSave.ok) {
      throw new Error(firstSave.error);
    }
    const historicalCandidate = structuredClone(firstSave.document);
    historicalCandidate.title = "Favorite Historical Arcade";
    const historicalArcade = historicalCandidate.systems.find(
      (system) => system.id === "arcade-loop",
    );
    if (!historicalArcade?.hazards) {
      throw new Error("Expected historical arcade hazards.");
    }
    historicalArcade.difficulty = {
      preset: "very-hard",
      speedMultiplier: 1.5,
      spawnRateMultiplier: 1.5,
    };
    historicalArcade.hazards.tuning = {
      maxConcurrent: 4,
      frequencyMultiplier: 1.5,
      globalSpeedMultiplier: 1.4,
      movementVariety: "straight-only",
    };
    historicalArcade.hazards.types[0].baseSpeed = 500;
    historicalArcade.hazards.types[0].speedVariation = 0.25;
    const historicalHazard = historicalCandidate.scenes
      .flatMap((scene) => scene.entities)
      .find((entity) => entity.components.arcadeObject?.role === "avoid");
    if (
      !historicalHazard?.components.spawner ||
      !historicalHazard.components.arcadeObject
    ) {
      throw new Error("Expected a historical arcade hazard.");
    }
    historicalHazard.components.spawner.intervalMs = 300;
    historicalHazard.components.arcadeObject.lifeDelta = -5;
    const historicalSave = await saveGameDocumentForUser(admin, {
      authUserId: alice.authUserId,
      activeChildId: alice.childProfileId,
      projectId: alice.projectId,
      document: historicalCandidate,
      expectedVersionId: firstSave.versionId,
    });
    if (!historicalSave.ok) {
      throw new Error(historicalSave.error);
    }

    const cleanSave = await saveGameDocumentForUser(admin, {
      authUserId: alice.authUserId,
      activeChildId: alice.childProfileId,
      projectId: alice.projectId,
      document: { ...firstSave.document, title: "Current Arcade" },
      expectedVersionId: historicalSave.versionId,
    });
    if (!cleanSave.ok) {
      throw new Error(cleanSave.error);
    }

    await admin
      .from("child_profiles")
      .update({ birth_year: new Date().getUTCFullYear() - 6 })
      .eq("id", alice.childProfileId);
    const currentSave = await saveGameDocumentForUser(admin, {
      authUserId: alice.authUserId,
      activeChildId: alice.childProfileId,
      projectId: alice.projectId,
      document: cleanSave.document,
      expectedVersionId: cleanSave.versionId,
    });
    if (!currentSave.ok) {
      throw new Error(currentSave.error);
    }

    const restore = await restoreVersion({
      authUserId: alice.authUserId,
      activeChildId: alice.childProfileId,
      projectId: alice.projectId,
      versionId: historicalSave.versionId,
      expectedVersionId: currentSave.versionId,
      sessionId: alice.sessionId,
    });

    expect(restore.ok).toBe(true);
    if (!restore.ok) {
      throw new Error(restore.error);
    }
    const loaded = await loadGameDocumentForUser(admin, {
      authUserId: alice.authUserId,
      activeChildId: alice.childProfileId,
      projectId: alice.projectId,
    });
    if (!loaded.ok || !loaded.document) {
      throw new Error(loaded.ok ? "Missing restored document." : loaded.error);
    }
    expect(loaded.document.title).toBe("Favorite Historical Arcade");
    expect(
      loaded.document.systems.find((system) => system.id === "arcade-loop"),
    ).toMatchObject({
      difficulty: {
        preset: "easy",
        speedMultiplier: 0.75,
        spawnRateMultiplier: 0.8,
      },
      hazards: {
        tuning: { maxConcurrent: 1, movementVariety: "straight-only" },
      },
    });
    expect(JSON.stringify(loaded.document)).not.toContain(
      "frequencyMultiplier",
    );
    expect(JSON.stringify(loaded.document)).not.toContain(
      "globalSpeedMultiplier",
    );
    const currentArcade = currentSave.document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    const loadedArcade = loaded.document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    const currentHazard = currentSave.document.scenes
      .flatMap((scene) => scene.entities)
      .find((entity) => entity.id === historicalHazard.id);
    const loadedHazard = loaded.document.scenes
      .flatMap((scene) => scene.entities)
      .find((entity) => entity.id === historicalHazard.id);
    expect(loadedArcade?.hazards?.types).toEqual(currentArcade?.hazards?.types);
    expect(loadedHazard?.components.spawner).toEqual(
      currentHazard?.components.spawner,
    );
    expect(loadedHazard?.components.arcadeObject).toEqual(
      currentHazard?.components.arcadeObject,
    );
    const protectedBefore = currentSave.document.scenes
      .flatMap((scene) => scene.entities)
      .filter(
        (entity) =>
          entity.kind === "player" || Boolean(entity.components.arcadeObject),
      );
    for (const before of protectedBefore) {
      const after = loaded.document.scenes
        .flatMap((scene) => scene.entities)
        .find((entity) => entity.id === before.id);
      expect(after?.components.transform?.size).toEqual(
        before.components.transform?.size,
      );
      expect(after?.components.collider).toEqual(before.components.collider);
    }
    expect(
      loaded.document.scenes
        .flatMap((scene) => scene.entities)
        .find((entity) => entity.kind === "player")?.components.playerControl
        ?.speed,
    ).toBe(220);
  });

  test("restores a young historical version from before a hazard type addition", async () => {
    const firstSave = await saveGameDocumentForUser(admin, {
      authUserId: alice.authUserId,
      activeChildId: alice.childProfileId,
      projectId: alice.projectId,
      document: youngArcadeDocument("One Hazard Arcade"),
      expectedVersionId: null,
    });
    if (!firstSave.ok) {
      throw new Error(firstSave.error);
    }

    const hazardAdded = structuredClone(firstSave.document);
    const addedArcade = hazardAdded.systems.find(
      (system) => system.id === "arcade-loop",
    );
    const originalType = addedArcade?.hazards?.types[0];
    const reassignedMember = addedArcade?.hazards?.pool.at(-1);
    if (!addedArcade?.hazards || !originalType || !reassignedMember) {
      throw new Error("Expected pooled arcade hazards.");
    }
    addedArcade.hazards.types.push({
      ...structuredClone(originalType),
      id: "snow-clumps",
      label: "Snow Clumps",
    });
    reassignedMember.hazardTypeId = "snow-clumps";

    const currentPlayer = hazardAdded.scenes
      .flatMap((scene) => scene.entities)
      .find((entity) => entity.kind === "player");
    if (
      !currentPlayer?.components.transform ||
      !currentPlayer.components.collider
    ) {
      throw new Error("Expected protected player geometry.");
    }
    currentPlayer.components.transform.size = { width: 68, height: 52 };
    currentPlayer.components.collider = {
      ...currentPlayer.components.collider,
      shape: "rectangle",
      size: { width: 68, height: 52 },
    };

    const hazardAddedSave = await saveGameDocumentForUser(admin, {
      authUserId: alice.authUserId,
      activeChildId: alice.childProfileId,
      projectId: alice.projectId,
      document: hazardAdded,
      expectedVersionId: firstSave.versionId,
    });
    if (!hazardAddedSave.ok) {
      throw new Error(hazardAddedSave.error);
    }

    await admin
      .from("child_profiles")
      .update({ birth_year: new Date().getUTCFullYear() - 6 })
      .eq("id", alice.childProfileId);
    const currentSave = await saveGameDocumentForUser(admin, {
      authUserId: alice.authUserId,
      activeChildId: alice.childProfileId,
      projectId: alice.projectId,
      document: hazardAddedSave.document,
      expectedVersionId: hazardAddedSave.versionId,
    });
    if (!currentSave.ok) {
      throw new Error(currentSave.error);
    }

    const restore = await restoreVersion({
      authUserId: alice.authUserId,
      activeChildId: alice.childProfileId,
      projectId: alice.projectId,
      versionId: firstSave.versionId,
      expectedVersionId: currentSave.versionId,
      sessionId: alice.sessionId,
    });

    expect(restore.ok).toBe(true);
    if (!restore.ok) {
      throw new Error(restore.error);
    }
    const restoredArcade = restore.document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    expect(restoredArcade?.hazards?.types).toHaveLength(1);
    expect(restoredArcade?.hazards?.pool).toEqual(
      firstSave.document.systems.find((system) => system.id === "arcade-loop")
        ?.hazards?.pool,
    );
    expect(restoredArcade?.hazards?.tuning).toEqual({
      maxConcurrent: 1,
      movementVariety: "straight-only",
    });
    const restoredPlayer = restore.document.scenes
      .flatMap((scene) => scene.entities)
      .find((entity) => entity.kind === "player");
    expect(restoredPlayer?.components.transform?.size).toEqual({
      width: 68,
      height: 52,
    });
    expect(restoredPlayer?.components.collider).toEqual(
      currentSave.document.scenes
        .flatMap((scene) => scene.entities)
        .find((entity) => entity.kind === "player")?.components.collider,
    );

    const forwardRestore = await restoreVersion({
      authUserId: alice.authUserId,
      activeChildId: alice.childProfileId,
      projectId: alice.projectId,
      versionId: hazardAddedSave.versionId,
      expectedVersionId: restore.versionId,
      sessionId: alice.sessionId,
    });
    expect(forwardRestore).toEqual({
      ok: false,
      error: "Could not verify this game's age settings.",
    });
  });

  test("rejects a stale restore without appending a version", async () => {
    const firstSave = await saveGameDocumentForUser(admin, {
      authUserId: alice.authUserId,
      activeChildId: alice.childProfileId,
      projectId: alice.projectId,
      document: documentWithTitle("First Saved Garden"),
      expectedVersionId: null,
    });
    if (!firstSave.ok) {
      throw new Error(firstSave.error);
    }
    const secondSave = await saveGameDocumentForUser(admin, {
      authUserId: alice.authUserId,
      activeChildId: alice.childProfileId,
      projectId: alice.projectId,
      document: documentWithTitle("Second Saved Garden"),
      expectedVersionId: firstSave.versionId,
    });
    if (!secondSave.ok) {
      throw new Error(secondSave.error);
    }

    const restore = await restoreVersion({
      authUserId: alice.authUserId,
      activeChildId: alice.childProfileId,
      projectId: alice.projectId,
      versionId: firstSave.versionId,
      expectedVersionId: firstSave.versionId,
      sessionId: alice.sessionId,
    });
    const { data: versions } = await admin
      .from("game_document_versions")
      .select("id")
      .eq("game_document_id", firstSave.gameDocumentId)
      .order("version");

    expect(restore).toEqual({
      ok: false,
      error:
        "This game changed while you were editing. Reload it and try again.",
    });
    expect(versions).toEqual([
      { id: firstSave.versionId },
      { id: secondSave.versionId },
    ]);
  });

  test("rejects another child's document version", async () => {
    const bobSave = await saveGameDocumentForUser(admin, {
      authUserId: bob.authUserId,
      activeChildId: bob.childProfileId,
      projectId: bob.projectId,
      document: documentWithTitle("Bob Saved Garden"),
      expectedVersionId: null,
    });
    if (!bobSave.ok) {
      throw new Error(bobSave.error);
    }

    const restore = await restoreVersion({
      authUserId: alice.authUserId,
      activeChildId: alice.childProfileId,
      projectId: bob.projectId,
      versionId: bobSave.versionId,
      expectedVersionId: bobSave.versionId,
      sessionId: alice.sessionId,
    });

    expect(restore).toEqual({ ok: false, error: "Project not found." });

    const { data: bobDocument } = await admin
      .from("game_documents")
      .select("current_version_id")
      .eq("project_id", bob.projectId)
      .single();
    expect(bobDocument?.current_version_id).toBe(bobSave.versionId);
  });

  test("rejects restore when the session does not belong to the project", async () => {
    const firstSave = await saveGameDocumentForUser(admin, {
      authUserId: alice.authUserId,
      activeChildId: alice.childProfileId,
      projectId: alice.projectId,
      document: documentWithTitle("First Saved Garden"),
      expectedVersionId: null,
    });
    if (!firstSave.ok) {
      throw new Error(firstSave.error);
    }

    const secondSave = await saveGameDocumentForUser(admin, {
      authUserId: alice.authUserId,
      activeChildId: alice.childProfileId,
      projectId: alice.projectId,
      document: documentWithTitle("Second Saved Garden"),
      expectedVersionId: firstSave.versionId,
    });
    if (!secondSave.ok) {
      throw new Error(secondSave.error);
    }

    const restore = await restoreVersion({
      authUserId: alice.authUserId,
      activeChildId: alice.childProfileId,
      projectId: alice.projectId,
      versionId: firstSave.versionId,
      expectedVersionId: secondSave.versionId,
      sessionId: bob.sessionId,
    });

    expect(restore).toEqual({
      ok: false,
      error: "Active session not found.",
    });

    const { data: documentRoot } = await admin
      .from("game_documents")
      .select("current_version_id")
      .eq("project_id", alice.projectId)
      .single();
    expect(documentRoot?.current_version_id).toBe(secondSave.versionId);
  });

  test("rejects restore without an active session", async () => {
    const firstSave = await saveGameDocumentForUser(admin, {
      authUserId: alice.authUserId,
      activeChildId: alice.childProfileId,
      projectId: alice.projectId,
      document: documentWithTitle("First Saved Garden"),
      expectedVersionId: null,
    });
    if (!firstSave.ok) {
      throw new Error(firstSave.error);
    }

    const secondSave = await saveGameDocumentForUser(admin, {
      authUserId: alice.authUserId,
      activeChildId: alice.childProfileId,
      projectId: alice.projectId,
      document: documentWithTitle("Second Saved Garden"),
      expectedVersionId: firstSave.versionId,
    });
    if (!secondSave.ok) {
      throw new Error(secondSave.error);
    }

    const restore = await restoreVersion({
      authUserId: alice.authUserId,
      activeChildId: alice.childProfileId,
      projectId: alice.projectId,
      versionId: firstSave.versionId,
      expectedVersionId: secondSave.versionId,
      sessionId: null,
    });

    expect(restore).toEqual({
      ok: false,
      error: "Active session not found.",
    });

    const { data: documentRoot } = await admin
      .from("game_documents")
      .select("current_version_id")
      .eq("project_id", alice.projectId)
      .single();
    expect(documentRoot?.current_version_id).toBe(secondSave.versionId);
  });

  test("rejects versions from a different owned project", async () => {
    const firstProjectSave = await saveGameDocumentForUser(admin, {
      authUserId: alice.authUserId,
      activeChildId: alice.childProfileId,
      projectId: alice.projectId,
      document: documentWithTitle("First Project Garden"),
      expectedVersionId: null,
    });
    if (!firstProjectSave.ok) {
      throw new Error(firstProjectSave.error);
    }

    const otherProjectId = await createAdditionalProject(alice, "alice other");
    extraProjectIds.push(otherProjectId);
    const otherProjectSave = await saveGameDocumentForUser(admin, {
      authUserId: alice.authUserId,
      activeChildId: alice.childProfileId,
      projectId: otherProjectId,
      document: documentWithTitle("Other Project Garden"),
      expectedVersionId: null,
    });
    if (!otherProjectSave.ok) {
      throw new Error(otherProjectSave.error);
    }

    const restore = await restoreVersion({
      authUserId: alice.authUserId,
      activeChildId: alice.childProfileId,
      projectId: alice.projectId,
      versionId: otherProjectSave.versionId,
      expectedVersionId: firstProjectSave.versionId,
      sessionId: alice.sessionId,
    });

    expect(restore).toEqual({
      ok: false,
      error: "Saved game document version not found.",
    });

    const { data: documentRoot } = await admin
      .from("game_documents")
      .select("current_version_id")
      .eq("project_id", alice.projectId)
      .single();
    expect(documentRoot?.current_version_id).toBe(firstProjectSave.versionId);
  });
});
