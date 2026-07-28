import { randomUUID } from "node:crypto";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import {
  copySharedCatalogAssetToManifest,
  resolveSharedAssetCatalogEntry,
} from "@/lib/game-engine/assets";
import {
  createTrustedYoungArcadeInitialBaseline,
  loadGameDocumentForUser,
  saveGameDocumentForUser,
  type TrustedYoungArcadeHazardTypeAdditionBaseline,
} from "@/lib/game-engine/saveDocument";
import { buildStarterPromptCreationOutcome } from "@/lib/starter-prompts/starterGeneration";
import { createAdminClient } from "@/lib/test/supabaseAdmin";

import { addHazardTypeToSavedGame } from "./hazardTypeAddition.server";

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

describe("Chatty hazard type addition persistence", () => {
  let parent: Parent | null;
  let userClient: SupabaseClient;

  beforeEach(async () => {
    parent = await createParentWithProject();
    userClient = await authedClient(parent.email);
    await grantAiLoggingConsent(parent);
  });

  afterEach(async () => {
    if (!parent) return;
    await admin.from("events").delete().eq("pseudonym_id", parent.pseudonymId);
    await admin
      .from("consent_records")
      .delete()
      .eq("child_profile_id", parent.childProfileId);
    await admin.from("projects").delete().eq("id", parent.projectId);
    await admin
      .from("user_pseudonyms")
      .delete()
      .eq("child_profile_id", parent.childProfileId);
    await admin.from("child_profiles").delete().eq("id", parent.childProfileId);
    await admin.from("accounts").delete().eq("id", parent.accountId);
    await admin.auth.admin.deleteUser(parent.authUserId);
    parent = null;
  });

  test("leaves the saved document and manifest unchanged when hazard type addition fails", async () => {
    if (!parent) throw new Error("Expected test parent.");
    const document = arcadeDocument();
    const initialSave = await saveGameDocumentForUser(admin, {
      authUserId: parent.authUserId,
      activeChildId: parent.childProfileId,
      projectId: parent.projectId,
      document,
      expectedVersionId: null,
    });
    if (!initialSave.ok) throw new Error(initialSave.error);
    const initialAssets = structuredClone(initialSave.document.assets);
    const resolveAsset = vi
      .fn()
      .mockRejectedValue(new Error("simulated semantic resolver failure"));

    const result = await addHazardTypeToSavedGame({
      admin,
      userClient,
      authUserId: parent.authUserId,
      activeChildId: parent.childProfileId,
      projectId: parent.projectId,
      expectedVersionId: initialSave.versionId,
      authoritativeDocument: initialSave.document,
      descriptionTerms: ["falling branches"],
      resolveAsset,
    });

    expect(resolveAsset).toHaveBeenCalledOnce();
    expect(result).toMatchObject({ ok: false });
    const loaded = await loadGameDocumentForUser(admin, {
      authUserId: parent.authUserId,
      activeChildId: parent.childProfileId,
      projectId: parent.projectId,
    });
    if (!loaded.ok || !loaded.document) {
      throw new Error(loaded.ok ? "Missing saved document." : loaded.error);
    }
    expect(loaded.versionId).toBe(initialSave.versionId);
    expect(loaded.document).toEqual(initialSave.document);
    expect(loaded.document.assets).toEqual(initialAssets);
  });

  test("persists one distinct server-owned hazard type and its manifest asset together", async () => {
    if (!parent) throw new Error("Expected test parent.");
    const document = arcadeDocument();
    document.assets = copySharedCatalogAssetToManifest(
      document.assets,
      "jungle-vine-loop",
    );
    const initialSave = await saveGameDocumentForUser(admin, {
      authUserId: parent.authUserId,
      activeChildId: parent.childProfileId,
      projectId: parent.projectId,
      document,
      expectedVersionId: null,
    });
    if (!initialSave.ok) throw new Error(initialSave.error);
    const selectedAsset = resolveSharedAssetCatalogEntry("aurora-ice-puff");
    const resolveAsset = vi.fn().mockResolvedValue(selectedAsset);

    const result = await addHazardTypeToSavedGame({
      admin,
      userClient,
      authUserId: parent.authUserId,
      activeChildId: parent.childProfileId,
      projectId: parent.projectId,
      expectedVersionId: initialSave.versionId,
      authoritativeDocument: initialSave.document,
      descriptionTerms: ["icy puffs"],
      resolveAsset,
    });

    expect(result).toMatchObject({ ok: true });
    const resolverInput = resolveAsset.mock.calls[0]?.[0];
    expect(resolverInput?.excludedCatalogEntryIds).not.toContain(
      "jungle-vine-loop",
    );
    const loaded = await loadGameDocumentForUser(admin, {
      authUserId: parent.authUserId,
      activeChildId: parent.childProfileId,
      projectId: parent.projectId,
    });
    if (!loaded.ok || !loaded.document) {
      throw new Error(loaded.ok ? "Missing saved document." : loaded.error);
    }
    const arcade = loaded.document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    expect(arcade?.hazards?.types).toHaveLength(2);
    expect(arcade?.hazards?.types[1]?.label).toBe("Icy Puffs");
    expect(arcade?.hazards?.pool).toHaveLength(5);
    expect(arcade?.hazards?.poolCapacity).toBe(5);
    const newTypeId = arcade?.hazards?.types[1]?.id;
    const reassignedMember = arcade?.hazards?.pool.find(
      (member) => member.hazardTypeId === newTypeId,
    );
    const reassignedEntity = loaded.document.scenes
      .flatMap((scene) => scene.entities)
      .find((entity) => entity.id === reassignedMember?.entityId);
    expect(reassignedEntity).toMatchObject({
      name: "Icy Puffs",
      components: {
        visual: { mode: "asset", assetId: selectedAsset.assetIds[0] },
      },
    });
    expect(
      loaded.document.assets.some(
        (asset) =>
          asset.source?.type === "shared-warehouse" &&
          asset.source.catalogAssetId === selectedAsset.id,
      ),
    ).toBe(true);
    expect(loaded.versionId).not.toBe(initialSave.versionId);
  });

  test("rejects selected art already used by a source-less configured hazard", async () => {
    if (!parent) throw new Error("Expected test parent.");
    const document = arcadeDocument();
    const arcade = document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    const firstMember = arcade?.hazards?.pool[0];
    const hazardEntity = document.scenes
      .flatMap((scene) => scene.entities)
      .find((entity) => entity.id === firstMember?.entityId);
    const visual = hazardEntity?.components.visual;
    const visualAssetId = visual?.mode === "asset" ? visual.assetId : null;
    const manifestAsset = document.assets.find(
      (asset) => asset.id === visualAssetId,
    );
    const catalogEntryId = manifestAsset?.source?.catalogAssetId;
    if (!manifestAsset || !catalogEntryId) {
      throw new Error("Expected a sourced configured hazard asset.");
    }
    const selectedAsset = resolveSharedAssetCatalogEntry(catalogEntryId);
    delete manifestAsset.source;
    const initialSave = await saveGameDocumentForUser(admin, {
      authUserId: parent.authUserId,
      activeChildId: parent.childProfileId,
      projectId: parent.projectId,
      document,
      expectedVersionId: null,
    });
    if (!initialSave.ok) throw new Error(initialSave.error);
    const resolveAsset = vi.fn().mockResolvedValue(selectedAsset);

    const result = await addHazardTypeToSavedGame({
      admin,
      userClient,
      authUserId: parent.authUserId,
      activeChildId: parent.childProfileId,
      projectId: parent.projectId,
      expectedVersionId: initialSave.versionId,
      authoritativeDocument: initialSave.document,
      descriptionTerms: ["toasty obstacles"],
      resolveAsset,
    });

    expect(resolveAsset.mock.calls[0]?.[0].excludedCatalogEntryIds).toContain(
      catalogEntryId,
    );
    expect(result).toMatchObject({ ok: false });
    const loaded = await loadGameDocumentForUser(admin, {
      authUserId: parent.authUserId,
      activeChildId: parent.childProfileId,
      projectId: parent.projectId,
    });
    expect(loaded).toMatchObject({
      ok: true,
      versionId: initialSave.versionId,
      document: initialSave.document,
    });
  });

  test("rejects a selected asset id that conflicts with an unrelated manifest asset", async () => {
    if (!parent) throw new Error("Expected test parent.");
    const document = arcadeDocument();
    const selectedAsset = resolveSharedAssetCatalogEntry("aurora-ice-puff");
    const selectedAssetId = selectedAsset.assetIds[0]!;
    document.assets.push({
      id: selectedAssetId,
      kind: "image",
      src: "/game-engine-samples/gem.png",
      animations: [],
    });
    const decoration = document.scenes
      .flatMap((scene) => scene.entities)
      .find((entity) => entity.kind === "decoration");
    if (decoration?.components.visual?.mode !== "asset") {
      throw new Error("Expected an unrelated decoration asset.");
    }
    decoration.components.visual.assetId = selectedAssetId;
    const initialSave = await saveGameDocumentForUser(admin, {
      authUserId: parent.authUserId,
      activeChildId: parent.childProfileId,
      projectId: parent.projectId,
      document,
      expectedVersionId: null,
    });
    if (!initialSave.ok) throw new Error(initialSave.error);

    const result = await addHazardTypeToSavedGame({
      admin,
      userClient,
      authUserId: parent.authUserId,
      activeChildId: parent.childProfileId,
      projectId: parent.projectId,
      expectedVersionId: initialSave.versionId,
      authoritativeDocument: initialSave.document,
      descriptionTerms: ["icy puffs"],
      resolveAsset: vi.fn().mockResolvedValue(selectedAsset),
    });

    expect(result).toMatchObject({
      ok: false,
      error: "I couldn't add that hazard right now. Your game is unchanged.",
    });
    const loaded = await loadGameDocumentForUser(admin, {
      authUserId: parent.authUserId,
      activeChildId: parent.childProfileId,
      projectId: parent.projectId,
    });
    expect(loaded).toMatchObject({
      ok: true,
      versionId: initialSave.versionId,
      document: initialSave.document,
    });
  });

  test("returns same-type guidance before resolving a duplicate configured label", async () => {
    if (!parent) throw new Error("Expected test parent.");
    const initialSave = await saveGameDocumentForUser(admin, {
      authUserId: parent.authUserId,
      activeChildId: parent.childProfileId,
      projectId: parent.projectId,
      document: arcadeDocument(),
      expectedVersionId: null,
    });
    if (!initialSave.ok) throw new Error(initialSave.error);
    const resolveAsset = vi.fn();

    const result = await addHazardTypeToSavedGame({
      admin,
      userClient,
      authUserId: parent.authUserId,
      activeChildId: parent.childProfileId,
      projectId: parent.projectId,
      expectedVersionId: initialSave.versionId,
      authoritativeDocument: initialSave.document,
      descriptionTerms: ["burnt toasts!"],
      resolveAsset,
    });

    expect(result).toEqual({
      ok: true,
      changed: false,
      document: initialSave.document,
      guidance:
        "Burnt Toasts! is already a hazard type. Try asking to add more hazards instead.",
    });
    expect(resolveAsset).not.toHaveBeenCalled();
    const loaded = await loadGameDocumentForUser(admin, {
      authUserId: parent.authUserId,
      activeChildId: parent.childProfileId,
      projectId: parent.projectId,
    });
    expect(loaded).toMatchObject({
      ok: true,
      versionId: initialSave.versionId,
      document: initialSave.document,
    });
  });

  test("adds a pool member beside its source entity in a non-start scene", async () => {
    if (!parent) throw new Error("Expected test parent.");
    const document = adultLegacyArcadeDocument();
    const arcade = document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    const sourceMember = arcade?.hazards?.pool[0];
    if (!sourceMember) throw new Error("Expected a source hazard member.");
    moveEntitiesToSecondaryScene(document, [sourceMember.entityId]);
    const initialSave = await saveGameDocumentForUser(admin, {
      authUserId: parent.authUserId,
      activeChildId: parent.childProfileId,
      projectId: parent.projectId,
      document,
      expectedVersionId: null,
    });
    if (!initialSave.ok) throw new Error(initialSave.error);

    const result = await addHazardTypeToSavedGame({
      admin,
      userClient,
      authUserId: parent.authUserId,
      activeChildId: parent.childProfileId,
      projectId: parent.projectId,
      expectedVersionId: initialSave.versionId,
      authoritativeDocument: initialSave.document,
      descriptionTerms: ["icy puffs"],
      resolveAsset: vi
        .fn()
        .mockResolvedValue(resolveSharedAssetCatalogEntry("aurora-ice-puff")),
    });

    if (!result.ok || !result.changed) {
      throw new Error(
        result.ok ? "Expected a changed document." : result.error,
      );
    }
    const secondaryScene = result.document.scenes.find(
      (scene) => scene.id === "secondary-scene",
    );
    const resultingArcade = result.document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    const newTypeId = resultingArcade?.hazards?.types[1]?.id;
    const newMember = resultingArcade?.hazards?.pool.find(
      (member) => member.hazardTypeId === newTypeId,
    );
    expect(
      secondaryScene?.entities.some(({ id }) => id === newMember?.entityId),
    ).toBe(true);
  });

  test("reassigns a full-pool donor in its non-start scene", async () => {
    if (!parent) throw new Error("Expected test parent.");
    const document = arcadeDocument();
    const arcade = document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    const poolEntityIds = arcade?.hazards?.pool.map(({ entityId }) => entityId);
    if (!poolEntityIds) throw new Error("Expected a full hazard pool.");
    moveEntitiesToSecondaryScene(document, poolEntityIds);
    const initialSave = await saveGameDocumentForUser(admin, {
      authUserId: parent.authUserId,
      activeChildId: parent.childProfileId,
      projectId: parent.projectId,
      document,
      expectedVersionId: null,
    });
    if (!initialSave.ok) throw new Error(initialSave.error);

    const result = await addHazardTypeToSavedGame({
      admin,
      userClient,
      authUserId: parent.authUserId,
      activeChildId: parent.childProfileId,
      projectId: parent.projectId,
      expectedVersionId: initialSave.versionId,
      authoritativeDocument: initialSave.document,
      descriptionTerms: ["icy puffs"],
      resolveAsset: vi
        .fn()
        .mockResolvedValue(resolveSharedAssetCatalogEntry("aurora-ice-puff")),
    });

    if (!result.ok || !result.changed) {
      throw new Error(
        result.ok ? "Expected a changed document." : result.error,
      );
    }
    const resultingArcade = result.document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    const newTypeId = resultingArcade?.hazards?.types[1]?.id;
    const reassignedMember = resultingArcade?.hazards?.pool.find(
      (member) => member.hazardTypeId === newTypeId,
    );
    const secondaryScene = result.document.scenes.find(
      (scene) => scene.id === "secondary-scene",
    );
    expect(
      secondaryScene?.entities.find(
        ({ id }) => id === reassignedMember?.entityId,
      ),
    ).toMatchObject({
      name: "Icy Puffs",
      components: {
        visual: {
          assetId:
            resolveSharedAssetCatalogEntry("aurora-ice-puff").assetIds[0],
        },
      },
    });
  });

  test("rejects a full-pool asset that does not fit the donor scene", async () => {
    if (!parent) throw new Error("Expected test parent.");
    const document = arcadeDocument();
    const arcade = document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    const donor = arcade?.hazards?.pool.at(-1);
    if (!donor) throw new Error("Expected a full-pool donor.");
    moveEntitiesToSecondaryScene(document, [donor.entityId]);
    const secondaryScene = document.scenes.find(
      (scene) => scene.id === "secondary-scene",
    );
    if (!secondaryScene) throw new Error("Expected a secondary scene.");
    secondaryScene.world.size = { width: 46, height: 46 };
    const donorEntity = secondaryScene.entities.find(
      (entity) => entity.id === donor.entityId,
    );
    if (
      !donorEntity?.components.transform ||
      !donorEntity.components.fallingMotion ||
      !donorEntity.components.spawner
    ) {
      throw new Error("Expected a movable full-pool donor.");
    }
    donorEntity.components.transform.position = { x: 1, y: 1 };
    donorEntity.components.fallingMotion = {
      ...donorEntity.components.fallingMotion,
      bottomY: 46,
      laneX: 1,
      resetY: -44,
    };
    donorEntity.components.spawner = {
      ...donorEntity.components.spawner,
      lanes: [1],
    };
    const initialSave = await saveGameDocumentForUser(admin, {
      authUserId: parent.authUserId,
      activeChildId: parent.childProfileId,
      projectId: parent.projectId,
      document,
      expectedVersionId: null,
    });
    if (!initialSave.ok) throw new Error(initialSave.error);

    const result = await addHazardTypeToSavedGame({
      admin,
      userClient,
      authUserId: parent.authUserId,
      activeChildId: parent.childProfileId,
      projectId: parent.projectId,
      expectedVersionId: initialSave.versionId,
      authoritativeDocument: initialSave.document,
      descriptionTerms: ["icy puffs"],
      resolveAsset: vi
        .fn()
        .mockResolvedValue(resolveSharedAssetCatalogEntry("aurora-ice-puff")),
    });

    expect(result).toMatchObject({
      ok: false,
      error: "I couldn't add that hazard right now. Your game is unchanged.",
    });
    const loaded = await loadGameDocumentForUser(admin, {
      authUserId: parent.authUserId,
      activeChildId: parent.childProfileId,
      projectId: parent.projectId,
    });
    expect(loaded).toMatchObject({
      ok: true,
      versionId: initialSave.versionId,
      document: initialSave.document,
    });
  });

  test("preserves effective concurrency when an adult legacy pool grows", async () => {
    if (!parent) throw new Error("Expected test parent.");
    const document = adultLegacyArcadeDocument();
    const initialSave = await saveGameDocumentForUser(admin, {
      authUserId: parent.authUserId,
      activeChildId: parent.childProfileId,
      projectId: parent.projectId,
      document,
      expectedVersionId: null,
    });
    if (!initialSave.ok) throw new Error(initialSave.error);

    const result = await addHazardTypeToSavedGame({
      admin,
      userClient,
      authUserId: parent.authUserId,
      activeChildId: parent.childProfileId,
      projectId: parent.projectId,
      expectedVersionId: initialSave.versionId,
      authoritativeDocument: initialSave.document,
      descriptionTerms: ["icy puffs"],
      resolveAsset: vi
        .fn()
        .mockResolvedValue(resolveSharedAssetCatalogEntry("aurora-ice-puff")),
    });

    if (!result.ok || !result.changed) {
      throw new Error(
        result.ok ? "Expected a changed document." : result.error,
      );
    }
    const arcade = result.document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    expect(arcade).toMatchObject({
      difficulty: { preset: "normal" },
      hazards: {
        poolCapacity: 2,
        pool: expect.arrayContaining([
          expect.objectContaining({
            hazardTypeId: arcade?.hazards?.types[1]?.id,
          }),
        ]),
        tuning: { maxConcurrent: 1 },
      },
    });
  });

  test("admits one once-scaled protected member for a legacy young pool and keeps later saves idempotent", async () => {
    if (!parent) throw new Error("Expected test parent.");
    const { error: ageError } = await admin
      .from("child_profiles")
      .update({
        age_bracket: "7-9",
        birth_year: new Date().getFullYear() - 6,
      })
      .eq("id", parent.childProfileId);
    if (ageError) throw new Error(ageError.message);
    const document = youngLegacyArcadeDocument();
    const initialSave = await saveGameDocumentForUser(admin, {
      authUserId: parent.authUserId,
      activeChildId: parent.childProfileId,
      projectId: parent.projectId,
      document,
      expectedVersionId: null,
      trustedYoungArcadeInitialBaseline:
        createTrustedYoungArcadeInitialBaseline(document),
    });
    if (!initialSave.ok) throw new Error(initialSave.error);
    const selectedAsset = resolveSharedAssetCatalogEntry("aurora-ice-puff");

    const result = await addHazardTypeToSavedGame({
      admin,
      userClient,
      authUserId: parent.authUserId,
      activeChildId: parent.childProfileId,
      projectId: parent.projectId,
      expectedVersionId: initialSave.versionId,
      authoritativeDocument: initialSave.document,
      descriptionTerms: ["icy puffs"],
      resolveAsset: vi.fn().mockResolvedValue(selectedAsset),
    });

    expect(result.ok).toBe(true);
    if (!result.ok || !result.changed) {
      throw new Error(
        result.ok ? "Expected a changed document." : result.error,
      );
    }
    const arcade = result.document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    const newMember = arcade?.hazards?.pool.find(
      (member) => member.hazardTypeId === arcade.hazards?.types[1]?.id,
    );
    const newEntity = result.document.scenes
      .flatMap((scene) => scene.entities)
      .find((entity) => entity.id === newMember?.entityId);
    expect(arcade).toMatchObject({
      difficulty: {
        preset: "easy",
        speedMultiplier: 0.75,
        spawnRateMultiplier: 0.8,
      },
      hazards: {
        poolCapacity: 2,
        tuning: { maxConcurrent: 1, movementVariety: "straight-only" },
      },
    });
    expect(newEntity?.components.transform?.size).toEqual({
      width: Math.round(selectedAsset.defaultSize.width * 0.82),
      height: Math.round(selectedAsset.defaultSize.height * 0.82),
    });
    expect(newEntity?.components.collider).toMatchObject({
      size: newEntity?.components.transform?.size,
    });

    const repeatedSave = await saveGameDocumentForUser(admin, {
      authUserId: parent.authUserId,
      activeChildId: parent.childProfileId,
      projectId: parent.projectId,
      document: result.document,
      expectedVersionId: result.versionId,
    });
    expect(repeatedSave.ok).toBe(true);
    if (!repeatedSave.ok) throw new Error(repeatedSave.error);
    const repeatedEntity = repeatedSave.document.scenes
      .flatMap((scene) => scene.entities)
      .find((entity) => entity.id === newMember?.entityId);
    expect(repeatedEntity?.components.transform?.size).toEqual(
      newEntity?.components.transform?.size,
    );
  });

  test("keeps once-scaled geometry when a young full pool is rebalanced to a third type", async () => {
    if (!parent) throw new Error("Expected test parent.");
    const { error: ageError } = await admin
      .from("child_profiles")
      .update({
        age_bracket: "7-9",
        birth_year: new Date().getFullYear() - 6,
      })
      .eq("id", parent.childProfileId);
    if (ageError) throw new Error(ageError.message);
    const document = youngArcadeDocumentWithTwoHazardTypes();
    const initialSave = await saveGameDocumentForUser(admin, {
      authUserId: parent.authUserId,
      activeChildId: parent.childProfileId,
      projectId: parent.projectId,
      document,
      expectedVersionId: null,
      trustedYoungArcadeInitialBaseline:
        createTrustedYoungArcadeInitialBaseline(document),
    });
    if (!initialSave.ok) throw new Error(initialSave.error);
    const selectedAsset = resolveSharedAssetCatalogEntry("aurora-ice-puff");

    const result = await addHazardTypeToSavedGame({
      admin,
      userClient,
      authUserId: parent.authUserId,
      activeChildId: parent.childProfileId,
      projectId: parent.projectId,
      expectedVersionId: initialSave.versionId,
      authoritativeDocument: initialSave.document,
      descriptionTerms: ["icy puffs"],
      resolveAsset: vi.fn().mockResolvedValue(selectedAsset),
    });

    if (!result.ok || !result.changed) {
      throw new Error(
        result.ok ? "Expected a changed document." : result.error,
      );
    }
    const arcade = result.document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    const newTypeId = arcade?.hazards?.types[2]?.id;
    const reassignedMember = arcade?.hazards?.pool.find(
      (member) => member.hazardTypeId === newTypeId,
    );
    const reassignedEntity = result.document.scenes
      .flatMap((scene) => scene.entities)
      .find((entity) => entity.id === reassignedMember?.entityId);
    const expectedSize = {
      width: Math.round(selectedAsset.defaultSize.width * 0.82),
      height: Math.round(selectedAsset.defaultSize.height * 0.82),
    };
    expect(arcade?.hazards?.pool).toHaveLength(5);
    expect(reassignedEntity?.components.transform?.size).toEqual(expectedSize);
    expect(reassignedEntity?.components.collider).toMatchObject({
      size: expectedSize,
    });

    const repeatedSave = await saveGameDocumentForUser(admin, {
      authUserId: parent.authUserId,
      activeChildId: parent.childProfileId,
      projectId: parent.projectId,
      document: result.document,
      expectedVersionId: result.versionId,
    });
    if (!repeatedSave.ok) throw new Error(repeatedSave.error);
    const repeatedEntity = repeatedSave.document.scenes
      .flatMap((scene) => scene.entities)
      .find((entity) => entity.id === reassignedMember?.entityId);
    expect(repeatedEntity?.components.transform?.size).toEqual(expectedSize);
    expect(repeatedEntity?.components.collider).toMatchObject({
      size: expectedSize,
    });
  });

  test("rejects unsafe provider terms before resolving or writing", async () => {
    if (!parent) throw new Error("Expected test parent.");
    const initialSave = await saveGameDocumentForUser(admin, {
      authUserId: parent.authUserId,
      activeChildId: parent.childProfileId,
      projectId: parent.projectId,
      document: arcadeDocument(),
      expectedVersionId: null,
    });
    if (!initialSave.ok) throw new Error(initialSave.error);
    const resolveAsset = vi.fn();

    const result = await addHazardTypeToSavedGame({
      admin,
      userClient,
      authUserId: parent.authUserId,
      activeChildId: parent.childProfileId,
      projectId: parent.projectId,
      expectedVersionId: initialSave.versionId,
      authoritativeDocument: initialSave.document,
      descriptionTerms: ["bloody spikes"],
      resolveAsset,
    });

    expect(result).toMatchObject({ ok: false });
    expect(resolveAsset).not.toHaveBeenCalled();
    const loaded = await loadGameDocumentForUser(admin, {
      authUserId: parent.authUserId,
      activeChildId: parent.childProfileId,
      projectId: parent.projectId,
    });
    expect(loaded).toMatchObject({
      ok: true,
      versionId: initialSave.versionId,
      document: initialSave.document,
    });
  });

  test("returns bounded fourth-type guidance without resolving or writing", async () => {
    if (!parent) throw new Error("Expected test parent.");
    const document = arcadeDocumentWithThreeHazardTypes();
    const initialSave = await saveGameDocumentForUser(admin, {
      authUserId: parent.authUserId,
      activeChildId: parent.childProfileId,
      projectId: parent.projectId,
      document,
      expectedVersionId: null,
    });
    if (!initialSave.ok) throw new Error(initialSave.error);
    const resolveAsset = vi.fn();

    const result = await addHazardTypeToSavedGame({
      admin,
      userClient,
      authUserId: parent.authUserId,
      activeChildId: parent.childProfileId,
      projectId: parent.projectId,
      expectedVersionId: initialSave.versionId,
      authoritativeDocument: initialSave.document,
      descriptionTerms: ["falling branches"],
      resolveAsset,
    });

    expect(result).toEqual({
      ok: true,
      changed: false,
      document: initialSave.document,
      guidance: "This game already has the maximum of three hazard types.",
    });
    expect(resolveAsset).not.toHaveBeenCalled();
    const loaded = await loadGameDocumentForUser(admin, {
      authUserId: parent.authUserId,
      activeChildId: parent.childProfileId,
      projectId: parent.projectId,
    });
    expect(loaded).toMatchObject({
      ok: true,
      versionId: initialSave.versionId,
      document: initialSave.document,
    });
  });

  test("rejects a forged trusted baseline token without writing a young hazard member", async () => {
    if (!parent) throw new Error("Expected test parent.");
    const { error: ageError } = await admin
      .from("child_profiles")
      .update({
        age_bracket: "7-9",
        birth_year: new Date().getFullYear() - 6,
      })
      .eq("id", parent.childProfileId);
    if (ageError) throw new Error(ageError.message);
    const document = youngLegacyArcadeDocument();
    const initialSave = await saveGameDocumentForUser(admin, {
      authUserId: parent.authUserId,
      activeChildId: parent.childProfileId,
      projectId: parent.projectId,
      document,
      expectedVersionId: null,
      trustedYoungArcadeInitialBaseline:
        createTrustedYoungArcadeInitialBaseline(document),
    });
    if (!initialSave.ok) throw new Error(initialSave.error);
    const forgedCandidate = addForgedYoungHazardMember(initialSave.document);

    const forgedSave = await saveGameDocumentForUser(admin, {
      authUserId: parent.authUserId,
      activeChildId: parent.childProfileId,
      projectId: parent.projectId,
      document: forgedCandidate,
      expectedVersionId: initialSave.versionId,
      trustedYoungArcadeHazardTypeAdditionBaseline:
        {} as TrustedYoungArcadeHazardTypeAdditionBaseline,
    });

    expect(forgedSave).toMatchObject({
      ok: false,
      error: "Could not verify this game's age settings.",
    });
    const loaded = await loadGameDocumentForUser(admin, {
      authUserId: parent.authUserId,
      activeChildId: parent.childProfileId,
      projectId: parent.projectId,
    });
    expect(loaded).toMatchObject({
      ok: true,
      versionId: initialSave.versionId,
      document: initialSave.document,
    });
  });

  test("keeps one saved version across confidence, manifest-copy, and validation failures", async () => {
    if (!parent) throw new Error("Expected test parent.");
    const initialSave = await saveGameDocumentForUser(admin, {
      authUserId: parent.authUserId,
      activeChildId: parent.childProfileId,
      projectId: parent.projectId,
      document: arcadeDocument(),
      expectedVersionId: null,
    });
    if (!initialSave.ok) throw new Error(initialSave.error);
    const selectedAsset = resolveSharedAssetCatalogEntry("aurora-ice-puff");
    const resolvers = [
      vi.fn().mockResolvedValue(null),
      vi.fn().mockResolvedValue({ ...selectedAsset, id: "missing-entry" }),
      vi.fn().mockResolvedValue({
        ...selectedAsset,
        defaultSize: { width: 100_000, height: 100_000 },
      }),
    ];

    for (const resolveAsset of resolvers) {
      const result = await addHazardTypeToSavedGame({
        admin,
        userClient,
        authUserId: parent.authUserId,
        activeChildId: parent.childProfileId,
        projectId: parent.projectId,
        expectedVersionId: initialSave.versionId,
        authoritativeDocument: initialSave.document,
        descriptionTerms: ["icy puffs"],
        resolveAsset,
      });
      expect(result).toMatchObject({ ok: false });
      const loaded = await loadGameDocumentForUser(admin, {
        authUserId: parent.authUserId,
        activeChildId: parent.childProfileId,
        projectId: parent.projectId,
      });
      expect(loaded).toMatchObject({
        ok: true,
        versionId: initialSave.versionId,
        document: initialSave.document,
      });
    }
  });

  test("rechecks revoked consent before resolving or writing", async () => {
    if (!parent) throw new Error("Expected test parent.");
    const initialSave = await saveGameDocumentForUser(admin, {
      authUserId: parent.authUserId,
      activeChildId: parent.childProfileId,
      projectId: parent.projectId,
      document: arcadeDocument(),
      expectedVersionId: null,
    });
    if (!initialSave.ok) throw new Error(initialSave.error);
    const { error: revokeError } = await admin.from("consent_records").insert({
      account_id: parent.accountId,
      child_profile_id: parent.childProfileId,
      scopes: ["ai_logging"],
      policy_version: "test-revocation",
      mechanism: "email_verify",
      revoked_at: new Date().toISOString(),
    });
    if (revokeError) throw new Error(revokeError.message);
    const resolveAsset = vi.fn();

    const result = await addHazardTypeToSavedGame({
      admin,
      userClient,
      authUserId: parent.authUserId,
      activeChildId: parent.childProfileId,
      projectId: parent.projectId,
      expectedVersionId: initialSave.versionId,
      authoritativeDocument: initialSave.document,
      descriptionTerms: ["icy puffs"],
      resolveAsset,
    });

    expect(result).toMatchObject({
      ok: false,
      error: "Chatty is disabled until AI logging consent is granted.",
    });
    expect(resolveAsset).not.toHaveBeenCalled();
    const loaded = await loadGameDocumentForUser(admin, {
      authUserId: parent.authUserId,
      activeChildId: parent.childProfileId,
      projectId: parent.projectId,
    });
    expect(loaded).toMatchObject({
      ok: true,
      versionId: initialSave.versionId,
      document: initialSave.document,
    });
  });

  test("does not add a hazard when the optimistic persistence version is stale", async () => {
    if (!parent) throw new Error("Expected test parent.");
    const initialSave = await saveGameDocumentForUser(admin, {
      authUserId: parent.authUserId,
      activeChildId: parent.childProfileId,
      projectId: parent.projectId,
      document: arcadeDocument(),
      expectedVersionId: null,
    });
    if (!initialSave.ok) throw new Error(initialSave.error);
    const newerDocument = structuredClone(initialSave.document);
    newerDocument.title = "Newer title";
    const newerSave = await saveGameDocumentForUser(admin, {
      authUserId: parent.authUserId,
      activeChildId: parent.childProfileId,
      projectId: parent.projectId,
      document: newerDocument,
      expectedVersionId: initialSave.versionId,
    });
    if (!newerSave.ok) throw new Error(newerSave.error);

    const result = await addHazardTypeToSavedGame({
      admin,
      userClient,
      authUserId: parent.authUserId,
      activeChildId: parent.childProfileId,
      projectId: parent.projectId,
      expectedVersionId: initialSave.versionId,
      authoritativeDocument: initialSave.document,
      descriptionTerms: ["icy puffs"],
      resolveAsset: vi
        .fn()
        .mockResolvedValue(resolveSharedAssetCatalogEntry("aurora-ice-puff")),
    });

    expect(result).toMatchObject({
      ok: false,
      error:
        "This game changed while you were editing. Reload it and try again.",
    });
    const loaded = await loadGameDocumentForUser(admin, {
      authUserId: parent.authUserId,
      activeChildId: parent.childProfileId,
      projectId: parent.projectId,
    });
    expect(loaded).toMatchObject({
      ok: true,
      versionId: newerSave.versionId,
      document: newerSave.document,
    });
  });
});

