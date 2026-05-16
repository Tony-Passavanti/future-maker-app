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
});
