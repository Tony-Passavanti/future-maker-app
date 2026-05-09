import { existsSync } from "node:fs";
import { join } from "node:path";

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
});