async function createParentWithProject(): Promise<Parent> {
  const email = `hazard-type-addition-${randomUUID()}@fms.local`;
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
      birth_year: new Date().getFullYear() - 10,
    })
    .select("id")
    .single();
  if (childError || !child) {
    throw new Error(`insert child failed: ${childError?.message}`);
  }

  const { data: pseudonym, error: pseudonymError } = await admin
    .from("user_pseudonyms")
    .insert({ child_profile_id: child.id })
    .select("pseudonym_id")
    .single();
  if (pseudonymError || !pseudonym) {
    throw new Error(`insert pseudonym failed: ${pseudonymError?.message}`);
  }

  await admin.auth.admin.updateUserById(userData.user.id, {
    app_metadata: { active_child_profile_id: child.id },
  });

  const { data: project, error: projectError } = await admin
    .from("projects")
    .insert({
      pseudonym_id: pseudonym.pseudonym_id,
      name: "Hazard type addition",
      genre: "top_down",
      template_id: "pixi-catch-avoid-arcade",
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
    pseudonymId: pseudonym.pseudonym_id,
    projectId: project.id,
    email,
  };
}

async function authedClient(email: string): Promise<SupabaseClient> {
  const client = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw new Error(error.message);
  return client;
}

async function grantAiLoggingConsent(parent: Parent): Promise<void> {
  const { error } = await admin.from("consent_records").insert({
    account_id: parent.accountId,
    child_profile_id: parent.childProfileId,
    scopes: ["ai_logging"],
    policy_version: "test",
    mechanism: "email_verify",
  });
  if (error) throw new Error(`insert consent failed: ${error.message}`);
}

