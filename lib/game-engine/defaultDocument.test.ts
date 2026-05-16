import { describe, expect, it } from "vitest";

import { createDefaultGameDocument } from "./defaultDocument";
import { normalizeGameDocument } from "./document";

describe("V1 default game document", () => {
  it("creates a valid forest crossing starter document", () => {
    const result = normalizeGameDocument(createDefaultGameDocument());

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }

    const document = result.document;
    const scene = document.scenes.find(
      (candidate) => candidate.id === "forest-crossing",
    );
    const entityIds = scene?.entities.map((entity) => entity.id) ?? [];
    const player = scene?.entities.find((entity) => entity.id === "player");
    const chest = scene?.entities.find(
      (entity) => entity.id === "treasure-chest-01",
    );

    expect(document).toEqual(
      expect.objectContaining({
        id: "forest-crossing-starter",
        startSceneId: "forest-crossing",
        title: "Forest Crossing Adventure",
      }),
    );
    expect(scene).toEqual(
      expect.objectContaining({
        id: "forest-crossing",
        name: "Forest Crossing",
        world: expect.objectContaining({
          size: { width: 1920, height: 1280 },
          grid: { cellSize: 64, visible: false },
        }),
      }),
    );
    expect(player?.components.transform?.position).toEqual({
      x: 96,
      y: 1056,
    });
    expect(entityIds).toEqual(
      expect.arrayContaining([
        "bridge-crossing-01",
        "tree-large-01-base",
        "tree-small-01",
        "rock-large-01",
        "bush-01",
        "mushroom-01",
        "signpost-01",
        "treasure-chest-01",
        "northeast-exit",
      ]),
    );
    expect(entityIds).not.toEqual(
      expect.arrayContaining(["blocked-boundary-north", "creek-north"]),
    );
    expect(chest?.components.interaction).toEqual(
      expect.objectContaining({
        prompt: "Press Enter to Open",
      }),
    );
  });

  it("uses asset visuals for starter props and interactables", () => {
    const result = normalizeGameDocument(createDefaultGameDocument());

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }

    const document = result.document;
    const scene = document.scenes[0];
    const expectedAssetVisuals = {
      "bridge-crossing-01": "bridge-crossing-01",
      "tree-large-01-base": "tree-large-base-01",
      "tree-large-01-canopy": "tree-large-canopy-01",
      "tree-small-01": "tree-small-01",
      "rock-large-01": "rock-large-01",
      "rock-small-01": "rock-small-01",
      "bush-01": "bush-01",
      "mushroom-01": "mushroom-cluster-01",
      "signpost-01": "signpost-01",
      "treasure-chest-01": "treasure-chest-closed",
    } as const;

    for (const [entityId, assetId] of Object.entries(expectedAssetVisuals)) {
      const entity = scene.entities.find((candidate) => candidate.id === entityId);

      expect(entity?.components.visual).toEqual(
        expect.objectContaining({
          mode: "asset",
          assetId,
        }),
      );
      expect(document.assets.some((asset) => asset.id === assetId)).toBe(true);
    }

    const chest = scene.entities.find(
      (entity) => entity.id === "treasure-chest-01",
    );
    expect(chest?.kind).toBe("container");
    expect(chest?.components.interaction).toEqual({
      prompt: "Press Enter to Open",
      action: "openContainer",
    });
    expect(chest?.components.container).toEqual({
      closedAssetId: "treasure-chest-closed",
      openAssetId: "treasure-chest-open",
      rewardItemIds: ["gem-01"],
    });
  });

  it("has no primitive visuals in the default starter scene", () => {
    const result = normalizeGameDocument(createDefaultGameDocument());

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }

    const primitiveVisualEntityIds = result.document.scenes[0].entities
      .filter((entity) => entity.components.visual?.mode === "primitive")
      .map((entity) => entity.id);

    expect(primitiveVisualEntityIds).toEqual([]);
  });
});
