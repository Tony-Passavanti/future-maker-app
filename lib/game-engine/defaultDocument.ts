import type { GameDocument, GameEntity } from "./types";

const wallVisual = {
  mode: "primitive",
  shape: "rectangle",
  color: "#3f4b5f",
  opacity: 0.35,
} as const;

const makeWall = (
  id: string,
  name: string,
  position: { x: number; y: number },
  size: { width: number; height: number },
): GameEntity => ({
  id,
  name,
  kind: "solid",
  components: {
    transform: {
      position,
      size,
      layer: 5,
    },
    visual: wallVisual,
    collider: {
      shape: "rectangle",
      offset: { x: 0, y: 0 },
      isTrigger: false,
    },
    solid: {
      blocksMovement: true,
    },
  },
});

const makeCollectible = (
  id: string,
  name: string,
  position: { x: number; y: number },
): GameEntity => ({
  id,
  name,
  kind: "collectible",
  components: {
    transform: {
      position,
      size: { width: 28, height: 28 },
      layer: 8,
    },
    visual: {
      mode: "asset",
      assetId: "light-shard-sprite",
      opacity: 1,
    },
    collider: {
      shape: "circle",
      offset: { x: 0, y: 0 },
      isTrigger: true,
    },
    collectible: {
      value: 1,
    },
  },
});

const makeDecoration = (
  id: string,
  name: string,
  position: { x: number; y: number },
  size: { width: number; height: number },
  assetId: string,
  layer = 1,
): GameEntity => ({
  id,
  name,
  kind: "decoration",
  components: {
    transform: {
      position,
      size,
      layer,
    },
    visual: {
      mode: "asset",
      assetId,
      opacity: 1,
    },
  },
});