function arcadeDocument() {
  const outcome = buildStarterPromptCreationOutcome({
    gameName: "Bakery Catch",
    prompt: "catch berry tarts and avoid burnt toast",
    ageBand: "11-13",
  });
  if (outcome.kind !== "create") {
    throw new Error("Expected arcade starter creation.");
  }
  return outcome.document;
}

function youngLegacyArcadeDocument() {
  const outcome = buildStarterPromptCreationOutcome({
    gameName: "Young Bakery Catch",
    prompt: "catch berry tarts and avoid burnt toast",
    ageBand: "5-7",
  });
  if (outcome.kind !== "create") {
    throw new Error("Expected young arcade starter creation.");
  }
  const arcade = outcome.document.systems.find(
    (system) => system.id === "arcade-loop",
  );
  if (arcade?.id !== "arcade-loop" || !arcade.hazards) {
    throw new Error("Expected young arcade hazards.");
  }
  const [member] = arcade.hazards.pool;
  if (!member) throw new Error("Expected a young hazard pool member.");
  const removedIds = new Set(
    arcade.hazards.pool.slice(1).map((candidate) => candidate.entityId),
  );
  arcade.hazards.pool = [member];
  arcade.hazards.poolCapacity = 1;
  for (const scene of outcome.document.scenes) {
    scene.entities = scene.entities.filter(
      (entity) => !removedIds.has(entity.id),
    );
  }
  return outcome.document;
}

