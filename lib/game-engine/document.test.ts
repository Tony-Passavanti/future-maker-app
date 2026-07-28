import { describe, expect, it } from "vitest";

import { buildStarterPromptCreationOutcome } from "@/lib/starter-prompts/starterGeneration";

import { createDefaultGameDocument } from "./defaultDocument";
import {
  collectReferencedGameAssetIds,
  normalizeGameDocument,
} from "./document";
import type {
  ArcadeHazardConfiguration,
  GameDocument,
  SpawnerComponent,
} from "./types";

describe("V1 game document normalization", () => {
  it("collects every persisted game asset reference", () => {
    const document = createDefaultGameDocument();
    document.inventory.items[0].assetId = "inventory-asset";
    document.scenes[0].entities[0].components.visual = {
      mode: "asset",
      assetId: "visual-asset",
      opacity: 1,
    };
    document.scenes[0].entities[0].components.container = {
      closedAssetId: "container-closed-asset",
      openAssetId: "container-open-asset",
      rewardItemIds: [],
    };
    document.scenes[0].terrain!.palette.G = {
      terrain: "grass",
      walkable: true,
      baseAssetIds: ["terrain-base-asset"],
      overlayAssetIds: ["terrain-overlay-asset"],
    };
    document.systems.push({
      id: "arcade-loop",
      enabled: true,
      mode: "catch-avoid",
      score: { start: 0, min: 0, max: 100 },
      lives: { start: 3, min: 0, max: 3 },
      retry: { enabled: true },
      presentation: {
        catchEffectAssetId: "presentation-effect-asset",
        scoreIconAssetId: "presentation-icon-asset",
      },
    });

    expect([...collectReferencedGameAssetIds(document)]).toEqual(
      expect.arrayContaining([
        "inventory-asset",
        "visual-asset",
        "container-closed-asset",
        "container-open-asset",
        "terrain-base-asset",
        "terrain-overlay-asset",
        "presentation-effect-asset",
        "presentation-icon-asset",
      ]),
    );
  });

  it("accepts the default Pixi game document shape", () => {
    const result = normalizeGameDocument(createDefaultGameDocument());

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }

    expect(result.document).toEqual(
      expect.objectContaining({
        schemaVersion: "game-document-v1",
        engine: "pixi-top-down-v1",
        id: "forest-crossing-starter",
        title: "Forest Crossing Adventure",
        startSceneId: "forest-crossing",
      }),
    );
  });

  it("backfills the Pixi engine on legacy default game documents", () => {
    const legacyDocument: Record<string, unknown> = {
      ...createDefaultGameDocument(),
    };
    delete legacyDocument.engine;

    const result = normalizeGameDocument(legacyDocument);

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }

    expect(result.document.engine).toBe("pixi-top-down-v1");
  });

  it("normalizes the default top-down game document", () => {
    const result = normalizeGameDocument(createDefaultGameDocument());

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }

    const document = result.document;
    const startScene = document.scenes.find(
      (scene) => scene.id === document.startSceneId,
    );

    expect(document.scenes).toHaveLength(1);
    expect(startScene).toBeDefined();
    expect(
      startScene?.entities.filter((entity) => entity.kind === "solid"),
    ).toHaveLength(9);
    expect(
      startScene?.entities.filter((entity) => entity.kind === "collectible"),
    ).toHaveLength(3);
    expect(
      startScene?.entities.filter((entity) => entity.kind === "decoration")
        .length,
    ).toBeGreaterThanOrEqual(3);
    expect(
      startScene?.entities.filter((entity) => entity.kind === "player"),
    ).toHaveLength(1);
    expect(startScene?.entities.some((entity) => entity.kind === "goal")).toBe(
      true,
    );
    expect(
      startScene?.entities.some((entity) => entity.components.interaction),
    ).toBe(true);
    expect(
      startScene?.entities.some(
        (entity) =>
          entity.kind === "npc" &&
          entity.components.dialogue?.lines.some((line) => line.trim() !== ""),
      ),
    ).toBe(true);

    for (const entity of document.scenes.flatMap((scene) => scene.entities)) {
      expect(entity.components.transform).toBeDefined();

      if (entity.components.interaction?.action === "showDialogue") {
        expect(entity.components.dialogue).toBeDefined();
      }

      if (entity.components.dialogue) {
        expect(entity.components.dialogue.lines.length).toBeGreaterThan(0);
        expect(
          entity.components.dialogue.lines.every((line) => line.trim() !== ""),
        ).toBe(true);
      }

      const visual = entity.components.visual;
      if (visual?.mode === "asset") {
        const asset = document.assets.find(
          (candidate) => candidate.id === visual.assetId,
        );
        expect(asset).toBeDefined();

        if (visual.animation) {
          expect(
            asset?.animations.some(({ name }) => name === visual.animation),
          ).toBe(true);
        }
      }
    }
  });

  it("rejects asset visuals that reference missing manifest items", () => {
    const document = createDefaultGameDocument();
    document.scenes[0].entities[0].components.visual = {
      mode: "asset",
      assetId: "missing-player-sprite",
      opacity: 1,
    };

    const result = normalizeGameDocument(document);

    expect(result.ok).toBe(false);
    if (result.ok) {
      throw new Error("Expected missing asset references to be invalid.");
    }

    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "missing_reference",
          path: "scenes[0].entities[0].components.visual.assetId",
        }),
      ]),
    );
  });

  it("returns validation issues for out-of-bounds animation frame duration", () => {
    const document = createDefaultGameDocument();
    document.assets[0].animations[0].frameDurationMs = 20;

    const result = normalizeGameDocument(document);

    expect(result.ok).toBe(false);
    if (result.ok) {
      throw new Error("Expected out-of-bounds animation durations to fail.");
    }

    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "invalid_range",
          path: "assets[0].animations[0].frameDurationMs",
        }),
      ]),
    );
  });

  it("rejects goal targetSceneId values that reference missing scenes", () => {
    const document = createDefaultGameDocument();
    const goalIndex = document.scenes[0].entities.findIndex(
      (entity) => entity.kind === "goal",
    );
    expect(goalIndex).toBeGreaterThanOrEqual(0);

    document.scenes[0].entities[goalIndex].components.goal = {
      targetSceneId: "missing-scene",
    };

    const result = normalizeGameDocument(document);

    expect(result.ok).toBe(false);
    if (result.ok) {
      throw new Error("Expected missing goal target scenes to be invalid.");
    }

    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "missing_reference",
          path: `scenes[0].entities[${goalIndex}].components.goal.targetSceneId`,
        }),
      ]),
    );
  });

  it("rejects documents without exactly one player in the start scene", () => {
    const missingPlayerDocument = createDefaultGameDocument();
    missingPlayerDocument.scenes[0].entities =
      missingPlayerDocument.scenes[0].entities.filter(
        (entity) => entity.kind !== "player",
      );

    const missingPlayerResult = normalizeGameDocument(missingPlayerDocument);

    expect(missingPlayerResult.ok).toBe(false);
    if (missingPlayerResult.ok) {
      throw new Error("Expected missing start-scene player to be invalid.");
    }
    expect(missingPlayerResult.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "invalid_value",
          path: "scenes[0].entities",
        }),
      ]),
    );

    const duplicatePlayerDocument = createDefaultGameDocument();
    const player = duplicatePlayerDocument.scenes[0].entities.find(
      (entity) => entity.kind === "player",
    );
    if (!player) {
      throw new Error("Expected default document to include a player.");
    }
    duplicatePlayerDocument.scenes[0].entities.push({
      ...player,
      id: "second-player",
    });

    const duplicatePlayerResult = normalizeGameDocument(
      duplicatePlayerDocument,
    );

    expect(duplicatePlayerResult.ok).toBe(false);
    if (duplicatePlayerResult.ok) {
      throw new Error("Expected duplicate start-scene player to be invalid.");
    }
    expect(duplicatePlayerResult.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "invalid_value",
          path: "scenes[0].entities",
        }),
      ]),
    );
  });

  it("rejects open container interactions without container data", () => {
    const document = createDefaultGameDocument();
    const signpostIndex = document.scenes[0].entities.findIndex(
      (entity) => entity.id === "signpost-01",
    );
    expect(signpostIndex).toBeGreaterThanOrEqual(0);

    document.scenes[0].entities[signpostIndex].components.interaction = {
      prompt: "Open",
      action: "openContainer",
    };
    delete document.scenes[0].entities[signpostIndex].components.dialogue;

    const result = normalizeGameDocument(document);

    expect(result.ok).toBe(false);
    if (result.ok) {
      throw new Error("Expected openContainer without a container to fail.");
    }

    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "missing_component",
          path: `scenes[0].entities[${signpostIndex}].components.container`,
        }),
      ]),
    );
  });

  it("rejects inventory pickups that reference missing inventory items", () => {
    const document = createDefaultGameDocument();
    const pickupIndex = document.scenes[0].entities.length;
    document.scenes[0].entities.push({
      id: "ghost-key-pickup",
      name: "Ghost Key",
      kind: "item",
      components: {
        transform: {
          position: { x: 96, y: 1056 },
          size: { width: 32, height: 32 },
          layer: 10,
        },
        visual: {
          mode: "asset",
          assetId: "gem-01",
          opacity: 1,
        },
        collider: {
          shape: "rectangle",
          offset: { x: 0, y: 0 },
          isTrigger: true,
        },
        interaction: {
          prompt: "Pick up Ghost Key",
          action: "collectItem",
        },
        inventoryPickup: {
          itemId: "ghost-key",
        },
      },
    });

    const result = normalizeGameDocument(document);

    expect(result.ok).toBe(false);
    if (result.ok) {
      throw new Error("Expected missing inventory item reference to fail.");
    }
    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "missing_reference",
          path: `scenes[0].entities[${pickupIndex}].components.inventoryPickup.itemId`,
        }),
      ]),
    );
  });

  it("rejects a locked goal whose required key is not available", () => {
    const document = createDefaultGameDocument();
    document.inventory.items.push({
      id: "moon-key",
      name: "Moon Key",
      assetId: "gem-01",
    });
    const goalIndex = document.scenes[0].entities.findIndex(
      (entity) => entity.id === "northeast-exit",
    );
    expect(goalIndex).toBeGreaterThanOrEqual(0);

    document.scenes[0].entities[goalIndex].components.goal = {
      ...document.scenes[0].entities[goalIndex].components.goal,
      requiredItemId: "moon-key",
      lockedPrompt: "The northeast gate needs the Moon Key.",
    };

    const result = normalizeGameDocument(document);

    expect(result.ok).toBe(false);
    if (result.ok) {
      throw new Error("Expected unavailable required key to fail.");
    }
    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "missing_required_item_source",
          path: `scenes[0].entities[${goalIndex}].components.goal.requiredItemId`,
        }),
      ]),
    );
  });

  it("preserves a valid asset reference", () => {
    const result = normalizeGameDocument(createDefaultGameDocument());

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }

    const player = result.document.scenes[0].entities.find(
      (entity) => entity.kind === "player",
    );
    const visual = player?.components.visual;

    expect(result.document.assets).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "hero-sprite",
          kind: "image",
          src: "/game-engine-assets/player/idle/down.png",
        }),
      ]),
    );
    expect(visual).toEqual(
      expect.objectContaining({
        mode: "asset",
        assetId: "hero-sprite",
        animation: "idle-down",
      }),
    );
  });

  it("rejects document assets that reference private image previews", () => {
    const document = createDefaultGameDocument();
    document.assets[0] = {
      ...document.assets[0],
      src: "https://example.supabase.co/storage/v1/object/sign/image-previews/previews/project-1/sprite.svg?token=preview",
    };

    const result = normalizeGameDocument(document);

    expect(result.ok).toBe(false);
    if (result.ok) {
      throw new Error("Expected private image preview URLs to be invalid.");
    }

    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "private_preview_asset",
          path: "assets[0].src",
        }),
      ]),
    );
  });

  it("rejects document asset animation frames that reference private image previews", () => {
    const document = createDefaultGameDocument();
    document.assets[0] = {
      ...document.assets[0],
      animations: document.assets[0].animations.map((animation, index) =>
        index === 0
          ? {
              ...animation,
              frames: [
                "https://example.supabase.co/storage/v1/object/sign/image-previews/previews/project-1/idle-1.png?token=preview",
              ],
            }
          : animation,
      ),
    };

    const result = normalizeGameDocument(document);

    expect(result.ok).toBe(false);
    if (result.ok) {
      throw new Error("Expected private animation frame URLs to be invalid.");
    }

    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "private_preview_asset",
          path: "assets[0].animations[0].frames[0]",
        }),
      ]),
    );
  });

  it("rejects encoded private image preview asset URLs", () => {
    const document = createDefaultGameDocument();
    document.assets[0] = {
      ...document.assets[0],
      src: "https://example.supabase.co/storage/v1/object/sign/image%2Dpreviews/previews/project-1/sprite.svg?token=preview",
      animations: document.assets[0].animations.map((animation, index) =>
        index === 0
          ? {
              ...animation,
              frames: [
                "https://example.supabase.co/storage/v1/object/sign/image%2Dpreviews/previews/project-1/idle-1.png?token=preview",
              ],
            }
          : animation,
      ),
    };

    const result = normalizeGameDocument(document);

    expect(result.ok).toBe(false);
    if (result.ok) {
      throw new Error("Expected encoded private preview URLs to be invalid.");
    }

    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "private_preview_asset",
          path: "assets[0].src",
        }),
        expect.objectContaining({
          code: "private_preview_asset",
          path: "assets[0].animations[0].frames[0]",
        }),
      ]),
    );
  });

  it("preserves safe project-local asset source metadata", () => {
    const document = createDefaultGameDocument();
    document.assets[0] = {
      ...document.assets[0],
      src: "https://example.supabase.co/storage/v1/object/public/game-assets/projects/project-1/sprite.svg",
      source: {
        type: "project-generated",
        storageBucket: "game-assets",
      },
    };

    const result = normalizeGameDocument(document);

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }

    expect(result.document.assets[0]).toEqual(
      expect.objectContaining({
        source: {
          type: "project-generated",
          storageBucket: "game-assets",
        },
      }),
    );
  });

  it("seeds starter documents from copied first-pixi asset entries", () => {
    const result = normalizeGameDocument(createDefaultGameDocument());

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }

    expect(result.document.assets).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "hero-sprite",
          src: "/game-engine-assets/player/idle/down.png",
          animations: expect.arrayContaining([
            expect.objectContaining({
              name: "walk-down",
              frames: [
                "/game-engine-assets/player/walk/down/1.png",
                "/game-engine-assets/player/walk/down/2.png",
                "/game-engine-assets/player/walk/down/3.png",
              ],
            }),
          ]),
        }),
        expect.objectContaining({
          id: "treasure-chest-closed",
          src: "/game-engine-assets/map/props/interactables/treasure-chest-closed-01.png",
        }),
        expect.objectContaining({
          id: "treasure-chest-open",
          src: "/game-engine-assets/map/props/interactables/treasure-chest-open-01.png",
        }),
        expect.objectContaining({
          id: "message-panel",
          src: "/game-engine-assets/ui/messages/message-panel-01.png",
        }),
        expect.objectContaining({
          id: "forest-ground-tile",
          src: "/game-engine-assets/map/tiles/ground/forest-floor-01.png",
        }),
      ]),
    );
  });

  it("preserves starter terrain rows and manifest-backed terrain palette assets", () => {
    const result = normalizeGameDocument(createDefaultGameDocument());

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }

    const terrain = result.document.scenes[0].terrain;
    expect(terrain).toEqual(
      expect.objectContaining({
        tileSize: 64,
        layer: -100,
        rows: expect.arrayContaining([
          "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
          "XGGGGGGGGGGGGGGWWGGGGGGGGPPPEX",
          "XSPPGGGGGGGGGGGGWWGGGGGGGGGGGX",
        ]),
      }),
    );
    expect(terrain?.rows).toHaveLength(20);
    expect(terrain?.palette.W).toEqual(
      expect.objectContaining({
        terrain: "water",
        walkable: false,
        baseAssetIds: expect.arrayContaining(["grass-01"]),
        overlayAssetIds: expect.arrayContaining(["water-connect-06"]),
        connectsTo: ["water", "bridge"],
      }),
    );
  });

  it("rejects terrain palette assets that reference missing manifest items", () => {
    const document = createDefaultGameDocument();
    document.scenes[0].terrain!.palette.G.baseAssetIds = ["missing-tile"];

    const result = normalizeGameDocument(document);

    expect(result.ok).toBe(false);
    if (result.ok) {
      throw new Error(
        "Expected missing terrain asset references to be invalid.",
      );
    }

    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "missing_reference",
          path: "scenes[0].terrain.palette.G.baseAssetIds[0]",
        }),
      ]),
    );
  });

  it("rejects duplicate entity ids without falling back to the default document", () => {
    const duplicate = createDefaultGameDocument();
    duplicate.scenes[0].entities[1].id = duplicate.scenes[0].entities[0].id;

    const result = normalizeGameDocument(duplicate);

    expect(result.ok).toBe(false);
    if (result.ok) {
      throw new Error("Expected duplicate entity ids to be invalid.");
    }

    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "duplicate_id",
          path: "scenes[0].entities[1].id",
        }),
      ]),
    );
    expect(result.issues[0]).toEqual(
      expect.objectContaining({
        path: expect.any(String),
        code: expect.any(String),
        message: expect.any(String),
      }),
    );
  });

  it("normalizes bounded catch/avoid arcade loop primitives", () => {
    const document = createDefaultGameDocument();
    document.systems.push({
      id: "arcade-loop",
      enabled: true,
      mode: "catch-avoid",
      score: {
        start: 0,
        min: 0,
        max: 9999,
      },
      lives: {
        start: 3,
        min: 0,
        max: 3,
      },
      retry: {
        enabled: true,
      },
      timer: {
        durationMs: 45000,
        endBehavior: "game-over",
        warningMs: 10000,
      },
    });
    document.scenes[0].entities.push({
      id: "arcade-star",
      name: "Arcade Star",
      kind: "collectible",
      components: {
        transform: {
          position: { x: 96, y: 160 },
          size: { width: 28, height: 28 },
          layer: 8,
        },
        visual: {
          mode: "primitive",
          shape: "circle",
          color: "#facc15",
          opacity: 1,
        },
        collider: {
          shape: "rectangle",
          offset: { x: 0, y: 0 },
          isTrigger: true,
        },
        collectible: {
          value: 10,
        },
        arcadeObject: {
          role: "catch",
          scoreDelta: 10,
          lifeDelta: 0,
          resetOnContact: false,
        },
        fallingMotion: {
          speedY: 120,
          resetY: 0,
          bottomY: 384,
          laneX: 96,
        },
      },
    });

    const result = normalizeGameDocument(document);

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }
    expect(result.document.systems).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "arcade-loop",
          mode: "catch-avoid",
          score: { start: 0, min: 0, max: 9999 },
          lives: { start: 3, min: 0, max: 3 },
          retry: { enabled: true },
          timer: {
            durationMs: 45000,
            endBehavior: "game-over",
            warningMs: 10000,
          },
        }),
      ]),
    );
    expect(
      result.document.scenes[0].entities.find(
        (entity) => entity.id === "arcade-star",
      )?.components,
    ).toEqual(
      expect.objectContaining({
        arcadeObject: {
          role: "catch",
          scoreDelta: 10,
          lifeDelta: 0,
          resetOnContact: false,
        },
        fallingMotion: {
          speedY: 120,
          resetY: 0,
          bottomY: 384,
          laneX: 96,
        },
      }),
    );
  });

  it("requires arcade presentation assets to exist with compatible roles", () => {
    const document = createDefaultGameDocument();
    document.assets.push({
      id: "not-a-hud-icon",
      kind: "image",
      src: "/game-engine-assets/effects/not-a-hud-icon.png",
      animations: [],
      source: { type: "shared-warehouse", role: "effect" },
    });
    document.systems.push({
      id: "arcade-loop",
      enabled: true,
      mode: "catch-avoid",
      score: { start: 0, min: 0, max: 9999 },
      lives: { start: 3, min: 0, max: 3 },
      retry: { enabled: true },
      presentation: {
        scoreIconAssetId: "not-a-hud-icon",
        timerIconAssetId: "missing-timer-icon",
      },
    });

    const result = normalizeGameDocument(document);

    expect(result.ok).toBe(false);
    if (result.ok) {
      throw new Error("Expected invalid arcade presentation references.");
    }
    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          path: "systems[4].presentation.scoreIconAssetId",
          code: "invalid_value",
        }),
        expect.objectContaining({
          path: "systems[4].presentation.timerIconAssetId",
          code: "missing_reference",
        }),
      ]),
    );
  });

  it("rejects out-of-bounds arcade timer values", () => {
    const document = createDefaultGameDocument();
    document.systems.push({
      id: "arcade-loop",
      enabled: true,
      mode: "catch-avoid",
      score: {
        start: 0,
        min: 0,
        max: 9999,
      },
      lives: {
        start: 3,
        min: 0,
        max: 3,
      },
      retry: {
        enabled: true,
      },
      timer: {
        durationMs: 500,
        endBehavior: "game-over",
        warningMs: 90000,
      },
    });

    const result = normalizeGameDocument(document);

    expect(result.ok).toBe(false);
    if (result.ok) {
      throw new Error("Expected out-of-bounds arcade timer values to fail.");
    }
    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          path: "systems[4].timer.durationMs",
          code: "invalid_range",
        }),
        expect.objectContaining({
          path: "systems[4].timer.warningMs",
          code: "invalid_range",
        }),
      ]),
    );
  });

  it("normalizes arcade spawners and difficulty presets", () => {
    const document = createDefaultGameDocument();
    document.systems.push({
      id: "arcade-loop",
      enabled: true,
      mode: "catch-avoid",
      score: {
        start: 0,
        min: 0,
        max: 9999,
      },
      lives: {
        start: 3,
        min: 0,
        max: 3,
      },
      retry: {
        enabled: true,
      },
      difficulty: {
        preset: "hard",
        speedMultiplier: 1.25,
        spawnRateMultiplier: 1.25,
      },
    });
    document.scenes[0].entities.push({
      id: "spawned-star",
      name: "Spawned Star",
      kind: "collectible",
      components: {
        transform: {
          position: { x: 96, y: 160 },
          size: { width: 28, height: 28 },
          layer: 8,
        },
        visual: {
          mode: "primitive",
          shape: "circle",
          color: "#facc15",
          opacity: 1,
        },
        collider: {
          shape: "rectangle",
          offset: { x: 0, y: 0 },
          isTrigger: true,
        },
        collectible: {
          value: 10,
        },
        arcadeObject: {
          role: "catch",
          scoreDelta: 10,
          lifeDelta: 0,
          resetOnContact: true,
        },
        fallingMotion: {
          speedY: 120,
          resetY: -48,
          bottomY: 384,
          laneX: 96,
        },
        spawner: {
          seed: "spawn-test",
          intervalMs: 500,
          maxActive: 2,
          lanes: [96, 160],
          objectRole: "catch",
        },
      },
    });

    const result = normalizeGameDocument(document);

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }
    expect(result.document.systems).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "arcade-loop",
          difficulty: {
            preset: "hard",
            speedMultiplier: 1.25,
            spawnRateMultiplier: 1.25,
          },
        }),
      ]),
    );
    expect(
      result.document.scenes[0].entities.find(
        (entity) => entity.id === "spawned-star",
      )?.components.spawner,
    ).toEqual({
      seed: "spawn-test",
      intervalMs: 500,
      maxActive: 2,
      lanes: [96, 160],
      objectRole: "catch",
      allowedEntries: ["top"],
      motionProfiles: ["straight"],
      weaveAmplitude: 32,
      weaveFrequency: 0.5,
    });
  });

  it("normalizes a bounded multi-type hazard pool with unique reusable members", () => {
    const { document, hazards } = createBoundedHazardPoolDocument();

    const result = normalizeGameDocument(document);

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }
    const normalizedArcadeSystem = result.document.systems.find(
      (system) => system.id === "arcade-loop",
    ) as unknown as { hazards?: unknown };
    expect(normalizedArcadeSystem.hazards).toEqual(hazards);
    expect(new Set(hazards.pool.map((member) => member.entityId)).size).toBe(5);
    expect(new Set(hazards.pool.map((member) => member.hazardTypeId))).toEqual(
      new Set(["snow-clump", "lantern-shadow"]),
    );
  });

  it("normalizes three hazard types when every type has a pool member", () => {
    const { document, hazards } = createBoundedHazardPoolDocument();
    hazards.types.push({
      ...structuredClone(hazards.types[0]),
      id: "ice-shard",
      label: "ice shard",
      spawnWeight: 3,
    });
    hazards.pool[2].hazardTypeId = "ice-shard";

    const result = normalizeGameDocument(document);

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }
    const arcadeSystem = result.document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    expect(arcadeSystem?.hazards?.types).toHaveLength(3);
  });

  it.each([2, 3, 4])(
    "normalizes a bounded static pool with %i members",
    (poolCapacity) => {
      const { document, hazards } = createBoundedHazardPoolDocument();
      hazards.types = [hazards.types[0]];
      hazards.pool = hazards.pool.slice(0, poolCapacity).map((member) => ({
        ...member,
        hazardTypeId: hazards.types[0].id,
      }));
      hazards.poolCapacity = poolCapacity;
      const keptEntityIds = new Set(
        hazards.pool.map((member) => member.entityId),
      );
      document.scenes[0].entities = document.scenes[0].entities.filter(
        (entity) =>
          entity.components.arcadeObject?.role !== "avoid" ||
          keptEntityIds.has(entity.id),
      );

      const result = normalizeGameDocument(document);

      expect(result.ok).toBe(true);
      if (!result.ok) {
        throw new Error(result.issues.map((issue) => issue.message).join("\n"));
      }
      const arcadeSystem = result.document.systems.find(
        (system) => system.id === "arcade-loop",
      );
      expect(arcadeSystem?.hazards?.pool).toHaveLength(poolCapacity);
    },
  );

  it.each([
    {
      name: "no hazard types",
      mutate: ({ hazards }: HazardPoolFixture) => {
        hazards.types = [];
      },
      path: "systems[2].hazards.types",
      code: "invalid_value",
    },
    {
      name: "too many hazard types",
      mutate: ({ hazards }: HazardPoolFixture) => {
        hazards.types.push(
          { ...hazards.types[0], id: "ice-shard", label: "ice shard" },
          { ...hazards.types[0], id: "wind-gust", label: "wind gust" },
        );
      },
      path: "systems[2].hazards.types",
      code: "invalid_value",
    },
    {
      name: "pool capacity mismatch",
      mutate: ({ hazards }: HazardPoolFixture) => {
        hazards.poolCapacity = 4;
      },
      path: "systems[2].hazards.pool",
      code: "invalid_value",
    },
    {
      name: "duplicate hazard type id",
      mutate: ({ hazards }: HazardPoolFixture) => {
        hazards.types[1].id = hazards.types[0].id;
      },
      path: "systems[2].hazards.types[1].id",
      code: "duplicate_id",
    },
    {
      name: "duplicate pool entity id",
      mutate: ({ hazards }: HazardPoolFixture) => {
        hazards.pool[1].entityId = hazards.pool[0].entityId;
      },
      path: "systems[2].hazards.pool[1].entityId",
      code: "duplicate_id",
    },
    {
      name: "unknown hazard type reference",
      mutate: ({ hazards }: HazardPoolFixture) => {
        hazards.pool[0].hazardTypeId = "unknown-hazard";
      },
      path: "systems[2].hazards.pool[0].hazardTypeId",
      code: "missing_reference",
    },
    {
      name: "unknown pool entity reference",
      mutate: ({ hazards }: HazardPoolFixture) => {
        hazards.pool[0].entityId = "unknown-entity";
      },
      path: "systems[2].hazards.pool[0].entityId",
      code: "missing_reference",
    },
    {
      name: "unallocated hazard type",
      mutate: ({ hazards }: HazardPoolFixture) => {
        for (const member of hazards.pool) {
          member.hazardTypeId = hazards.types[0].id;
        }
      },
      path: "systems[2].hazards.types[1].id",
      code: "missing_reference",
    },
    {
      name: "hazard type without straight motion",
      mutate: ({ hazards }: HazardPoolFixture) => {
        hazards.types[0].motionProfiles = ["weave"];
      },
      path: "systems[2].hazards.types[0].motionProfiles",
      code: "invalid_value",
    },
    {
      name: "hazard type without allowed entries",
      mutate: ({ hazards }: HazardPoolFixture) => {
        const type = hazards.types[0] as Partial<
          ArcadeHazardConfiguration["types"][number]
        >;
        delete type.allowedEntries;
      },
      path: "systems[2].hazards.types[0].allowedEntries",
      code: "invalid_type",
    },
    {
      name: "hazard type without motion profiles",
      mutate: ({ hazards }: HazardPoolFixture) => {
        const type = hazards.types[0] as Partial<
          ArcadeHazardConfiguration["types"][number]
        >;
        delete type.motionProfiles;
      },
      path: "systems[2].hazards.types[0].motionProfiles",
      code: "invalid_type",
    },
    {
      name: "hazard type profile incompatible with every entry",
      mutate: ({ hazards }: HazardPoolFixture) => {
        hazards.types[0].allowedEntries = ["top"];
        hazards.types[0].motionProfiles = ["straight", "horizontal-sweep"];
      },
      path: "systems[2].hazards.types[0].motionProfiles",
      code: "invalid_value",
    },
    {
      name: "out-of-range pool capacity",
      mutate: ({ hazards }: HazardPoolFixture) => {
        hazards.poolCapacity = 6;
      },
      path: "systems[2].hazards.poolCapacity",
      code: "invalid_range",
    },
    {
      name: "out-of-range spawn weight",
      mutate: ({ hazards }: HazardPoolFixture) => {
        hazards.types[0].spawnWeight = 0;
      },
      path: "systems[2].hazards.types[0].spawnWeight",
      code: "invalid_range",
    },
    {
      name: "out-of-range tuned spawn weight",
      mutate: ({ hazards }: HazardPoolFixture) => {
        hazards.tuning = {
          types: { [hazards.types[0].id]: { spawnWeight: 6 } },
        };
      },
      path: "systems[2].hazards.tuning.types.snow-clump.spawnWeight",
      code: "invalid_range",
    },
    {
      name: "out-of-range speed variation",
      mutate: ({ hazards }: HazardPoolFixture) => {
        hazards.types[0].speedVariation = 0.26;
      },
      path: "systems[2].hazards.types[0].speedVariation",
      code: "invalid_range",
    },
    {
      name: "duplicate pool spawner seed",
      mutate: ({ document, hazards }: HazardPoolFixture) => {
        const entities = document.scenes[0].entities;
        const first = entities.find(
          (entity) => entity.id === hazards.pool[0].entityId,
        );
        const second = entities.find(
          (entity) => entity.id === hazards.pool[1].entityId,
        );
        second!.components.spawner!.seed = first!.components.spawner!.seed;
      },
      path: "systems[2].hazards.pool[1].entityId",
      code: "duplicate_id",
    },
    {
      name: "spawned avoid entity outside the pool",
      mutate: ({ document, hazards }: HazardPoolFixture) => {
        const source = document.scenes[0].entities.find(
          (entity) => entity.id === hazards.pool[0].entityId,
        )!;
        const unpooled = structuredClone(source);
        unpooled.id = "unpooled-hazard";
        unpooled.components.spawner!.seed = "unpooled-hazard-seed";
        document.scenes[0].entities.push(unpooled);
      },
      path: "systems[2].hazards",
      code: "invalid_value",
    },
  ])("rejects inconsistent hazard pools: $name", ({ mutate, path, code }) => {
    const fixture = createBoundedHazardPoolDocument();
    mutate(fixture);

    const result = normalizeGameDocument(fixture.document);

    expect(result.ok).toBe(false);
    if (result.ok) {
      throw new Error("Expected inconsistent hazard pool to fail.");
    }
    expect(result.issues).toEqual(
      expect.arrayContaining([expect.objectContaining({ path, code })]),
    );
  });

  it("normalizes bounded hazard concurrency tuning", () => {
    const fixture = createBoundedHazardPoolDocument();
    const hazardTypeId = fixture.hazards.types[0].id;
    fixture.hazards.tuning = {
      maxConcurrent: 4,
      frequencyMultiplier: 1.4,
      globalSpeedMultiplier: 1.2,
      movementVariety: "straight-only",
      types: {
        [hazardTypeId]: {
          speedMultiplier: 0.8,
          motionProfiles: ["straight"],
        },
      },
    };

    const result = normalizeGameDocument(fixture.document);

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }
    expect(
      result.document.systems.find((system) => system.id === "arcade-loop"),
    ).toEqual(
      expect.objectContaining({
        hazards: expect.objectContaining({
          tuning: {
            maxConcurrent: 4,
            frequencyMultiplier: 1.4,
            globalSpeedMultiplier: 1.2,
            movementVariety: "straight-only",
            types: {
              [hazardTypeId]: {
                speedMultiplier: 0.8,
                motionProfiles: ["straight"],
              },
            },
          },
        }),
      }),
    );

    fixture.hazards.tuning = { globalSpeedMultiplier: 1.95 };
    const invalidGlobalSpeed = normalizeGameDocument(fixture.document);
    expect(invalidGlobalSpeed).toEqual(
      expect.objectContaining({
        ok: false,
        issues: expect.arrayContaining([
          expect.objectContaining({
            path: "systems[2].hazards.tuning.globalSpeedMultiplier",
            code: "invalid_precision",
          }),
        ]),
      }),
    );

    fixture.hazards.tuning = {
      types: { missing: { speedMultiplier: 1.2 } },
    };
    const invalidTypeSpeed = normalizeGameDocument(fixture.document);
    expect(invalidTypeSpeed).toEqual(
      expect.objectContaining({
        ok: false,
        issues: expect.arrayContaining([
          expect.objectContaining({
            path: "systems[2].hazards.tuning.types.missing",
            code: "invalid_value",
          }),
        ]),
      }),
    );

    fixture.hazards.tuning = { frequencyMultiplier: 1.95 };
    const invalidFrequency = normalizeGameDocument(fixture.document);
    expect(invalidFrequency).toEqual(
      expect.objectContaining({
        ok: false,
        issues: expect.arrayContaining([
          expect.objectContaining({
            path: "systems[2].hazards.tuning.frequencyMultiplier",
            code: "invalid_precision",
          }),
        ]),
      }),
    );

    fixture.hazards.tuning = {
      types: { [hazardTypeId]: { motionProfiles: [] } },
    };
    expect(normalizeGameDocument(fixture.document)).toEqual(
      expect.objectContaining({
        ok: false,
        issues: expect.arrayContaining([
          expect.objectContaining({
            path: `systems[2].hazards.tuning.types.${hazardTypeId}.motionProfiles`,
            code: "invalid_value",
          }),
        ]),
      }),
    );

    fixture.hazards.tuning = {
      types: {
        [hazardTypeId]: { motionProfiles: ["straight", "straight"] },
      },
    };
    expect(normalizeGameDocument(fixture.document)).toEqual(
      expect.objectContaining({
        ok: false,
        issues: expect.arrayContaining([
          expect.objectContaining({
            path: `systems[2].hazards.tuning.types.${hazardTypeId}.motionProfiles`,
            code: "invalid_value",
          }),
        ]),
      }),
    );

    fixture.hazards.tuning = {
      types: {
        [hazardTypeId]: { motionProfiles: ["horizontal-sweep"] },
      },
    };
    expect(normalizeGameDocument(fixture.document)).toEqual(
      expect.objectContaining({
        ok: false,
        issues: expect.arrayContaining([
          expect.objectContaining({
            path: `systems[2].hazards.tuning.types.${hazardTypeId}.motionProfiles[0]`,
            code: "invalid_value",
          }),
        ]),
      }),
    );

    fixture.hazards.tuning = { maxConcurrent: 6 };
    const invalid = normalizeGameDocument(fixture.document);
    expect(invalid).toEqual(
      expect.objectContaining({
        ok: false,
        issues: expect.arrayContaining([
          expect.objectContaining({
            path: "systems[2].hazards.tuning.maxConcurrent",
            code: "invalid_range",
          }),
        ]),
      }),
    );
  });

  it("adapts a legacy single-hazard document to one straight pool member", () => {
    const document = createLegacySingleHazardDocument();
    const storedDocument = structuredClone(document);
    const sourceHazard = document.scenes[0].entities.find(
      (entity) => entity.components.arcadeObject?.role === "avoid",
    )!;

    const result = normalizeGameDocument(document);

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }
    const arcadeSystem = result.document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    expect(arcadeSystem?.hazards).toEqual({
      seed: `${sourceHazard.components.spawner!.seed}-hazard-schedule`,
      poolCapacity: 1,
      types: [
        {
          id: `${sourceHazard.id}-type`,
          label: sourceHazard.name,
          baseSpeed: sourceHazard.components.fallingMotion!.speedY,
          speedVariation: 0,
          spawnWeight: 1,
          allowedEntries: ["top"],
          motionProfiles: ["straight"],
        },
      ],
      pool: [
        {
          entityId: sourceHazard.id,
          hazardTypeId: `${sourceHazard.id}-type`,
        },
      ],
    });
    expect(document).toEqual(storedDocument);
  });

  it("rejects legacy arcade documents with multiple avoid spawners", () => {
    const document = createLegacySingleHazardDocument();
    const sourceHazard = document.scenes[0].entities.find(
      (entity) => entity.components.arcadeObject?.role === "avoid",
    )!;
    const duplicate = structuredClone(sourceHazard);
    duplicate.id = "legacy-second-hazard";
    duplicate.name = "Legacy Second Hazard";
    duplicate.components.spawner!.seed = "legacy-second-hazard-seed";
    document.scenes[0].entities.push(duplicate);

    const result = normalizeGameDocument(document);

    expect(result.ok).toBe(false);
    if (result.ok) {
      throw new Error("Expected ambiguous legacy hazard pool to fail.");
    }
    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          path: "systems[2].hazards",
          code: "invalid_value",
        }),
      ]),
    );
  });

  it("rejects a legacy hazard whose active limit exceeds its static pool", () => {
    const document = createLegacySingleHazardDocument();
    findAvoidSpawner(document).maxActive = 2;

    const result = normalizeGameDocument(document);

    expect(result.ok).toBe(false);
    if (result.ok) {
      throw new Error("Expected inconsistent legacy active limit to fail.");
    }
    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          path: "systems[2].hazards",
          code: "invalid_value",
        }),
      ]),
    );
  });

  it("normalizes bounded top left and right hazard motion profiles", () => {
    const document = createHazardMotionDocument();
    const spawner = findAvoidSpawner(document);
    Object.assign(spawner, {
      allowedEntries: ["top", "left", "right"],
      motionProfiles: ["straight", "diagonal", "weave", "horizontal-sweep"],
      weaveAmplitude: 48,
      weaveFrequency: 0.75,
    });

    const result = normalizeGameDocument(document);

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }
    expect(findAvoidSpawner(result.document)).toEqual(
      expect.objectContaining({
        allowedEntries: ["top", "left", "right"],
        motionProfiles: ["straight", "diagonal", "weave", "horizontal-sweep"],
        weaveAmplitude: 48,
        weaveFrequency: 0.75,
      }),
    );
  });

  it.each([
    {
      name: "bottom entry",
      configuration: { allowedEntries: ["bottom"] },
      path: "allowedEntries[0]",
      code: "invalid_value",
    },
    {
      name: "unknown profile",
      configuration: { motionProfiles: ["teleport"] },
      path: "motionProfiles[0]",
      code: "invalid_value",
    },
    {
      name: "top-only horizontal sweep",
      configuration: {
        allowedEntries: ["top"],
        motionProfiles: ["horizontal-sweep"],
      },
      path: "motionProfiles",
      code: "invalid_value",
    },
    {
      name: "mixed list with a profile unsupported by every entry",
      configuration: {
        allowedEntries: ["top"],
        motionProfiles: ["straight", "horizontal-sweep"],
      },
      path: "motionProfiles",
      code: "invalid_value",
    },
    {
      name: "undersized weave amplitude",
      configuration: { weaveAmplitude: 15 },
      path: "weaveAmplitude",
      code: "invalid_range",
    },
    {
      name: "oversized weave frequency",
      configuration: { weaveFrequency: 1.51 },
      path: "weaveFrequency",
      code: "invalid_range",
    },
    {
      name: "weave parameters whose peak motion exceeds the composed cap",
      configuration: {
        motionProfiles: ["weave"],
        weaveAmplitude: 96,
        weaveFrequency: 1.5,
      },
      path: "weaveAmplitude",
      code: "invalid_range",
    },
  ])(
    "rejects invalid hazard motion configuration: $name",
    ({ configuration, path, code }) => {
      const document = createHazardMotionDocument();
      Object.assign(findAvoidSpawner(document), configuration);
      const avoidEntityIndex = document.scenes[0].entities.findIndex(
        (entity) => entity.components.arcadeObject?.role === "avoid",
      );

      const result = normalizeGameDocument(document);

      expect(result.ok).toBe(false);
      if (result.ok) {
        throw new Error("Expected invalid hazard motion to fail.");
      }
      expect(result.issues).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            code,
            path: `scenes[0].entities[${avoidEntityIndex}].components.spawner.${path}`,
          }),
        ]),
      );
    },
  );

  it("normalizes arcade checkpoints", () => {
    const document = createDefaultGameDocument();
    document.systems.push({
      id: "arcade-loop",
      enabled: true,
      mode: "catch-avoid",
      score: {
        start: 0,
        min: 0,
        max: 9999,
      },
      lives: {
        start: 3,
        min: 0,
        max: 3,
      },
      retry: {
        enabled: true,
      },
      checkpoints: {
        enabled: true,
      },
    });
    document.scenes[0].spawns.push({
      id: "arcade-checkpoint-spawn",
      position: { x: 320, y: 320 },
      facing: "up",
    });
    document.scenes[0].entities.push({
      id: "arcade-checkpoint",
      name: "Arcade Checkpoint",
      kind: "decoration",
      components: {
        transform: {
          position: { x: 320, y: 320 },
          size: { width: 40, height: 40 },
          layer: 7,
        },
        visual: {
          mode: "primitive",
          shape: "circle",
          color: "#22c55e",
          opacity: 1,
        },
        collider: {
          shape: "rectangle",
          offset: { x: 0, y: 0 },
          isTrigger: true,
        },
        checkpoint: {
          checkpointId: "arcade-checkpoint",
          spawnId: "arcade-checkpoint-spawn",
        },
      },
    });

    const result = normalizeGameDocument(document);

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }
    expect(result.document.systems).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "arcade-loop",
          checkpoints: { enabled: true },
        }),
      ]),
    );
    expect(
      result.document.scenes[0].entities.find(
        (entity) => entity.id === "arcade-checkpoint",
      )?.components.checkpoint,
    ).toEqual({
      checkpointId: "arcade-checkpoint",
      spawnId: "arcade-checkpoint-spawn",
    });
  });

  it("rejects checkpoint components without enabled arcade checkpoints", () => {
    const document = createDefaultGameDocument();
    const appendedEntityIndex = document.scenes[0].entities.length;
    document.systems.push({
      id: "arcade-loop",
      enabled: true,
      mode: "catch-avoid",
      score: {
        start: 0,
        min: 0,
        max: 9999,
      },
      lives: {
        start: 3,
        min: 0,
        max: 3,
      },
      retry: {
        enabled: true,
      },
    });
    document.scenes[0].spawns.push({
      id: "arcade-checkpoint-spawn",
      position: { x: 320, y: 320 },
      facing: "up",
    });
    document.scenes[0].entities.push({
      id: "arcade-checkpoint",
      name: "Arcade Checkpoint",
      kind: "decoration",
      components: {
        transform: {
          position: { x: 320, y: 320 },
          size: { width: 40, height: 40 },
          layer: 7,
        },
        visual: {
          mode: "primitive",
          shape: "circle",
          color: "#22c55e",
          opacity: 1,
        },
        collider: {
          shape: "rectangle",
          offset: { x: 0, y: 0 },
          isTrigger: true,
        },
        checkpoint: {
          checkpointId: "arcade-checkpoint",
          spawnId: "arcade-checkpoint-spawn",
        },
      },
    });

    const result = normalizeGameDocument(document);

    expect(result.ok).toBe(false);
    if (result.ok) {
      throw new Error("Expected checkpoint validation to fail.");
    }
    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          path: `scenes[0].entities[${appendedEntityIndex}].components.checkpoint`,
          code: "missing_system",
          message: "Checkpoint data requires enabled arcade checkpoints.",
        }),
      ]),
    );
  });

  it("rejects out-of-bounds arcade loop values", () => {
    const document = createDefaultGameDocument();
    const appendedEntityIndex = document.scenes[0].entities.length;
    document.systems.push({
      id: "arcade-loop",
      enabled: true,
      mode: "catch-avoid",
      score: {
        start: 0,
        min: 0,
        max: 10000,
      },
      lives: {
        start: 10,
        min: 0,
        max: 10,
      },
      retry: {
        enabled: true,
      },
    });
    document.scenes[0].entities.push({
      id: "arcade-rock",
      name: "Arcade Rock",
      kind: "hazard",
      components: {
        transform: {
          position: { x: 96, y: 160 },
          size: { width: 28, height: 28 },
          layer: 8,
        },
        visual: {
          mode: "primitive",
          shape: "rectangle",
          color: "#64748b",
          opacity: 1,
        },
        collider: {
          shape: "rectangle",
          offset: { x: 0, y: 0 },
          isTrigger: true,
        },
        hazard: {
          effect: "lose-life",
        },
        arcadeObject: {
          role: "avoid",
          scoreDelta: 0,
          lifeDelta: -10,
          resetOnContact: false,
        },
        fallingMotion: {
          speedY: 0,
          resetY: 0,
          bottomY: 384,
          laneX: 96,
        },
      },
    });

    const result = normalizeGameDocument(document);

    expect(result.ok).toBe(false);
    if (result.ok) {
      throw new Error("Expected out-of-bounds arcade values to fail.");
    }
    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "invalid_range",
          path: "systems[4].score.max",
        }),
        expect.objectContaining({
          code: "invalid_range",
          path: "systems[4].lives.start",
        }),
        expect.objectContaining({
          code: "invalid_range",
          path: `scenes[0].entities[${appendedEntityIndex}].components.arcadeObject.lifeDelta`,
        }),
        expect.objectContaining({
          code: "invalid_range",
          path: `scenes[0].entities[${appendedEntityIndex}].components.fallingMotion.speedY`,
        }),
      ]),
    );
  });

  it("rejects arcade values outside their configured score and lives bounds", () => {
    const document = createDefaultGameDocument();
    document.systems.push({
      id: "arcade-loop",
      enabled: true,
      mode: "catch-avoid",
      score: {
        start: 8,
        min: 0,
        max: 5,
        winScore: 7,
      },
      lives: {
        start: 4,
        min: 0,
        max: 3,
      },
      retry: {
        enabled: true,
      },
    });

    const result = normalizeGameDocument(document);

    expect(result.ok).toBe(false);
    if (result.ok) {
      throw new Error("Expected inconsistent arcade bounds to fail.");
    }
    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "invalid_range",
          path: "systems[4].score.start",
        }),
        expect.objectContaining({
          code: "invalid_range",
          path: "systems[4].score.winScore",
        }),
        expect.objectContaining({
          code: "invalid_range",
          path: "systems[4].lives.start",
        }),
      ]),
    );
  });

  it("rejects arcade lives with a nonzero minimum", () => {
    const document = createDefaultGameDocument();
    document.systems.push({
      id: "arcade-loop",
      enabled: true,
      mode: "catch-avoid",
      score: {
        start: 0,
        min: 0,
        max: 9999,
      },
      lives: {
        start: 3,
        min: 1,
        max: 3,
      },
      retry: {
        enabled: true,
      },
    });

    const result = normalizeGameDocument(document);

    expect(result.ok).toBe(false);
    if (result.ok) {
      throw new Error("Expected nonzero arcade lives minimum to fail.");
    }
    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "invalid_value",
          path: "systems[4].lives.min",
        }),
      ]),
    );
  });

  it("rejects lose-life hazards without arcade contact data", () => {
    const document = createDefaultGameDocument();
    const appendedEntityIndex = document.scenes[0].entities.length;
    document.scenes[0].entities.push({
      id: "loose-rock",
      name: "Loose Rock",
      kind: "hazard",
      components: {
        transform: {
          position: { x: 96, y: 160 },
          size: { width: 28, height: 28 },
          layer: 8,
        },
        visual: {
          mode: "primitive",
          shape: "rectangle",
          color: "#64748b",
          opacity: 1,
        },
        collider: {
          shape: "rectangle",
          offset: { x: 0, y: 0 },
          isTrigger: true,
        },
        hazard: {
          effect: "lose-life",
        },
      },
    });

    const result = normalizeGameDocument(document);

    expect(result.ok).toBe(false);
    if (result.ok) {
      throw new Error("Expected loose lose-life hazard to fail.");
    }
    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "missing_component",
          path: `scenes[0].entities[${appendedEntityIndex}].components.arcadeObject`,
        }),
      ]),
    );
  });

  it("rejects lose-life hazards that do not reduce lives", () => {
    const document = createDefaultGameDocument();
    const appendedEntityIndex = document.scenes[0].entities.length;
    document.systems.push({
      id: "arcade-loop",
      enabled: true,
      mode: "catch-avoid",
      score: {
        start: 0,
        min: 0,
        max: 9999,
      },
      lives: {
        start: 3,
        min: 0,
        max: 3,
      },
      retry: {
        enabled: true,
      },
    });
    document.scenes[0].entities.push({
      id: "friendly-rock",
      name: "Friendly Rock",
      kind: "hazard",
      components: {
        transform: {
          position: { x: 96, y: 160 },
          size: { width: 28, height: 28 },
          layer: 8,
        },
        visual: {
          mode: "primitive",
          shape: "rectangle",
          color: "#64748b",
          opacity: 1,
        },
        collider: {
          shape: "rectangle",
          offset: { x: 0, y: 0 },
          isTrigger: true,
        },
        hazard: {
          effect: "lose-life",
        },
        arcadeObject: {
          role: "avoid",
          scoreDelta: 0,
          lifeDelta: 0,
          resetOnContact: false,
        },
      },
    });

    const result = normalizeGameDocument(document);

    expect(result.ok).toBe(false);
    if (result.ok) {
      throw new Error("Expected non-losing lose-life hazard to fail.");
    }
    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "invalid_value",
          path: `scenes[0].entities[${appendedEntityIndex}].components.arcadeObject.lifeDelta`,
        }),
      ]),
    );
  });

  it("rejects arcade catch objects that change lives", () => {
    const document = createDefaultGameDocument();
    const appendedEntityIndex = document.scenes[0].entities.length;
    document.systems.push({
      id: "arcade-loop",
      enabled: true,
      mode: "catch-avoid",
      score: {
        start: 0,
        min: 0,
        max: 9999,
      },
      lives: {
        start: 3,
        min: 0,
        max: 3,
      },
      retry: {
        enabled: true,
      },
    });
    document.scenes[0].entities.push({
      id: "tricky-star",
      name: "Tricky Star",
      kind: "collectible",
      components: {
        transform: {
          position: { x: 96, y: 160 },
          size: { width: 28, height: 28 },
          layer: 8,
        },
        visual: {
          mode: "primitive",
          shape: "circle",
          color: "#facc15",
          opacity: 1,
        },
        collider: {
          shape: "rectangle",
          offset: { x: 0, y: 0 },
          isTrigger: true,
        },
        collectible: {
          value: 10,
        },
        arcadeObject: {
          role: "catch",
          scoreDelta: 10,
          lifeDelta: -1,
          resetOnContact: false,
        },
      },
    });

    const result = normalizeGameDocument(document);

    expect(result.ok).toBe(false);
    if (result.ok) {
      throw new Error("Expected life-changing catch object to fail.");
    }
    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "invalid_value",
          path: `scenes[0].entities[${appendedEntityIndex}].components.arcadeObject.lifeDelta`,
        }),
      ]),
    );
  });

  it("rejects arcade avoid objects that award score", () => {
    const document = createDefaultGameDocument();
    const appendedEntityIndex = document.scenes[0].entities.length;
    document.systems.push({
      id: "arcade-loop",
      enabled: true,
      mode: "catch-avoid",
      score: {
        start: 0,
        min: 0,
        max: 9999,
      },
      lives: {
        start: 3,
        min: 0,
        max: 3,
      },
      retry: {
        enabled: true,
      },
    });
    document.scenes[0].entities.push({
      id: "bonus-rock",
      name: "Bonus Rock",
      kind: "hazard",
      components: {
        transform: {
          position: { x: 96, y: 160 },
          size: { width: 28, height: 28 },
          layer: 8,
        },
        visual: {
          mode: "primitive",
          shape: "rectangle",
          color: "#64748b",
          opacity: 1,
        },
        collider: {
          shape: "rectangle",
          offset: { x: 0, y: 0 },
          isTrigger: true,
        },
        hazard: {
          effect: "lose-life",
        },
        arcadeObject: {
          role: "avoid",
          scoreDelta: 10,
          lifeDelta: -1,
          resetOnContact: false,
        },
      },
    });

    const result = normalizeGameDocument(document);

    expect(result.ok).toBe(false);
    if (result.ok) {
      throw new Error("Expected score-awarding avoid object to fail.");
    }
    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "invalid_value",
          path: `scenes[0].entities[${appendedEntityIndex}].components.arcadeObject.scoreDelta`,
        }),
      ]),
    );
  });

  it("rejects arcade contact data on restart hazards", () => {
    const document = createDefaultGameDocument();
    const appendedEntityIndex = document.scenes[0].entities.length;
    document.systems.push({
      id: "arcade-loop",
      enabled: true,
      mode: "catch-avoid",
      score: {
        start: 0,
        min: 0,
        max: 9999,
      },
      lives: {
        start: 3,
        min: 0,
        max: 3,
      },
      retry: {
        enabled: true,
      },
    });
    document.scenes[0].entities.push({
      id: "restart-rock",
      name: "Restart Rock",
      kind: "hazard",
      components: {
        transform: {
          position: { x: 96, y: 160 },
          size: { width: 28, height: 28 },
          layer: 8,
        },
        visual: {
          mode: "primitive",
          shape: "rectangle",
          color: "#64748b",
          opacity: 1,
        },
        collider: {
          shape: "rectangle",
          offset: { x: 0, y: 0 },
          isTrigger: true,
        },
        hazard: {
          effect: "restart",
        },
        arcadeObject: {
          role: "avoid",
          scoreDelta: 0,
          lifeDelta: -1,
          resetOnContact: false,
        },
      },
    });

    const result = normalizeGameDocument(document);

    expect(result.ok).toBe(false);
    if (result.ok) {
      throw new Error("Expected arcade restart hazard conflict to fail.");
    }
    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "invalid_value",
          path: `scenes[0].entities[${appendedEntityIndex}].components.arcadeObject`,
        }),
      ]),
    );
  });

  it("rejects falling motion that cannot visibly advance", () => {
    const document = createDefaultGameDocument();
    const appendedEntityIndex = document.scenes[0].entities.length;
    document.systems.push({
      id: "arcade-loop",
      enabled: true,
      mode: "catch-avoid",
      score: {
        start: 0,
        min: 0,
        max: 9999,
      },
      lives: {
        start: 3,
        min: 0,
        max: 3,
      },
      retry: {
        enabled: true,
      },
    });
    document.scenes[0].entities.push({
      id: "stuck-star",
      name: "Stuck Star",
      kind: "collectible",
      components: {
        transform: {
          position: { x: 96, y: 160 },
          size: { width: 28, height: 28 },
          layer: 8,
        },
        visual: {
          mode: "primitive",
          shape: "circle",
          color: "#facc15",
          opacity: 1,
        },
        collider: {
          shape: "rectangle",
          offset: { x: 0, y: 0 },
          isTrigger: true,
        },
        collectible: {
          value: 10,
        },
        arcadeObject: {
          role: "catch",
          scoreDelta: 10,
          lifeDelta: 0,
          resetOnContact: false,
        },
        fallingMotion: {
          speedY: 1,
          resetY: 400,
          bottomY: 384,
          laneX: 96,
        },
      },
    });

    const result = normalizeGameDocument(document);

    expect(result.ok).toBe(false);
    if (result.ok) {
      throw new Error("Expected non-advancing falling motion to fail.");
    }
    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "invalid_range",
          path: `scenes[0].entities[${appendedEntityIndex}].components.fallingMotion.speedY`,
        }),
        expect.objectContaining({
          code: "invalid_range",
          path: `scenes[0].entities[${appendedEntityIndex}].components.fallingMotion.resetY`,
        }),
      ]),
    );
  });

  it("rejects arcade contact data without a trigger collider", () => {
    const document = createDefaultGameDocument();
    const appendedEntityIndex = document.scenes[0].entities.length;
    document.systems.push({
      id: "arcade-loop",
      enabled: true,
      mode: "catch-avoid",
      score: {
        start: 0,
        min: 0,
        max: 9999,
      },
      lives: {
        start: 3,
        min: 0,
        max: 3,
      },
      retry: {
        enabled: true,
      },
    });
    document.scenes[0].entities.push({
      id: "solid-star",
      name: "Solid Star",
      kind: "collectible",
      components: {
        transform: {
          position: { x: 96, y: 160 },
          size: { width: 28, height: 28 },
          layer: 8,
        },
        visual: {
          mode: "primitive",
          shape: "circle",
          color: "#facc15",
          opacity: 1,
        },
        collider: {
          shape: "rectangle",
          offset: { x: 0, y: 0 },
          isTrigger: false,
        },
        collectible: {
          value: 10,
        },
        arcadeObject: {
          role: "catch",
          scoreDelta: 10,
          lifeDelta: 0,
          resetOnContact: false,
        },
      },
    });

    const result = normalizeGameDocument(document);

    expect(result.ok).toBe(false);
    if (result.ok) {
      throw new Error("Expected non-trigger arcade contact data to fail.");
    }
    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "invalid_value",
          path: `scenes[0].entities[${appendedEntityIndex}].components.collider.isTrigger`,
        }),
      ]),
    );
  });

  it("rejects arcade contact data without a collider", () => {
    const document = createDefaultGameDocument();
    const appendedEntityIndex = document.scenes[0].entities.length;
    document.systems.push({
      id: "arcade-loop",
      enabled: true,
      mode: "catch-avoid",
      score: {
        start: 0,
        min: 0,
        max: 9999,
      },
      lives: {
        start: 3,
        min: 0,
        max: 3,
      },
      retry: {
        enabled: true,
      },
    });
    document.scenes[0].entities.push({
      id: "untouchable-star",
      name: "Untouchable Star",
      kind: "collectible",
      components: {
        transform: {
          position: { x: 96, y: 160 },
          size: { width: 28, height: 28 },
          layer: 8,
        },
        visual: {
          mode: "primitive",
          shape: "circle",
          color: "#facc15",
          opacity: 1,
        },
        collectible: {
          value: 10,
        },
        arcadeObject: {
          role: "catch",
          scoreDelta: 10,
          lifeDelta: 0,
          resetOnContact: false,
        },
      },
    });

    const result = normalizeGameDocument(document);

    expect(result.ok).toBe(false);
    if (result.ok) {
      throw new Error("Expected missing collider arcade contact data to fail.");
    }
    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "missing_component",
          path: `scenes[0].entities[${appendedEntityIndex}].components.collider`,
        }),
      ]),
    );
  });

  it("rejects falling motion paths that never enter the scene", () => {
    const document = createDefaultGameDocument();
    const appendedEntityIndex = document.scenes[0].entities.length;
    document.scenes[0].world.size = { width: 384, height: 384 };
    document.systems.push({
      id: "arcade-loop",
      enabled: true,
      mode: "catch-avoid",
      score: {
        start: 0,
        min: 0,
        max: 9999,
      },
      lives: {
        start: 3,
        min: 0,
        max: 3,
      },
      retry: {
        enabled: true,
      },
    });
    document.scenes[0].entities.push({
      id: "offscreen-star",
      name: "Offscreen Star",
      kind: "collectible",
      components: {
        transform: {
          position: { x: 500, y: 400 },
          size: { width: 28, height: 28 },
          layer: 8,
        },
        visual: {
          mode: "primitive",
          shape: "circle",
          color: "#facc15",
          opacity: 1,
        },
        collider: {
          shape: "rectangle",
          offset: { x: 0, y: 0 },
          isTrigger: true,
        },
        collectible: {
          value: 10,
        },
        arcadeObject: {
          role: "catch",
          scoreDelta: 10,
          lifeDelta: 0,
          resetOnContact: false,
        },
        fallingMotion: {
          speedY: 120,
          resetY: 400,
          bottomY: 450,
          laneX: 500,
        },
      },
    });

    const result = normalizeGameDocument(document);

    expect(result.ok).toBe(false);
    if (result.ok) {
      throw new Error("Expected off-scene falling motion to fail.");
    }
    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "invalid_range",
          path: `scenes[0].entities[${appendedEntityIndex}].components.fallingMotion.laneX`,
        }),
        expect.objectContaining({
          code: "invalid_range",
          path: `scenes[0].entities[${appendedEntityIndex}].components.fallingMotion.resetY`,
        }),
      ]),
    );
  });

  it("accepts maze-dot patrol hazards", () => {
    const document = createDefaultGameDocument();
    document.systems.push({
      id: "arcade-loop",
      enabled: true,
      mode: "maze-dot",
      score: {
        start: 0,
        min: 0,
        max: 9999,
        winScore: 30,
      },
      lives: {
        start: 3,
        min: 0,
        max: 3,
      },
      retry: {
        enabled: true,
      },
    });
    document.scenes[0].entities.push({
      id: "maze-patrol-hazard",
      name: "Maze Patrol Hazard",
      kind: "hazard",
      components: {
        transform: {
          position: { x: 160, y: 160 },
          size: { width: 32, height: 32 },
          layer: 8,
        },
        visual: {
          mode: "primitive",
          shape: "rectangle",
          color: "#f97316",
          opacity: 1,
        },
        collider: {
          shape: "rectangle",
          offset: { x: 0, y: 0 },
          isTrigger: true,
        },
        hazard: { effect: "lose-life" },
        arcadeObject: {
          role: "avoid",
          scoreDelta: 0,
          lifeDelta: -1,
          resetOnContact: false,
        },
        patrolMotion: {
          axis: "horizontal",
          speed: 80,
          min: 128,
          max: 320,
        },
      },
    });

    const result = normalizeGameDocument(document);

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }
    expect(
      result.document.scenes[0].entities.find(
        (entity) => entity.id === "maze-patrol-hazard",
      )?.components.patrolMotion,
    ).toEqual({
      axis: "horizontal",
      speed: 80,
      min: 128,
      max: 320,
    });
  });

  it("rejects patrol motion outside maze-dot arcade loops", () => {
    const document = createDefaultGameDocument();
    const appendedEntityIndex = document.scenes[0].entities.length;
    document.systems.push({
      id: "arcade-loop",
      enabled: true,
      mode: "catch-avoid",
      score: {
        start: 0,
        min: 0,
        max: 9999,
      },
      lives: {
        start: 3,
        min: 0,
        max: 3,
      },
      retry: {
        enabled: true,
      },
    });
    document.scenes[0].entities.push({
      id: "catch-patrol-hazard",
      name: "Catch Patrol Hazard",
      kind: "hazard",
      components: {
        transform: {
          position: { x: 160, y: 160 },
          size: { width: 32, height: 32 },
          layer: 8,
        },
        visual: {
          mode: "primitive",
          shape: "rectangle",
          color: "#f97316",
          opacity: 1,
        },
        collider: {
          shape: "rectangle",
          offset: { x: 0, y: 0 },
          isTrigger: true,
        },
        hazard: { effect: "lose-life" },
        arcadeObject: {
          role: "avoid",
          scoreDelta: 0,
          lifeDelta: -1,
          resetOnContact: false,
        },
        patrolMotion: {
          axis: "horizontal",
          speed: 80,
          min: 128,
          max: 320,
        },
      },
    });

    const result = normalizeGameDocument(document);

    expect(result.ok).toBe(false);
    if (result.ok) {
      throw new Error("Expected patrol motion outside maze-dot mode to fail.");
    }
    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "invalid_value",
          path: `scenes[0].entities[${appendedEntityIndex}].components.patrolMotion`,
        }),
      ]),
    );
  });

  it("rejects arcade contact data without an enabled arcade loop system", () => {
    const document = createDefaultGameDocument();
    const appendedEntityIndex = document.scenes[0].entities.length;
    document.scenes[0].entities.push({
      id: "loose-star",
      name: "Loose Star",
      kind: "collectible",
      components: {
        transform: {
          position: { x: 96, y: 160 },
          size: { width: 28, height: 28 },
          layer: 8,
        },
        visual: {
          mode: "primitive",
          shape: "circle",
          color: "#facc15",
          opacity: 1,
        },
        collider: {
          shape: "rectangle",
          offset: { x: 0, y: 0 },
          isTrigger: true,
        },
        collectible: {
          value: 10,
        },
        arcadeObject: {
          role: "catch",
          scoreDelta: 10,
          lifeDelta: 0,
          resetOnContact: false,
        },
      },
    });

    const result = normalizeGameDocument(document);

    expect(result.ok).toBe(false);
    if (result.ok) {
      throw new Error("Expected loose arcade contact data to fail.");
    }
    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "missing_system",
          path: `scenes[0].entities[${appendedEntityIndex}].components.arcadeObject`,
        }),
      ]),
    );
  });
});

