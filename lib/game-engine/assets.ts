import type { GameAsset } from "./types";

export const bundledStarterAssetIds = [
  "hero-sprite",
  "gem-01",
  "treasure-chest-closed",
  "treasure-chest-open",
  "message-panel",
  "forest-ground-tile",
] as const;

export type BundledStarterAssetId = (typeof bundledStarterAssetIds)[number];

const bundledStarterAssets = {
  "hero-sprite": {
    id: "hero-sprite",
    kind: "image",
    src: "/game-engine-samples/hero.png",
    animations: [
      {
        name: "idle",
        frames: ["hero.png"],
        frameDurationMs: 160,
      },
    ],
  },
  "gem-01": {
    id: "gem-01",
    kind: "image",
    src: "/game-engine-samples/gem.png",
    animations: [],
  },
  "treasure-chest-closed": {
    id: "treasure-chest-closed",
    kind: "image",
    src: "/game-engine-samples/treasure-chest-closed.png",
    animations: [],
  },
  "treasure-chest-open": {
    id: "treasure-chest-open",
    kind: "image",
    src: "/game-engine-samples/treasure-chest-open.png",
    animations: [],
  },
  "message-panel": {
    id: "message-panel",
    kind: "image",
    src: "/game-engine-samples/message-panel.png",
    animations: [],
  },
  "forest-ground-tile": {
    id: "forest-ground-tile",
    kind: "image",
    src: "/game-engine-samples/forest-ground-tile.png",
    animations: [],
  },
} satisfies Record<BundledStarterAssetId, GameAsset>;

export const resolveBundledStarterAsset = (assetId: string): GameAsset => {
  if (!isBundledStarterAssetId(assetId)) {
    throw new Error(`Unknown bundled starter asset: ${assetId}`);
  }

  return cloneAsset(bundledStarterAssets[assetId]);
};

export const createBundledStarterAssets = (): GameAsset[] =>
  bundledStarterAssetIds.map(resolveBundledStarterAsset);

const isBundledStarterAssetId = (
  assetId: string,
): assetId is BundledStarterAssetId =>
  bundledStarterAssetIds.some((candidate) => candidate === assetId);

const cloneAsset = (asset: GameAsset): GameAsset => ({
  ...asset,
  animations: asset.animations.map((animation) => ({
    ...animation,
    frames: [...animation.frames],
  })),
});
