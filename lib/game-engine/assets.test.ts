import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";

import { describe, expect, it } from "vitest";

import type {
  SharedAssetAnimationContract,
  SharedAssetCatalogQuery,
  SharedAssetCatalogRole,
  SharedAssetStyleContract,
} from "./assetCatalog";
import {
  copyBundledCatalogAssetToManifest,
  copySharedCatalogAssetToManifest,
  copyMatchingSharedCatalogAssetToManifest,
  createBundledStarterAssets,
  findBundledAssetCatalogEntries,
  findSharedAssetCatalogEntries,
  resolveBundledCatalogAsset,
  resolveBundledStarterAsset,
} from "./assets";
import batch004ArcadeCatalog from "./batch004ArcadeCatalog.json";
import batch005ArcadeCatalog from "./batch005ArcadeCatalog.json";
import type { GameAsset } from "./types";

describe("V1 bundled starter assets", () => {
  it("projects every accepted factory manifest entry into the runtime catalog once", () => {
    const acceptedAssets = loadAcceptedFactoryAssets();
    const runtimeEntries = findSharedAssetCatalogEntries({}).filter(
      (entry) => entry.batchId,
    );

    expect(runtimeEntries.map((entry) => entry.id).sort()).toEqual(
      acceptedAssets.map((entry) => entry.assetId).sort(),
    );

    for (const acceptedAsset of acceptedAssets) {
      const matches = runtimeEntries.filter(
        (entry) => entry.id === acceptedAsset.assetId,
      );

      expect(matches).toHaveLength(1);
      expect(matches[0]).toEqual(
        expect.objectContaining({
          packId: acceptedAsset.packId,
          roles: [acceptedAsset.role],
          styleContract: acceptedAsset.styleContract,
          usageEligibility: "internal-prototype",
          licenseType: acceptedAsset.licenseType,
          batchId: acceptedAsset.batchId,
          defaultSize: acceptedAsset.defaultSize,
          defaultAnchor: acceptedAsset.defaultAnchor,
          ...(acceptedAsset.animationContract
            ? { animationContract: acceptedAsset.animationContract }
            : {}),
        }),
      );
      expect(matches[0]?.tags).toEqual(
        expect.arrayContaining(normalizeFixtureTerms(acceptedAsset.tags)),
      );
      expect(matches[0]?.aliases).toEqual(
        normalizeFixtureTerms(acceptedAsset.aliases),
      );

      const runtimeAssets = resolveBundledCatalogAsset(acceptedAsset.assetId);
      const expectedSources = Object.values(acceptedAsset.assetSources);
      expect(runtimeAssets.map((asset) => asset.src).sort()).toEqual(
        [...new Set(expectedSources)].sort(),
      );
      if (expectedSources.length === 1) {
        expect(runtimeAssets[0]?.animations).toEqual(acceptedAsset.animations);
      }
    }
  });

  it("resolves bundled starter assets from the manifest", () => {
    const starterAssets = createBundledStarterAssets();

    expect(starterAssets.map((asset) => asset.id)).toEqual(
      expect.arrayContaining([
        "hero-sprite",
        "gem-01",
        "treasure-chest-closed",
        "treasure-chest-open",
        "message-panel",
        "forest-ground-tile",
        "grass-01",
        "water-connect-06",
        "dirt-connect-10",
      ]),
    );

    for (const expectedAsset of starterAssets) {
      const asset = resolveBundledStarterAsset(expectedAsset.id);

      expect(asset).toEqual(expectedAsset);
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

    expect(playerMatches.find((entry) => entry.id === "hero-sprite")).toEqual(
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
    );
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

  it("copies a matching shared warehouse asset into the document manifest once", () => {
    const [treeEntry] = findSharedAssetCatalogEntries({
      role: "prop",
      styleContract: "pixi-top-down-adventure-v1",
      tags: ["tree"],
      aliases: ["large tree"],
    });
    const manifestWithTree = copyMatchingSharedCatalogAssetToManifest(
      [
        resolveBundledStarterAsset("gem-01"),
        {
          id: "tree-large-base-01",
          kind: "image",
          src: "/tampered/tree-base.png",
          animations: [],
        },
      ],
      {
        role: "prop",
        styleContract: "pixi-top-down-adventure-v1",
        tags: ["tree"],
        aliases: ["large tree"],
      },
    );
    const manifestAfterSecondCopy = copyMatchingSharedCatalogAssetToManifest(
      manifestWithTree,
      {
        role: "prop",
        styleContract: "pixi-top-down-adventure-v1",
        tags: ["tree"],
        aliases: ["large tree"],
      },
    );

    expect(treeEntry).toEqual(
      expect.objectContaining({
        id: "tree-large-01",
        assetIds: ["tree-large-base-01", "tree-large-canopy-01"],
        roles: ["prop"],
        styleContract: "pixi-top-down-adventure-v1",
      }),
    );
    expect(treeEntry).not.toHaveProperty("style");
    expect(manifestWithTree.map((asset) => asset.id)).toEqual([
      "gem-01",
      "tree-large-base-01",
      "tree-large-canopy-01",
    ]);
    expect(manifestWithTree).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "tree-large-base-01",
          src: expect.stringMatching(/^\/game-engine-assets\//),
          source: expect.objectContaining({
            type: "shared-warehouse",
            catalogAssetId: "tree-large-01",
            role: "prop",
            styleContract: "pixi-top-down-adventure-v1",
          }),
        }),
        expect.objectContaining({
          id: "tree-large-canopy-01",
          source: expect.objectContaining({
            type: "shared-warehouse",
            catalogAssetId: "tree-large-01",
            role: "prop",
            styleContract: "pixi-top-down-adventure-v1",
          }),
        }),
      ]),
    );
    expect(manifestAfterSecondCopy.map((asset) => asset.id)).toEqual([
      "gem-01",
      "tree-large-base-01",
      "tree-large-canopy-01",
    ]);
  });

  it("replaces stale manifest assets when copying shared warehouse assets", () => {
    const manifest = copySharedCatalogAssetToManifest(
      [
        {
          id: "mushroom-cluster-01",
          kind: "image",
          src: "/tampered/mushroom.png",
          animations: [
            {
              name: "idle",
              frames: ["/tampered/frame.png"],
              frameDurationMs: 100,
            },
          ],
        },
      ],
      "mushroom-cluster-01",
    );

    expect(manifest).toEqual([
      expect.objectContaining({
        id: "mushroom-cluster-01",
        src: "/game-engine-assets/map/props/plants/mushroom-cluster-01.png",
        animations: [],
        source: expect.objectContaining({
          type: "shared-warehouse",
          catalogAssetId: "mushroom-cluster-01",
          role: "prop",
          styleContract: "pixi-top-down-adventure-v1",
        }),
      }),
    ]);
  });

  it("resolves accepted asset factory batch entries into manifest assets", () => {
    const moonGardenProps = findBundledAssetCatalogEntries({
      role: "prop",
      tags: ["moon", "garden"],
    });
    const starSeedAssets = resolveBundledCatalogAsset("star-seed-01");
    const crystalPondAssets = resolveBundledCatalogAsset(
      "crystal-pond-tileset-01",
    );
    const basketAssets = resolveBundledCatalogAsset("star-catcher-basket-01");
    const sparkleAssets = resolveBundledCatalogAsset("sparkle-catch-effect-01");

    expect(moonGardenProps.map((entry) => entry.id)).toEqual(
      expect.arrayContaining(["moon-flower-01", "moon-gate-01"]),
    );
    expect(starSeedAssets).toEqual([
      expect.objectContaining({
        id: "star-seed-01",
        src: "/game-engine-assets/items/star-seed-01.png",
      }),
    ]);
    expect(crystalPondAssets.map((asset) => asset.id)).toEqual([
      "crystal-pond-water-01",
      "crystal-pond-bank-n",
      "crystal-pond-bank-e",
      "crystal-pond-bank-s",
      "crystal-pond-bank-w",
    ]);
    expect(
      basketAssets[0]?.animations.map((animation) => animation.name),
    ).toEqual(["idle", "catch", "hit"]);
    expect(sparkleAssets[0]?.animations[0]?.frames).toEqual([
      "/game-engine-assets/arcade/effects/sparkle-catch-effect-01/1.png",
      "/game-engine-assets/arcade/effects/sparkle-catch-effect-01/2.png",
      "/game-engine-assets/arcade/effects/sparkle-catch-effect-01/3.png",
      "/game-engine-assets/arcade/effects/sparkle-catch-effect-01/4.png",
    ]);

    for (const asset of [
      ...starSeedAssets,
      ...crystalPondAssets,
      ...basketAssets,
      ...sparkleAssets,
    ]) {
      expect(
        existsSync(join(process.cwd(), "public", asset.src.slice(1))),
      ).toBe(true);
    }
  });

  it("resolves second asset factory batch entries into manifest assets", () => {
    const coralProps = findBundledAssetCatalogEntries({
      role: "prop",
      tags: ["coral", "reef"],
    });
    const diverAssets = resolveBundledCatalogAsset("coral-cove-diver-01");
    const reefLagoonAssets = resolveBundledCatalogAsset(
      "reef-lagoon-tileset-01",
    );
    const submarineAssets = resolveBundledCatalogAsset("bubble-submarine-01");
    const bubbleEffectAssets = resolveBundledCatalogAsset(
      "bubble-pop-effect-01",
    );

    expect(coralProps.map((entry) => entry.id)).toEqual(
      expect.arrayContaining(["tide-door-01", "coral-lantern-01"]),
    );
    expect(
      findBundledAssetCatalogEntries({
        role: "npc",
        tags: ["reef", "friendly"],
      }).map((entry) => entry.id),
    ).toEqual(
      expect.arrayContaining([
        "coral-cove-guide-01",
        "turtle-companion-01",
        "reef-helper-crab-01",
      ]),
    );
    expect(
      diverAssets[0]?.animations.find(
        (animation) => animation.name === "walk-down",
      )?.frames,
    ).toEqual([
      "/game-engine-assets/characters/coral-cove-diver-01/walk/down/1.png",
      "/game-engine-assets/characters/coral-cove-diver-01/walk/down/2.png",
      "/game-engine-assets/characters/coral-cove-diver-01/walk/down/3.png",
    ]);
    expect(reefLagoonAssets.map((asset) => asset.id)).toEqual([
      "reef-lagoon-water-01",
      "reef-lagoon-bank-n",
      "reef-lagoon-bank-e",
      "reef-lagoon-bank-s",
      "reef-lagoon-bank-w",
    ]);
    expect(
      submarineAssets[0]?.animations.map((animation) => animation.name),
    ).toEqual(["idle", "collect", "hit"]);
    expect(bubbleEffectAssets[0]?.animations[0]?.frames).toEqual([
      "/game-engine-assets/arcade/effects/bubble-pop-effect-01/1.png",
      "/game-engine-assets/arcade/effects/bubble-pop-effect-01/2.png",
      "/game-engine-assets/arcade/effects/bubble-pop-effect-01/3.png",
      "/game-engine-assets/arcade/effects/bubble-pop-effect-01/4.png",
    ]);

    for (const asset of [
      ...diverAssets,
      ...reefLagoonAssets,
      ...submarineAssets,
      ...bubbleEffectAssets,
    ]) {
      expect(
        existsSync(join(process.cwd(), "public", asset.src.slice(1))),
      ).toBe(true);
    }
  });

  it("preserves the authored coral cove diver animation contract", () => {
    const diver = findSharedAssetCatalogEntries({
      role: "player-character",
      styleContract: "pixi-top-down-adventure-v1",
    }).find((entry) => entry.id === "coral-cove-diver-01");

    expect(diver?.animationContract).toEqual({
      kind: "adventure-character",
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
      framesPerAnimation: {
        idle: 1,
        walk: 3,
        jump: 3,
        crouch: 1,
      },
    });
  });

  it("exposes the batch-003 arcade catch/avoid warehouse assets with runtime-safe metadata", () => {
    const expectedRoleById = new Map<string, string>([
      ["sun-sail-catcher-01", "arcade-player-object"],
      ["petal-catcher-cart-01", "arcade-player-object"],
      ["recycler-rover-01", "arcade-player-object"],
      ["crystal-cup-catcher-01", "arcade-player-object"],
      ["sun-drop-01", "collectible"],
      ["cloud-pearl-01", "collectible"],
      ["berry-bloom-01", "collectible"],
      ["golden-acorn-01", "collectible"],
      ["clean-can-01", "collectible"],
      ["paper-star-01", "collectible"],
      ["glow-gem-01", "collectible"],
      ["moon-token-01", "collectible"],
      ["storm-puff-01", "hazard"],
      ["lightning-seed-01", "hazard"],
      ["thorn-pod-01", "hazard"],
      ["muddy-splash-01", "hazard"],
      ["sticky-goop-01", "hazard"],
      ["broken-crate-01", "hazard"],
      ["wobble-boulder-01", "hazard"],
      ["crystal-shard-hazard-01", "hazard"],
      ["sunburst-catch-effect-01", "effect"],
      ["leaf-swirl-catch-effect-01", "effect"],
      ["recycle-spark-effect-01", "effect"],
      ["prism-pop-effect-01", "effect"],
      ["sky-lanes-bg-01", "background"],
      ["garden-lanes-bg-01", "background"],
      ["rooftop-sort-bg-01", "background"],
      ["crystal-cave-bg-01", "background"],
      ["score-sun-icon-01", "ui-icon"],
      ["timer-hourglass-icon-01", "ui-icon"],
      ["life-leaf-icon-01", "ui-icon"],
      ["recycle-score-icon-01", "ui-icon"],
      ["shield-badge-icon-01", "ui-icon"],
      ["timer-crystal-icon-01", "ui-icon"],
      ["storm-warning-marker-01", "effect"],
      ["thorn-spawn-marker-01", "effect"],
      ["drop-zone-warning-marker-01", "effect"],
    ]);
    const batchEntries = findSharedAssetCatalogEntries({
      styleContract: "pixi-overhead-arcade-v1",
    }).filter((entry) => expectedRoleById.has(entry.id));

    expect(batchEntries).toHaveLength(37);

    for (const entry of batchEntries) {
      expect(entry.roles).toEqual([expectedRoleById.get(entry.id)]);
      expect(entry.defaultAnchor).toEqual(
        entry.roles[0] === "background" ? { x: 0, y: 0 } : { x: 0.5, y: 0.5 },
      );

      const [asset] = resolveBundledCatalogAsset(entry.id);

      expect(asset).toBeDefined();
      expect(asset?.src).toMatch(/^\/game-engine-assets\/arcade\/.+\.png$/);
      expect(
        existsSync(join(process.cwd(), "public", asset?.src.slice(1) ?? "")),
      ).toBe(true);
    }

    const players = batchEntries.filter((entry) =>
      entry.roles.includes("arcade-player-object"),
    );
    const effects = batchEntries.filter(
      (entry) =>
        entry.roles.includes("effect") && entry.id.endsWith("effect-01"),
    );

    for (const entry of players) {
      expect(resolveBundledCatalogAsset(entry.id)[0]?.animations).toHaveLength(
        3,
      );
    }
    for (const entry of effects) {
      expect(
        resolveBundledCatalogAsset(entry.id)[0]?.animations[0]?.frames,
      ).toHaveLength(4);
    }
  });

  it("exposes all accepted batch-004 arcade assets with their declared runtime files", () => {
    const batchEntries = findSharedAssetCatalogEntries({
      styleContract: "pixi-overhead-arcade-v1",
    }).filter((entry) => batch004ArcadeCatalog.some((asset) => asset.assetId === entry.id));

    expect(batchEntries).toHaveLength(96);

    for (const definition of batch004ArcadeCatalog) {
      const [asset] = resolveBundledCatalogAsset(definition.assetId);
      expect(asset?.src).toBe(definition.src);
      expect(asset?.animations).toEqual(definition.animations);
      expect(asset?.src).toMatch(/^\/game-engine-assets\/arcade\/.+\.png$/);
      expect(existsSync(join(process.cwd(), "public", asset?.src.slice(1) ?? ""))).toBe(true);

      for (const animation of definition.animations) {
        for (const frame of animation.frames) {
          expect(existsSync(join(process.cwd(), "public", frame.slice(1)))).toBe(true);
        }
      }
    }
  });

  it("exposes all accepted batch-005 arcade assets with their declared runtime files", () => {
    const batchEntries = findSharedAssetCatalogEntries({
      styleContract: "pixi-overhead-arcade-v1",
    }).filter((entry) =>
      batch005ArcadeCatalog.some((asset) => asset.assetId === entry.id),
    );

    expect(batch005ArcadeCatalog).toHaveLength(96);
    expect(batchEntries).toHaveLength(96);

    for (const definition of batch005ArcadeCatalog) {
      const [asset] = resolveBundledCatalogAsset(definition.assetId);
      expect(asset?.src).toBe(definition.src);
      expect(asset?.src).toMatch(/^\/game-engine-assets\/arcade\/.+\.png$/);
      expect(
        existsSync(join(process.cwd(), "public", asset?.src.slice(1) ?? "")),
      ).toBe(true);
    }
  });

  it("exposes all accepted batch-006 workshop arcade assets through the runtime catalog", () => {
    const batchEntries = findSharedAssetCatalogEntries({
      styleContract: "pixi-overhead-arcade-v1",
    }).filter((entry) => entry.packId === "wonder-workshop-arcade-pack");

    expect(batchEntries).toHaveLength(96);
    expect(batchEntries.map((entry) => entry.id)).toEqual(
      expect.arrayContaining([
        "book-nook-bonus-bay",
        "bookworm-beat-booth",
        "book-badger-mascot",
        "paper-plane-tailwind-fan",
      ]),
    );
    expect(resolveBundledCatalogAsset("bookworm-beat-booth")[0]?.src).toBe(
      "/game-engine-assets/arcade/props/bookworm-beat-booth.png",
    );
  });

  it("preserves accepted factory tags and aliases in catalog search", () => {
    const acceptedAssets = loadAcceptedFactoryAssets();

    for (const acceptedAsset of acceptedAssets) {
      const matches = findSharedAssetCatalogEntries({
        role: acceptedAsset.role,
        styleContract: acceptedAsset.styleContract,
        tags: acceptedAsset.tags,
        aliases: acceptedAsset.aliases,
      } as SharedAssetCatalogQuery);

      expect(matches.map((entry) => entry.id)).toContain(acceptedAsset.assetId);
    }
  });

  it("copies accepted factory pack ids into shared warehouse sources", () => {
    const manifest = [
      "moon-flower-01",
      "coral-cove-diver-01",
      "star-catcher-basket-01",
      "bubble-submarine-01",
    ].reduce<GameAsset[]>(
      (assetManifest, entryId) =>
        copySharedCatalogAssetToManifest(assetManifest, entryId),
      [],
    );
    const assetsById = new Map(manifest.map((asset) => [asset.id, asset]));

    expect(assetsById.get("moon-flower-01")?.source).toEqual(
      expect.objectContaining({
        packId: "moon-garden-adventure-pack",
      }),
    );
    expect(assetsById.get("coral-cove-diver-01")?.source).toEqual(
      expect.objectContaining({
        packId: "coral-cove-adventure-pack",
      }),
    );
    expect(assetsById.get("star-catcher-basket-01")?.source).toEqual(
      expect.objectContaining({
        packId: "star-catcher-arcade-pack",
      }),
    );
    expect(assetsById.get("bubble-submarine-01")?.source).toEqual(
      expect.objectContaining({
        packId: "bubble-reef-arcade-pack",
      }),
    );
  });

  it("keeps accepted factory background anchors in shared catalog metadata", () => {
    const backgroundEntries = findSharedAssetCatalogEntries({
      role: "background",
    });
    const entriesById = new Map(
      backgroundEntries.map((entry) => [entry.id, entry]),
    );

    expect(entriesById.get("soft-starfield-bg-01")?.defaultAnchor).toEqual({
      x: 0,
      y: 0,
    });
    expect(entriesById.get("reef-depth-bg-01")?.defaultAnchor).toEqual({
      x: 0,
      y: 0,
    });
  });

  it("preserves accepted NPC idle animations in runtime assets", () => {
    const npcAssetIds = [
      "moon-garden-helper-01",
      "lunar-fox-companion-01",
      "garden-helper-robot-01",
      "coral-cove-guide-01",
      "turtle-companion-01",
      "reef-helper-crab-01",
    ];
    const manifest = npcAssetIds.reduce<GameAsset[]>(
      (assetManifest, entryId) =>
        copySharedCatalogAssetToManifest(assetManifest, entryId),
      [],
    );
    const assetsById = new Map(manifest.map((asset) => [asset.id, asset]));

    for (const assetId of npcAssetIds) {
      const asset = assetsById.get(assetId);

      expect(asset?.animations).toEqual([
        {
          name: "idle-down",
          frames: [asset?.src],
          frameDurationMs: 160,
        },
      ]);
    }
  });

  it("preserves accepted player source frames in runtime assets", () => {
    const manifest = copySharedCatalogAssetToManifest(
      [],
      "coral-cove-diver-01",
    );

    expect(
      manifest.find((asset) => asset.id === "coral-cove-diver-01"),
    ).toEqual(
      expect.objectContaining({
        src: "/game-engine-assets/characters/coral-cove-diver-01/idle/up.png",
      }),
    );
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

  it("finds the bundled girl avatar as a compatible player character", () => {
    const [girlEntry] = findBundledAssetCatalogEntries({
      role: "player-character",
      tags: ["girl"],
    });

    expect(girlEntry).toEqual(
      expect.objectContaining({
        id: "girl-avatar-sprite",
        assetIds: ["girl-avatar-sprite"],
        roles: expect.arrayContaining(["player-character"]),
        tags: expect.arrayContaining([
          "girl",
          "avatar",
          "hero",
          "kid",
          "top-down",
          "eight-direction",
        ]),
        aliases: expect.arrayContaining([
          "girl",
          "girl avatar",
          "heroine",
          "player",
        ]),
        style: "first-pixi-forest",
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
    );

    const [girlAsset] = resolveBundledCatalogAsset("girl-avatar-sprite");

    expect(girlAsset.src).toBe(
      "/game-engine-assets/characters/girl-avatar/idle/down.png",
    );
    expect(
      girlAsset.animations.find((animation) => animation.name === "walk-down")
        ?.frames,
    ).toEqual([
      "/game-engine-assets/characters/girl-avatar/walk/down/1.png",
      "/game-engine-assets/characters/girl-avatar/walk/down/2.png",
      "/game-engine-assets/characters/girl-avatar/walk/down/3.png",
    ]);
    expect(
      existsSync(join(process.cwd(), "public", girlAsset.src.slice(1))),
    ).toBe(true);
    expect(
      listRuntimeAssetFiles(
        join(
          process.cwd(),
          "public",
          "game-engine-assets",
          "characters",
          "girl-avatar",
        ),
      ),
    ).toHaveLength(64);
    expect(
      existsSync(
        join(
          process.cwd(),
          "public",
          "game-engine-assets",
          "characters",
          "girl-avatar",
          "source",
        ),
      ),
    ).toBe(false);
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
      "map/props/plants/moon-flower-01.png",
      "map/props/structures/moon-gate-01.png",
      "map/props/plants/coral-lantern-01.png",
      "map/props/structures/tide-door-01.png",
      "map/tiles/crystal-pond/crystal-pond-water-01.png",
      "map/tiles/crystal-pond/crystal-pond-bank-n.png",
      "map/tiles/crystal-pond/crystal-pond-bank-e.png",
      "map/tiles/crystal-pond/crystal-pond-bank-s.png",
      "map/tiles/crystal-pond/crystal-pond-bank-w.png",
      "map/tiles/reef-lagoon/reef-lagoon-water-01.png",
      "map/tiles/reef-lagoon/reef-lagoon-bank-n.png",
      "map/tiles/reef-lagoon/reef-lagoon-bank-e.png",
      "map/tiles/reef-lagoon/reef-lagoon-bank-s.png",
      "map/tiles/reef-lagoon/reef-lagoon-bank-w.png",
      "ui/messages/message-panel-01.png",
    ];

    for (const assetPath of requiredRuntimeAssets) {
      expect(existsSync(join(assetRoot, assetPath))).toBe(true);
    }

    const pixiRuntimeAssets = ["map", "player", "ui"].flatMap((rootFolder) =>
      listRuntimeAssetFiles(join(assetRoot, rootFolder)).map(
        (assetPath) => `${rootFolder}/${assetPath}`,
      ),
    );

    expect(pixiRuntimeAssets).toHaveLength(154);
    expect(existsSync(join(assetRoot, "source"))).toBe(false);
    expect(existsSync(join(assetRoot, "dist"))).toBe(false);
  });
});

type AcceptedFactoryAssetFixture = {
  assetId: string;
  packId: string;
  role: SharedAssetCatalogRole;
  styleContract: SharedAssetStyleContract;
  src: string;
  animations: GameAsset["animations"];
  defaultSize: { width: number; height: number };
  defaultAnchor: { x: number; y: number };
  tags: string[];
  aliases: string[];
  animationContract?: SharedAssetAnimationContract;
  assetSources: Record<string, string>;
  batchId: string;
  licenseType: string;
  status: string;
};

const loadAcceptedFactoryAssets = (): AcceptedFactoryAssetFixture[] => {
  const catalogPath = join(
    process.cwd(),
    "lib",
    "game-engine",
    "factoryAssetCatalog.json",
  );

  return JSON.parse(
    readFileSync(catalogPath, "utf8"),
  ) as AcceptedFactoryAssetFixture[];
};

const normalizeFixtureTerms = (terms: string[]): string[] =>
  terms.map((term) => term.trim().toLowerCase()).filter(Boolean);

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
