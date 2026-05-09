import type { GameDocument, GameEntity } from "./types";

const wallVisual = {
  mode: "primitive",
  shape: "rectangle",
  color: "#3f4b5f",
  opacity: 1,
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
      mode: "primitive",
      shape: "circle",
      color: "#f7c948",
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
  color: string,
): GameEntity => ({
  id,
  name,
  kind: "decoration",
  components: {
    transform: {
      position,
      size,
      layer: 0,
    },
    visual: {
      mode: "primitive",
      shape: "rectangle",
      color,
      opacity: 1,
    },
  },
});

export const createDefaultGameDocument = (): GameDocument => ({
  schemaVersion: "game-document-v1",
  engine: "pixi-top-down-v1",
  engineVersion: "1.0.0",
  id: "top-down-starter",
  title: "Crystal Garden Adventure",
  startSceneId: "starter-room",
  metadata: {
    createdBy: "system",
    template: "top-down-adventure",
  },
  assets: [
    {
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
      name: "Starter Room",
      world: {
        size: { width: 960, height: 640 },
        backgroundColor: "#dff7ff",
        grid: {
          cellSize: 32,
          visible: false,
        },
      },
      entities: [
        {
          id: "player",
          name: "Nova",
          kind: "player",
          components: {
            transform: {
              position: { x: 140, y: 320 },
              size: { width: 42, height: 42 },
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
        makeCollectible("sun-crystal", "Sun Crystal", { x: 300, y: 180 }),
        makeCollectible("moon-crystal", "Moon Crystal", { x: 520, y: 420 }),
        makeCollectible("star-crystal", "Star Crystal", { x: 730, y: 250 }),
        {
          id: "exit-portal",
          name: "Exit Portal",
          kind: "goal",
          components: {
            transform: {
              position: { x: 820, y: 500 },
              size: { width: 56, height: 72 },
              layer: 8,
            },
            visual: {
              mode: "primitive",
              shape: "rectangle",
              color: "#28a745",
              opacity: 0.9,
            },
            collider: {
              shape: "rectangle",
              offset: { x: 0, y: 0 },
              isTrigger: true,
            },
            goal: {},
          },
        },
        {
          id: "ancient-key",
          name: "Ancient Key",
          kind: "item",
          components: {
            transform: {
              position: { x: 430, y: 270 },
              size: { width: 34, height: 24 },
              layer: 8,
            },
            visual: {
              mode: "primitive",
              shape: "rectangle",
              color: "#f97316",
              opacity: 1,
            },
            collider: {
              shape: "rectangle",
              offset: { x: 0, y: 0 },
              isTrigger: true,
            },
            interaction: {
              prompt: "Inspect the key",
              action: "showDialogue",
            },
            dialogue: {
              lines: ["This key hums when you point it toward the portal."],
            },
          },
        },
        {
          id: "guide-npc",
          name: "Guide",
          kind: "npc",
          components: {
            transform: {
              position: { x: 210, y: 470 },
              size: { width: 44, height: 52 },
              layer: 10,
            },
            visual: {
              mode: "primitive",
              shape: "circle",
              color: "#8b6ad9",
              opacity: 1,
            },
            collider: {
              shape: "circle",
              offset: { x: 0, y: 0 },
              isTrigger: true,
            },
            interaction: {
              prompt: "Talk",
              action: "showDialogue",
            },
            dialogue: {
              lines: [
                "Collect the three crystals, then step into the glowing portal.",
              ],
            },
          },
        },
        makeDecoration(
          "garden-bed",
          "Garden Bed",
          { x: 92, y: 90 },
          { width: 160, height: 72 },
          "#67c26f",
        ),
        makeDecoration(
          "pond",
          "Pond",
          { x: 610, y: 92 },
          { width: 150, height: 92 },
          "#58c7d8",
        ),
        makeDecoration(
          "stone-path",
          "Stone Path",
          { x: 350, y: 520 },
          { width: 260, height: 42 },
          "#b8c0cc",
        ),
        makeDecoration(
          "flower-patch",
          "Flower Patch",
          { x: 720, y: 365 },
          { width: 90, height: 58 },
          "#f472b6",
        ),
      ],
    },
  ],
});
