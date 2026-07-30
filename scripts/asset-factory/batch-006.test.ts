import { describe, expect, it } from "vitest";

import { buildBatch006 } from "./build-batch-006.mjs";

describe("batch-006 manifest", () => {
  it("plans exactly 96 novel arcade assets", () => {
    const { assets, batch } = buildBatch006({
      generatedAt: "2026-07-30T00:00:00.000Z",
      existingAcceptedAssetIds: ["paper-plane-port-background"],
    });

    expect(assets).toHaveLength(96);
    expect(new Set(assets.map((asset: { assetId: string }) => asset.assetId)).size).toBe(96);
    expect(assets.map((asset: { assetId: string }) => asset.assetId)).not.toContain("paper-plane-port-background");
    expect(batch.targetCounts).toEqual({ background: 12, prop: 18, npc: 12, "ui-icon": 12, collectible: 12, hazard: 12, projectile: 3, effect: 3, item: 12 });
  });
});