function createHazardMotionDocument(): GameDocument {
  const outcome = buildStarterPromptCreationOutcome({
    gameName: "Motion Test",
    prompt: "catch falling stars and avoid rocks",
    ageBand: "11-13",
  });
  if (outcome.kind !== "create") {
    throw new Error("Expected catch/avoid starter document.");
  }
  return structuredClone(outcome.document);
}

type HazardPoolFixture = {
  document: GameDocument;
  hazards: ArcadeHazardConfiguration;
};

function createBoundedHazardPoolDocument(): HazardPoolFixture {
  const document = createHazardMotionDocument();
  const scene = document.scenes[0];
  const sourceHazard = scene.entities.find(
    (entity) => entity.components.arcadeObject?.role === "avoid",
  );
  const arcadeSystem = document.systems.find(
    (
      system,
    ): system is Extract<
      GameDocument["systems"][number],
      { id: "arcade-loop" }
    > => system.id === "arcade-loop",
  );
  if (!sourceHazard?.components.spawner || !arcadeSystem) {
    throw new Error("Expected generated hazard and arcade system.");
  }

  const pool = [
    { entityId: "hazard-pool-1", hazardTypeId: "snow-clump" },
    { entityId: "hazard-pool-2", hazardTypeId: "lantern-shadow" },
    { entityId: "hazard-pool-3", hazardTypeId: "snow-clump" },
    { entityId: "hazard-pool-4", hazardTypeId: "lantern-shadow" },
    { entityId: "hazard-pool-5", hazardTypeId: "snow-clump" },
  ];
  scene.entities = scene.entities.filter(
    (entity) => entity.components.arcadeObject?.role !== "avoid",
  );
  scene.entities.push(
    ...pool.map(({ entityId }, index) => {
      const entity = structuredClone(sourceHazard);
      entity.id = entityId;
      entity.name = `Hazard Pool ${index + 1}`;
      entity.components.spawner!.seed = `hazard-pool-seed-${index + 1}`;
      return entity;
    }),
  );
  const hazards: ArcadeHazardConfiguration = {
    seed: "snowy-hazard-schedule",
    poolCapacity: 5,
    types: [
      {
        id: "snow-clump",
        label: "snow clump",
        baseSpeed: 160,
        speedVariation: 0.15,
        spawnWeight: 1,
        allowedEntries: ["top", "left", "right"],
        motionProfiles: ["straight", "diagonal", "weave"],
      },
      {
        id: "lantern-shadow",
        label: "lantern shadow",
        baseSpeed: 140,
        speedVariation: 0.1,
        spawnWeight: 2,
        allowedEntries: ["top", "right"],
        motionProfiles: ["straight", "diagonal"],
      },
    ],
    pool,
  };
  arcadeSystem.hazards = hazards;
  return { document, hazards };
}

function createLegacySingleHazardDocument(): GameDocument {
  const document = createHazardMotionDocument();
  const arcadeSystem = document.systems.find(
    (system) => system.id === "arcade-loop",
  );
  if (arcadeSystem?.id === "arcade-loop") {
    delete arcadeSystem.hazards;
  }
  let keptAvoidHazard = false;
  document.scenes[0].entities = document.scenes[0].entities.filter((entity) => {
    if (entity.components.arcadeObject?.role !== "avoid") {
      return true;
    }
    if (keptAvoidHazard) {
      return false;
    }
    keptAvoidHazard = true;
    return true;
  });
  return document;
}

function findAvoidSpawner(document: GameDocument): SpawnerComponent {
  const spawner = document.scenes[0].entities.find(
    (entity) => entity.components.arcadeObject?.role === "avoid",
  )?.components.spawner;
  if (!spawner) {
    throw new Error("Expected avoid spawner.");
  }
  return spawner;
}
