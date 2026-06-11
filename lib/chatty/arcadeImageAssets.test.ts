import { describe, expect, it } from "vitest";

import { buildStarterPromptCreationOutcome } from "@/lib/starter-prompts/starterGeneration";

import { applyGeneratedArcadeAsset } from "./arcadeImageAssets";

const publicUrl =
  "https://example.supabase.co/storage/v1/object/public/game-assets/projects/project-1/asset.png";

describe("applyGeneratedArcadeAsset", () => {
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
    const withCollectible = applyGeneratedArcadeAsset({
      document: withPlayer.document,
      publicUrl: publicUrl.replace("asset.png", "gem.png"),
      role: "collectible",
    });
    const withHazard = applyGeneratedArcadeAsset({
      document: withCollectible.document,
      publicUrl: publicUrl.replace("asset.png", "hazard.png"),
      role: "hazard",
    });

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
});