function adultLegacyArcadeDocument() {
  const document = arcadeDocument();
  const arcade = document.systems.find((system) => system.id === "arcade-loop");
  if (arcade?.id !== "arcade-loop" || !arcade.hazards) {
    throw new Error("Expected adult arcade hazards.");
  }
  const [member] = arcade.hazards.pool;
  if (!member) throw new Error("Expected an adult hazard pool member.");
  const removedIds = new Set(
    arcade.hazards.pool.slice(1).map((candidate) => candidate.entityId),
  );
  arcade.hazards.pool = [member];
  arcade.hazards.poolCapacity = 1;
  arcade.hazards.tuning = undefined;
  for (const scene of document.scenes) {
    scene.entities = scene.entities.filter(
      (entity) => !removedIds.has(entity.id),
    );
  }
  return document;
}

function moveEntitiesToSecondaryScene(
  document: ReturnType<typeof arcadeDocument>,
  entityIds: readonly string[],
): void {
  const startScene = document.scenes.find(
    (scene) => scene.id === document.startSceneId,
  );
  if (!startScene) throw new Error("Expected a start scene.");
  const movedIds = new Set(entityIds);
  const movedEntities = startScene.entities.filter((entity) =>
    movedIds.has(entity.id),
  );
  if (movedEntities.length !== movedIds.size) {
    throw new Error("Expected every moved entity in the start scene.");
  }
  startScene.entities = startScene.entities.filter(
    (entity) => !movedIds.has(entity.id),
  );
  document.scenes.push({
    ...structuredClone(startScene),
    id: "secondary-scene",
    name: "Secondary Scene",
    entities: movedEntities,
  });
}