export const createDefaultGameDocument = (): GameDocument => ({
  schemaVersion: "game-document-v1",
  engineVersion: "1.0.0",
  id: "top-down-starter",
  title: "Lightkeeper Grove",
  startSceneId: "starter-room",
  metadata: {
    createdBy: "system",
    template: "top-down-adventure",
  },
  assets: [
    {
      id: "grove-background",
      kind: "image",
      src: "/game-engine-samples/crystal-grove-background.png",
      animations: [],
    },
    {
      id: "hero-sprite",
      kind: "image",
      src: "/game-engine-samples/nova-hero.png",
      animations: [
        {
          name: "idle",
          frames: ["nova-hero.png"],
          frameDurationMs: 160,
        },
      ],
    },
    {
      id: "guide-sprite",
      kind: "image",
      src: "/game-engine-samples/elder-mira.png",
      animations: [],
    },
    {
      id: "light-shard-sprite",
      kind: "image",
      src: "/game-engine-samples/light-shard.png",
      animations: [],
    },
    {
      id: "portal-sprite",
      kind: "image",
      src: "/game-engine-samples/awakened-portal.png",
      animations: [],
    },
    {
      id: "sun-key-sprite",
      kind: "image",
      src: "/game-engine-samples/sun-key.png",
      animations: [],
    },
    {
      id: "stone-rune-sprite",
      kind: "image",
      src: "/game-engine-samples/stone-rune.png",
      animations: [],
    },
    {
      id: "glow-flower-sprite",
      kind: "image",
      src: "/game-engine-samples/glow-flower.png",
      animations: [],
    },
  ],
  systems: [
    { id: "top-down-movement", enabled: true },
    { id: "collection", enabled: true },
    { id: "interaction", enabled: true },
    { id: "goal", enabled: true },
  ],
  scenes: [
    {
      id: "starter-room",
      name: "Lightkeeper Grove",
      world: {
        size: { width: 960, height: 640 },
        backgroundColor: "#2b7158",
        grid: {
          cellSize: 32,
          visible: false,
        },
      },
      entities: [
        makeDecoration(
          "grove-backdrop",
          "Crystal Grove",
          { x: 0, y: 0 },
          { width: 960, height: 640 },
          "grove-background",
          -20,
        ),
        {
          id: "player",
          name: "Nova",
          kind: "player",
          components: {
            transform: {
              position: { x: 138, y: 318 },
              size: { width: 52, height: 52 },
              layer: 10,
            },
            visual: {
              mode: "asset",
              assetId: "hero-sprite",
              animation: "idle",
              opacity: 1,
            },
            collider: {
              shape: "circle",
              offset: { x: 0, y: 0 },
              isTrigger: false,
            },
            playerControl: {
              speed: 220,
            },
          },
        },
        makeWall(
          "north-wall",
          "North Wall",
          { x: 0, y: 0 },
          { width: 960, height: 32 },
        ),
        makeWall(
          "south-wall",
          "South Wall",
          { x: 0, y: 608 },
          { width: 960, height: 32 },
        ),
        makeWall(
          "west-wall",
          "West Wall",
          { x: 0, y: 0 },
          { width: 32, height: 640 },
        ),
        makeWall(
          "east-wall",
          "East Wall",
          { x: 928, y: 0 },
          { width: 32, height: 640 },
        ),
        makeCollectible("sun-crystal", "Sun Shard", { x: 286, y: 186 }),
        makeCollectible("moon-crystal", "Moon Shard", { x: 516, y: 418 }),
        makeCollectible("star-crystal", "Star Shard", { x: 724, y: 250 }),
        {
          id: "exit-portal",
          name: "Moon Gate",
          kind: "goal",
          components: {
            transform: {
              position: { x: 798, y: 478 },
              size: { width: 96, height: 112 },
              layer: 8,
            },
            visual: {
              mode: "asset",
              assetId: "portal-sprite",
              opacity: 1,
            },
            collider: {
              shape: "rectangle",
              offset: { x: 0, y: 0 },
              isTrigger: true,
            },
            goal: {},
            interaction: {
              prompt: "Check the Moon Gate",
              action: "showDialogue",
            },
            dialogue: {
              lines: [
                "The Moon Gate is still sleeping. Bring back all three light shards.",
              ],
            },
          },
        },
        {
          id: "ancient-key",
          name: "Sun Key",
          kind: "item",
          components: {
            transform: {
              position: { x: 432, y: 268 },
              size: { width: 56, height: 40 },
              layer: 8,
            },
            visual: {
              mode: "asset",
              assetId: "sun-key-sprite",
              opacity: 1,
            },
            collider: {
              shape: "rectangle",
              offset: { x: 0, y: 0 },
              isTrigger: true,
            },
            interaction: {
              prompt: "Inspect the Sun Key",
              action: "showDialogue",
            },
            dialogue: {
              lines: [
                "The Sun Key points toward each missing shard. The Moon Gate opens after the third one.",
              ],
            },
          },
        },
        {
          id: "guide-npc",
          name: "Elder Mira",
          kind: "npc",
          components: {
            transform: {
              position: { x: 206, y: 454 },
              size: { width: 64, height: 72 },
              layer: 10,
            },
            visual: {
              mode: "asset",
              assetId: "guide-sprite",
              opacity: 1,
            },
            collider: {
              shape: "circle",
              offset: { x: 0, y: 0 },
              isTrigger: true,
            },
            interaction: {
              prompt: "Talk to Elder Mira",
              action: "showDialogue",
            },
            dialogue: {
              lines: [
                "Collect the three light shards, then step into the awakened portal.",
                "The Moon Gate will stay sealed until every shard is safe.",
              ],
            },
          },
        },
        makeDecoration(
          "north-rune",
          "North Rune Stone",
          { x: 92, y: 94 },
          { width: 72, height: 56 },
          "stone-rune-sprite",
        ),
        makeDecoration(
          "south-rune",
          "South Rune Stone",
          { x: 348, y: 510 },
          { width: 72, height: 56 },
          "stone-rune-sprite",
        ),
        makeDecoration(
          "pink-glow-flower",
          "Glow Flower",
          { x: 732, y: 374 },
          { width: 48, height: 48 },
          "glow-flower-sprite",
        ),
        makeDecoration(
          "west-glow-flower",
          "West Glow Flower",
          { x: 176, y: 504 },
          { width: 48, height: 48 },
          "glow-flower-sprite",
        ),
      ],
    },
  ],
});
