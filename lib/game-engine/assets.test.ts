import { existsSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";

import { describe, expect, it } from "vitest";

import { resolveBundledStarterAsset } from "./assets";

describe("V1 bundled starter assets", () => {
  it("resolves bundled starter assets from the manifest", () => {
    const assetIds = [
      "hero-sprite",
      "gem-01",
      "treasure-chest-closed",
      "treasure-chest-open",
      "message-panel",
      "forest-ground-tile",
    ];

    for (const assetId of assetIds) {
      const asset = resolveBundledStarterAsset(assetId);

      expect(asset).toEqual(
        expect.objectContaining({
          id: assetId,
          kind: "image",
          src: expect.stringMatching(/^\/game-engine-samples\/.+\.png$/),
        }),
      );
      expect(
        existsSync(join(process.cwd(), "public", asset.src.slice(1))),
      ).toBe(true);
    }
  });

  it("copies the curated first-pixi runtime asset files", () => {
    const assetRoot = join(process.cwd(), "public", "game-engine-assets");
    const requiredRuntimeAssets = [
      "player/idle/down.png",
      "player/walk/down/1.png",
      "player/jump/up-right/3.png",
      "player/crouch/left.png",
      "map/tiles/ground/grass-01.png",
      "map/tiles/paths/dirt-center-01.png",
      "map/tiles/water/water-01.png",
      "map/tiles/edges/bridge-horizontal.png",
      "map/props/interactables/treasure-chest-closed-01.png",
      "map/props/plants/bush-01.png",
      "map/props/rocks/rock-large-01.png",
      "map/props/structures/bridge-crossing-01.png",
      "map/props/trees/tree-small-01.png",
      "ui/messages/message-panel-01.png",
    ];

    for (const assetPath of requiredRuntimeAssets) {
      expect(existsSync(join(assetRoot, assetPath))).toBe(true);
    }

    expect(listRuntimeAssetFiles(assetRoot)).toHaveLength(140);
    expect(existsSync(join(assetRoot, "source"))).toBe(false);
    expect(existsSync(join(assetRoot, "dist"))).toBe(false);
  });
});

const listRuntimeAssetFiles = (assetRoot: string): string[] => {
  if (!existsSync(assetRoot)) {
    return [];
  }

  return readdirSync(assetRoot, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) =>
      relative(assetRoot, join(entry.parentPath, entry.name)).replaceAll(
        "\\",
        "/",
      ),
    )
    .sort();
};
