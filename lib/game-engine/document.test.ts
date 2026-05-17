import { describe, expect, it } from "vitest";

import { createDefaultGameDocument } from "./defaultDocument";
import { normalizeGameDocument } from "./document";

describe("V1 game document normalization", () => {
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
      throw new Error("Expected missing terrain asset references to be invalid.");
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
});
