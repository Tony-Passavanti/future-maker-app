import { describe, expect, it } from "vitest";

import {
  adaptFactoryAssetCatalogEntry,
  validateSharedAssetCatalogEntries,
  type FactoryAssetCatalogEntry,
  type SharedAssetCatalogEntry,
} from "./assetCatalog";
import { findBundledAssetCatalogEntries } from "./assets";

describe("shared asset catalog contract", () => {
  it("validates bundled catalog entries against the asset factory contract", () => {
    const entries = findBundledAssetCatalogEntries({});

    expect(entries.length).toBeGreaterThan(0);
    expect(validateSharedAssetCatalogEntries(entries)).toEqual([]);
    expect(entries).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "hero-sprite",
          packId: "first-pixi-forest",
          roles: ["player-character"],
          styleContract: "pixi-top-down-adventure-v1",
          animationContract: expect.objectContaining({
            kind: "adventure-character",
            framesPerAnimation: {
              idle: 1,
              walk: 3,
              jump: 3,
              crouch: 1,
            },
          }),
        }),
      ]),
    );
  });

  it("reports invalid catalog fields with stable issue paths", () => {
    const [entry] = findBundledAssetCatalogEntries({});
    const invalidEntry: SharedAssetCatalogEntry = {
      ...entry,
      id: "Invalid ID",
      assetIds: [],
      packId: "",
      roles: ["player-character"],
      styleContract: "pixi-top-down-adventure-v1",
      tags: ["hero", " "],
      aliases: [],
      defaultSize: { width: 0, height: 42 },
      defaultAnchor: { x: 1.5, y: 1 },
    };

    expect(validateSharedAssetCatalogEntries([invalidEntry])).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          path: "[0].id",
          code: "invalid_id",
        }),
        expect.objectContaining({
          path: "[0].assetIds",
          code: "missing_asset_ids",
        }),
        expect.objectContaining({
          path: "[0].packId",
          code: "invalid_pack_id",
        }),
        expect.objectContaining({
          path: "[0].aliases",
          code: "missing_aliases",
        }),
        expect.objectContaining({
          path: "[0].defaultSize.width",
          code: "invalid_size",
        }),
        expect.objectContaining({
          path: "[0].defaultAnchor.x",
          code: "invalid_anchor",
        }),
        expect.objectContaining({
          path: "[0].tags[1]",
          code: "invalid_term",
        }),
      ]),
    );
  });

  it("reports duplicate catalog entry ids", () => {
    const [entry] = findBundledAssetCatalogEntries({});

    expect(validateSharedAssetCatalogEntries([entry, entry])).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          path: "[1].id",
          code: "duplicate_entry_id",
        }),
      ]),
    );
  });

  it("reports frame counts for unknown animation states", () => {
    const [entry] = findBundledAssetCatalogEntries({
      role: "player-character",
    });
    const invalidEntry: SharedAssetCatalogEntry = {
      ...entry,
      animationContract: {
        kind: "adventure-character",
        states: ["idle"],
        directions: ["down"],
        framesPerAnimation: {
          idle: 1,
          walk: 3,
        },
      },
    };

    expect(validateSharedAssetCatalogEntries([invalidEntry])).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          path: "[0].animationContract.framesPerAnimation.walk",
          code: "unknown_state_frame_count",
        }),
      ]),
    );
  });

  it("adapts accepted factory manifest entries into shared catalog entries", () => {
    const factoryEntry: FactoryAssetCatalogEntry = {
      assetId: "star-seed-01",
      assetIds: ["star-seed-01"],
      assetSources: {
        "star-seed-01": "/game-engine-assets/items/star-seed-01.png",
      },
      packId: "moon-garden-adventure-pack",
      role: "collectible",
      styleContract: "pixi-top-down-adventure-v1",
      src: "/game-engine-assets/items/star-seed-01.png",
      animations: [],
      defaultSize: { width: 28, height: 28 },
      defaultAnchor: { x: 0.5, y: 0.5 },
      tags: ["star", "seed", "collectible", "magic"],
      aliases: ["star seed", "magic seed", "collectible"],
      batchId: "batch-001",
      licenseType: "internal-prototype-codex-image-gen-terms",
      usageEligibility: "internal-prototype",
      status: "accepted",
    };

    const entry = adaptFactoryAssetCatalogEntry(factoryEntry);

    expect(entry).toEqual(
      expect.objectContaining({
        id: "star-seed-01",
        assetIds: ["star-seed-01"],
        packId: "moon-garden-adventure-pack",
        roles: ["collectible"],
        styleContract: "pixi-top-down-adventure-v1",
      }),
    );
    expect(validateSharedAssetCatalogEntries([entry])).toEqual([]);
  });

  it("rejects factory manifest entries that are not accepted", () => {
    const factoryEntry: FactoryAssetCatalogEntry = {
      assetId: "star-seed-01",
      assetIds: ["star-seed-01"],
      assetSources: {
        "star-seed-01": "/game-engine-assets/items/star-seed-01.png",
      },
      packId: "moon-garden-adventure-pack",
      role: "collectible",
      styleContract: "pixi-top-down-adventure-v1",
      src: "/game-engine-assets/items/star-seed-01.png",
      animations: [],
      defaultSize: { width: 28, height: 28 },
      defaultAnchor: { x: 0.5, y: 0.5 },
      tags: ["star", "seed", "collectible", "magic"],
      aliases: ["star seed", "magic seed", "collectible"],
      batchId: "batch-001",
      licenseType: "internal-prototype-codex-image-gen-terms",
      usageEligibility: "internal-prototype",
      status: "needs-retry",
    };

    expect(() => adaptFactoryAssetCatalogEntry(factoryEntry)).toThrow(
      "Cannot adapt non-accepted factory asset: star-seed-01",
    );
  });
});