function youngArcadeDocumentWithTwoHazardTypes() {
  const document = buildStarterPromptCreationOutcome({
    gameName: "Young Bakery Catch",
    prompt: "catch berry tarts and avoid burnt toast",
    ageBand: "5-7",
  });
  if (document.kind !== "create") {
    throw new Error("Expected young arcade starter creation.");
  }
  const arcade = document.document.systems.find(
    (system) => system.id === "arcade-loop",
  );
  if (arcade?.id !== "arcade-loop" || !arcade.hazards) {
    throw new Error("Expected young arcade hazards.");
  }
  const secondType = {
    ...structuredClone(arcade.hazards.types[0]!),
    id: "second-young-hazard-type",
    label: "Snowballs",
  };
  arcade.hazards.types.push(secondType);
  arcade.hazards.pool[arcade.hazards.pool.length - 1]!.hazardTypeId =
    secondType.id;
  return document.document;
}

function arcadeDocumentWithThreeHazardTypes() {
  const document = arcadeDocument();
  const arcade = document.systems.find((system) => system.id === "arcade-loop");
  if (arcade?.id !== "arcade-loop" || !arcade.hazards) {
    throw new Error("Expected arcade hazards.");
  }
  const source = arcade.hazards.types[0]!;
  const second = {
    ...structuredClone(source),
    id: "second-type",
    label: "Snowballs",
  };
  const third = {
    ...structuredClone(source),
    id: "third-type",
    label: "Icy Gusts",
  };
  arcade.hazards.types.push(second, third);
  arcade.hazards.pool[1]!.hazardTypeId = second.id;
  arcade.hazards.pool[2]!.hazardTypeId = third.id;
  return document;
}

