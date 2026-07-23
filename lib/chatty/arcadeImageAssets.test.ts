import { describe, expect, it } from "vitest";

import { findArcadeVisualTargetEntities } from "@/lib/game-engine/arcadeVisualTargets";
import { normalizeGameDocument } from "@/lib/game-engine/document";
import { buildStarterPromptCreationOutcome } from "@/lib/starter-prompts/starterGeneration";

import { applyGeneratedArcadeAsset } from "./arcadeImageAssets";

const publicUrl =
  "https://example.supabase.co/storage/v1/object/public/game-assets/projects/project-1/asset.png";

describe("applyGeneratedArcadeAsset", () => {
  it("uses player control as the shared and generated arcade player target", () => {
    const outcome = buildStarterPromptCreationOutcome({
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
      gameName: "Star Catcher",
    });
    if (outcome.kind !== "create") {
      throw new Error(`Expected catch/avoid starter, got ${outcome.kind}`);
    }
    const player = outcome.document.scenes
      .flatMap((scene) => scene.entities)
      .find((entity) => entity.components.playerControl);
    if (!player) {
      throw new Error("Expected an arcade player-control entity.");
    }
    player.kind = "decoration";

    const generated = applyGeneratedArcadeAsset({
      document: outcome.document,
      publicUrl,
      role: "arcade-player-object",
    });
    expect(generated.ok).toBe(true);
    if (!generated.ok) {
      throw new Error(generated.error);
    }
    const generatedPlayer = generated.document.scenes
      .flatMap((scene) => scene.entities)
      .find((entity) => entity.id === player.id);
    expect(generatedPlayer?.components.visual).toEqual(
      expect.objectContaining({ assetId: generated.assetId }),
    );

    const startScene = outcome.document.scenes.find(
      (scene) => scene.id === outcome.document.startSceneId,
    );
    expect(startScene).toBeDefined();
    expect(
      startScene
        ? findArcadeVisualTargetEntities(
            startScene,
            "arcade-player-object",
          ).map((entity) => entity.id)
        : [],
    ).toEqual([player.id]);
  });

  it("applies generated arcade assets to matching player, collectible, and hazard roles", () => {
    const outcome = buildStarterPromptCreationOutcome({
      prompt: "make a rocket dodge astroids and get space gems",
      ageBand: "5-7",
      gameName: "Space Gems",
    });
    if (outcome.kind !== "create") {
      throw new Error(`Expected dodge/collect starter, got ${outcome.kind}`);
    }

    const withPlayer = applyGeneratedArcadeAsset({
      document: outcome.document,
      publicUrl,
      role: "arcade-player-object",
    });
    expect(withPlayer.ok).toBe(true);
    if (!withPlayer.ok) {
      throw new Error(withPlayer.error);
    }
    const withCollectible = applyGeneratedArcadeAsset({
      document: withPlayer.document,
      publicUrl: publicUrl.replace("asset.png", "gem.png"),
      role: "collectible",
    });
    expect(withCollectible.ok).toBe(true);
    if (!withCollectible.ok) {
      throw new Error(withCollectible.error);
    }
    const withHazard = applyGeneratedArcadeAsset({
      document: withCollectible.document,
      publicUrl: publicUrl.replace("asset.png", "hazard.png"),
      role: "hazard",
    });
    expect(withHazard.ok).toBe(true);
    if (!withHazard.ok) {
      throw new Error(withHazard.error);
    }

    const scene = withHazard.document.scenes.find(
      (candidate) => candidate.id === withHazard.document.startSceneId,
    );
    const player = scene?.entities.find((entity) => entity.kind === "player");
    const collectible = scene?.entities.find(
      (entity) => entity.kind === "collectible",
    );
    const hazard = scene?.entities.find((entity) => entity.kind === "hazard");

    expect(withPlayer.assetId).toBe("generated-arcade-player-object-01");
    expect(withCollectible.assetId).toBe("generated-collectible-01");
    expect(withHazard.assetId).toBe("generated-hazard-01");
    expect(player?.components.visual).toEqual({
      mode: "asset",
      assetId: "generated-arcade-player-object-01",
      opacity: 1,
    });
    expect(collectible?.components.visual).toEqual({
      mode: "asset",
      assetId: "generated-collectible-01",
      opacity: 1,
    });
    expect(hazard?.components.visual).toEqual({
      mode: "asset",
      assetId: "generated-hazard-01",
      opacity: 1,
    });
    expect(
      withHazard.document.assets.map((asset) => ({
        id: asset.id,
        role: asset.source?.role,
        styleContract: asset.source?.styleContract,
      })),
    ).toEqual(
      expect.arrayContaining([
        {
          id: "generated-arcade-player-object-01",
          role: "arcade-player-object",
          styleContract: "pixi-overhead-arcade-v1",
        },
        {
          id: "generated-collectible-01",
          role: "collectible",
          styleContract: "pixi-overhead-arcade-v1",
        },
        {
          id: "generated-hazard-01",
          role: "hazard",
          styleContract: "pixi-overhead-arcade-v1",
        },
      ]),
    );
  });

  it("adds generated arcade backgrounds behind the playable entities", () => {
    const outcome = buildStarterPromptCreationOutcome({
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
      gameName: "Star Catcher",
    });
    if (outcome.kind !== "create") {
      throw new Error(`Expected catch/avoid starter, got ${outcome.kind}`);
    }

    const result = applyGeneratedArcadeAsset({
      document: outcome.document,
      publicUrl: publicUrl.replace("asset.png", "background.png"),
      role: "background",
    });
    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.error);
    }

    const scene = result.document.scenes.find(
      (candidate) => candidate.id === result.document.startSceneId,
    );
    const background = scene?.entities.find(
      (entity) => entity.id === "generated-arcade-background",
    );

    expect(result.assetId).toBe("generated-background-01");
    expect(result.document.assets).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "generated-background-01",
          src: publicUrl.replace("asset.png", "background.png"),
          source: expect.objectContaining({
            role: "background",
            styleContract: "pixi-overhead-arcade-v1",
          }),
        }),
      ]),
    );
    expect(background?.components.transform).toEqual({
      position: { x: 0, y: 0 },
      size: scene?.world.size,
      layer: 0,
    });
    expect(background?.components.visual).toEqual({
      mode: "asset",
      assetId: "generated-background-01",
      opacity: 1,
    });
  });

  it("places generated arcade backgrounds behind maze terrain", () => {
    const outcome = buildStarterPromptCreationOutcome({
      prompt: "make a game where a fish swims and eats tiny dots",
      ageBand: "8-10",
      gameName: "Dot Reef",
    });
    if (outcome.kind !== "create") {
      throw new Error(`Expected maze-dot starter, got ${outcome.kind}`);
    }

    const result = applyGeneratedArcadeAsset({
      document: outcome.document,
      publicUrl: publicUrl.replace("asset.png", "background.png"),
      role: "background",
    });
    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.error);
    }

    const scene = result.document.scenes.find(
      (candidate) => candidate.id === result.document.startSceneId,
    );
    const background = scene?.entities.find(
      (entity) => entity.id === "generated-arcade-background",
    );

    expect(scene?.terrain).toBeDefined();
    expect(background?.components.transform?.layer).toBeLessThan(
      scene?.terrain?.layer ?? 0,
    );

    const normalized = normalizeGameDocument(result.document);
    expect(normalized.ok).toBe(true);

    const lowerBoundTerrainDocument = {
      ...outcome.document,
      scenes: outcome.document.scenes.map((candidate) =>
        candidate.id === outcome.document.startSceneId && candidate.terrain
          ? {
              ...candidate,
              terrain: {
                ...candidate.terrain,
                layer: -1000,
              },
            }
          : candidate,
      ),
    };
    const lowerBoundResult = applyGeneratedArcadeAsset({
      document: lowerBoundTerrainDocument,
      publicUrl: publicUrl.replace("asset.png", "deep-background.png"),
      role: "background",
    });
    expect(lowerBoundResult.ok).toBe(true);
    if (!lowerBoundResult.ok) {
      throw new Error(lowerBoundResult.error);
    }
    const lowerBoundScene = lowerBoundResult.document.scenes.find(
      (candidate) => candidate.id === lowerBoundResult.document.startSceneId,
    );
    const lowerBoundBackground = lowerBoundScene?.entities.find(
      (entity) => entity.id === "generated-arcade-background",
    );
    expect(lowerBoundBackground?.components.transform?.layer).toBe(-1001);

    const normalizedLowerBound = normalizeGameDocument(
      lowerBoundResult.document,
    );
    expect(normalizedLowerBound.ok).toBe(true);
  });

  it("rejects unsupported arcade projectile and effect image roles", () => {
    const outcome = buildStarterPromptCreationOutcome({
      prompt:
        "make a space ship game where I shoot bubbles at comets and save moons",
      ageBand: "8-10",
      gameName: "Bubble Stars",
    });
    if (outcome.kind !== "create") {
      throw new Error(`Expected soft-shooter starter, got ${outcome.kind}`);
    }

    expect(
      applyGeneratedArcadeAsset({
        document: outcome.document,
        publicUrl: publicUrl.replace("asset.png", "projectile.png"),
        role: "projectile",
      }),
    ).toEqual({
      ok: false,
      error: "Generated arcade projectile images are not supported yet.",
    });
    expect(
      applyGeneratedArcadeAsset({
        document: outcome.document,
        publicUrl: publicUrl.replace("asset.png", "effect.png"),
        role: "effect",
      }),
    ).toEqual({
      ok: false,
      error: "Generated arcade effect images are not supported yet.",
    });
  });
});
