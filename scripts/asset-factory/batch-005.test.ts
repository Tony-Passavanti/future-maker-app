import { describe, expect, it } from "vitest";

import {
  assertAssetIdsAreNew,
  buildBatch005,
  listPriorAcceptedAssetIds,
} from "./build-batch-005.mjs";

describe("batch-005 arcade asset factory", () => {
  it("plans exactly 96 distinct new visual assets across the required arcade roles", () => {
    const { assets } = buildBatch005({ existingAcceptedAssetIds: ["old-asset"] });

    expect(assets).toHaveLength(96);
    expect(new Set(assets.map((asset) => asset.assetId)).size).toBe(96);
    expect(assets.map((asset) => asset.assetId)).not.toContain("old-asset");
    expect(assets.filter((asset) => asset.role === "background")).toHaveLength(12);
    expect(assets.filter((asset) => asset.role === "prop")).toHaveLength(18);
    expect(assets.filter((asset) => asset.role === "npc")).toHaveLength(12);
    expect(assets.filter((asset) => asset.role === "ui-icon")).toHaveLength(12);
    expect(assets.filter((asset) => asset.role === "collectible")).toHaveLength(12);
    expect(assets.filter((asset) => ["hazard", "projectile", "effect"].includes(asset.role))).toHaveLength(18);
  });

  it("rejects collisions with factory asset IDs imported from prior batches", async () => {
    const priorIds = await listPriorAcceptedAssetIds();

    expect(priorIds).toContain("bakery-parade-mixing-bowl-catcher-01");
    expect(() =>
      assertAssetIdsAreNew(
        ["bakery-parade-mixing-bowl-catcher-01"],
        priorIds,
      ),
    ).toThrow("Asset ID collision: bakery-parade-mixing-bowl-catcher-01");
  });
});