function addForgedYoungHazardMember(
  document: ReturnType<typeof youngLegacyArcadeDocument>,
) {
  const candidate = structuredClone(document);
  const arcade = candidate.systems.find(
    (system) => system.id === "arcade-loop",
  );
  const scene = candidate.scenes.find(
    (entry) => entry.id === candidate.startSceneId,
  );
  if (arcade?.id !== "arcade-loop" || !arcade.hazards || !scene) {
    throw new Error("Expected young arcade hazards.");
  }
  const sourceType = arcade.hazards.types[0]!;
  const sourceMember = arcade.hazards.pool[0]!;
  const sourceEntity = scene.entities.find(
    (entity) => entity.id === sourceMember.entityId,
  );
  if (!sourceEntity?.components.spawner) {
    throw new Error("Expected a young hazard entity.");
  }
  arcade.hazards.types.push({
    ...structuredClone(sourceType),
    id: "forged-hazard-type",
    label: "Forged Hazard",
  });
  const forgedEntity = structuredClone(sourceEntity);
  forgedEntity.id = "forged-hazard-member";
  forgedEntity.components.spawner!.seed = "forged-hazard-seed";
  scene.entities.push(forgedEntity);
  arcade.hazards.pool.push({
    entityId: forgedEntity.id,
    hazardTypeId: "forged-hazard-type",
  });
  arcade.hazards.poolCapacity = 2;
  return candidate;
}
