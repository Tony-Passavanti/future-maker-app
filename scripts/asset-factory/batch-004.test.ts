import { describe, expect, it } from "vitest";

import { buildBatch004 } from "./build-batch-004.mjs";

describe("batch-004 manifest builder", () => {
  it("emits 96 complete arcade asset records", () => {
    const batch = buildBatch004({ generatedAt: "2026-07-23T00:00:00.000Z" });

    expect(batch.productionManifest.assets).toHaveLength(96);
    expect(
      batch.productionManifest.assets.map((asset) => asset.assetId),
    ).toHaveLength(new Set(batch.productionManifest.assets.map((asset) => asset.assetId)).size);
    expect(batch.productionManifest.assets).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          assetId: "bakery-parade-mixing-bowl-catcher-01",
          role: "arcade-player-object",
          styleContract: "pixi-overhead-arcade-v1",
          sourceNeedIds: ["need-bakery-parade-player"],
          characterIdentityLock: expect.any(Object),
          animationContract: expect.any(Object),
        }),
      ]),
    );
  });
});
