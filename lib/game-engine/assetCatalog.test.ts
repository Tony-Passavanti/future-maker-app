import { describe, expect, it } from "vitest";

import {
  validateSharedAssetCatalogEntries,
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
});
