import { existsSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";

import { describe, expect, it } from "vitest";

import {
  copyBundledCatalogAssetToManifest,
  findBundledAssetCatalogEntries,
  resolveBundledCatalogAsset,
  resolveBundledStarterAsset,
} from "./assets";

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

      expect(asset).toEqual(expectedStarterAssets[assetId]);
      expect(
        existsSync(join(process.cwd(), "public", asset.src.slice(1))),
      ).toBe(true);
    }
  });

  it("finds compatible bundled assets by role and tags", () => {
    const playerMatches = findBundledAssetCatalogEntries({
      role: "player-character",
      tags: ["hero"],
    });
    const treeMatches = findBundledAssetCatalogEntries({
      role: "prop",
      tags: ["tree"],
    });

    expect(playerMatches).toEqual([
      expect.objectContaining({
        id: "hero-sprite",
        assetIds: ["hero-sprite"],
        roles: expect.arrayContaining(["player-character"]),
        tags: expect.arrayContaining(["hero", "top-down"]),
        aliases: expect.arrayContaining(["character", "avatar", "kid"]),
        defaultSize: { width: 42, height: 42 },
        defaultAnchor: { x: 0.5, y: 1 },
        animationContract: expect.objectContaining({
          states: ["idle", "walk", "jump", "crouch"],
          directions: [
            "up",
            "down",
            "left",
            "right",
            "up-left",
            "up-right",
            "down-left",
            "down-right",
          ],
        }),
      }),
    ]);
    expect(treeMatches.map((entry) => entry.id)).toEqual(
      expect.arrayContaining(["tree-large-01", "tree-small-01"]),
    );
    expect(
      findBundledAssetCatalogEntries({
        role: "prop",
        tags: ["tree", "large"],
      }).map((entry) => entry.id),
    ).toEqual(["tree-large-01"]);
    expect(
      findBundledAssetCatalogEntries({
        role: "container",
        tags: ["chest"],
      }).map((entry) => entry.id),
    ).toEqual(["treasure-chest"]);
    expect(
      findBundledAssetCatalogEntries({
        role: "prop",
        tags: ["chest"],
      }).map((entry) => entry.id),
    ).toEqual([]);
    expect(
      findBundledAssetCatalogEntries({
        role: "player-character",
        tags: ["tree"],
      }),
    ).toEqual([]);
  });

  it("resolves selected bundled catalog entries into manifest assets", () => {
    const chestAssets = resolveBundledCatalogAsset("treasure-chest");
    const manifest = copyBundledCatalogAssetToManifest(
      [resolveBundledStarterAsset("gem-01")],
      "treasure-chest",
    );

    expect(chestAssets.map((asset) => asset.id)).toEqual([
      "treasure-chest-closed",
      "treasure-chest-open",
    ]);
    expect(manifest.map((asset) => asset.id)).toEqual([
      "gem-01",
      "treasure-chest-closed",
      "treasure-chest-open",
    ]);
    expect(manifest.map((asset) => asset.id)).not.toContain("hero-sprite");

    for (const asset of chestAssets) {
      expect(asset.src).toMatch(/^\/game-engine-assets\/.+\.png$/);
      expect(
        existsSync(join(process.cwd(), "public", asset.src.slice(1))),
      ).toBe(true);
    }
  });

  it("describes the migrated player animation frames in numeric order", () => {
    const [playerAsset] = resolveBundledCatalogAsset("hero-sprite");
    const animationNames = playerAsset.animations.map(
      (animation) => animation.name,
    );

    expect(animationNames).toEqual(
      expect.arrayContaining([
        "idle-down",
        "walk-left",
        "jump-up-right",
        "crouch-up",
      ]),
    );
    expect(
      playerAsset.animations.find((animation) => animation.name === "walk-down")
        ?.frames,
    ).toEqual([
      "/game-engine-assets/player/walk/down/1.png",
      "/game-engine-assets/player/walk/down/2.png",
      "/game-engine-assets/player/walk/down/3.png",
    ]);
    expect(
      playerAsset.animations.find((animation) => animation.name === "idle-down")
        ?.frames,
    ).toEqual(["/game-engine-assets/player/idle/down.png"]);
  });

  it("points bundled catalog asset sources at existing files", () => {
    const entries = findBundledAssetCatalogEntries({});
    const seenAssetIds = new Set<string>();

    for (const entry of entries) {
      for (const asset of resolveBundledCatalogAsset(entry.id)) {
        if (seenAssetIds.has(asset.id)) {
          continue;
        }
        seenAssetIds.add(asset.id);

        expect(
          existsSync(join(process.cwd(), "public", asset.src.slice(1))),
        ).toBe(true);

        for (const animation of asset.animations) {
          for (const frame of animation.frames) {
            expect(
              existsSync(join(process.cwd(), "public", frame.slice(1))),
            ).toBe(true);
          }
        }
      }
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

const expectedStarterAssets: Record<string, unknown> = {
  "hero-sprite": expect.objectContaining({
    id: "hero-sprite",
    kind: "image",
    src: "/game-engine-assets/player/idle/down.png",
  }),
  "gem-01": expect.objectContaining({
    id: "gem-01",
    kind: "image",
    src: "/game-engine-samples/gem.png",
  }),
  "treasure-chest-closed": expect.objectContaining({
    id: "treasure-chest-closed",
    kind: "image",
    src: "/game-engine-assets/map/props/interactables/treasure-chest-closed-01.png",
  }),
  "treasure-chest-open": expect.objectContaining({
    id: "treasure-chest-open",
    kind: "image",
    src: "/game-engine-assets/map/props/interactables/treasure-chest-open-01.png",
  }),
  "message-panel": expect.objectContaining({
    id: "message-panel",
    kind: "image",
    src: "/game-engine-assets/ui/messages/message-panel-01.png",
  }),
  "forest-ground-tile": expect.objectContaining({
    id: "forest-ground-tile",
    kind: "image",
    src: "/game-engine-assets/map/tiles/ground/forest-floor-01.png",
  }),
};
