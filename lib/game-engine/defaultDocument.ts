import { createBundledStarterAssets } from "./assets";
import type {
  GameDocument,
  GameEntity,
  GameSceneTerrain,
  Size2,
  Vector2,
} from "./types";

const TILE_SIZE = 64;
const WORLD_SIZE = {
  width: 30 * TILE_SIZE,
  height: 20 * TILE_SIZE,
} as const;
const STARTER_TERRAIN_ROWS = [
  "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
  "XGGGGGGGGGGGGGGWWGGGGGGGGGGGGX",
  "XGGGGGGGGGGGGGGWWGGGGGGGGPPPEX",
  "XGGGFFFFGGGGGGGWWGGGGGGGPPGGGX",
  "XGGGFFFFGGGGGGGWWGGGGGGPPGGGGX",
  "XGGGGGGGGGGGGGGWWGGGGGPPGGGGGX",
  "XGGGGGGGGGGGGGGWWGGGGPPGGGGGGX",
  "XGGGGGPPPPGGGGGWWGGGPPGGGGGGGX",
  "XGGGGPPGGPPGGGGWWGGPPGGGGGGGGX",
  "XGGGPPGGGGPPGGGWWGPPGGGGGGGGGX",
  "XGGPPGGGGGGPPGGBBGPGGGGGGGGGGX",
  "XGPPGGGGGGGGPPGWWGPGGGGGGGGGGX",
  "XGPPGGGGGGGGGGPGWWGGGGGGGGGGGX",
  "XGPPGGGGGGGGGGGWWGGGGGGGGGGGGX",
  "XGPPGGGGGFFFFGGGWWGGGGGGGGGGGX",
  "XGPPGGGGGFFFFGGGWWGGGGGGGGGGGX",
  "XSPPGGGGGGGGGGGGWWGGGGGGGGGGGX",
  "XGGPGGGGGGGGGGGGWWGGGGGGGGGGGX",
  "XGGGGGGGGGGGGGGWWGGGGGGGGGGGGX",
  "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
] as const;
const GRASS_TILE_ASSET_IDS = [
  "grass-01",
  "grass-02",
  "grass-03",
  "grass-04",
] as const;
const DIRT_CONNECTION_ASSET_IDS = createNumberedAssetIds("dirt-connect", 16);
const WATER_CONNECTION_ASSET_IDS = createNumberedAssetIds("water-connect", 16);
const STARTER_TERRAIN: GameSceneTerrain = {
  tileSize: TILE_SIZE,
  layer: -100,
  rows: [...STARTER_TERRAIN_ROWS],
  palette: {
    G: {
      terrain: "grass",
      walkable: true,
      baseAssetIds: [...GRASS_TILE_ASSET_IDS],
    },
    P: {
      terrain: "path",
      walkable: true,
      baseAssetIds: [...GRASS_TILE_ASSET_IDS],
      overlayAssetIds: DIRT_CONNECTION_ASSET_IDS,
      connectsTo: ["path", "bridge"],
    },
    S: {
      terrain: "path",
      walkable: true,
      baseAssetIds: [...GRASS_TILE_ASSET_IDS],
      overlayAssetIds: DIRT_CONNECTION_ASSET_IDS,
      connectsTo: ["path", "bridge"],
    },
    E: {
      terrain: "path",
      walkable: true,
      baseAssetIds: [...GRASS_TILE_ASSET_IDS],
      overlayAssetIds: DIRT_CONNECTION_ASSET_IDS,
      connectsTo: ["path", "bridge"],
    },
    F: {
      terrain: "forestFloor",
      walkable: true,
      baseAssetIds: ["forest-ground-tile", "forest-floor-02", "forest-floor-03"],
    },
    W: {
      terrain: "water",
      walkable: false,
      baseAssetIds: [...GRASS_TILE_ASSET_IDS],
      overlayAssetIds: WATER_CONNECTION_ASSET_IDS,
      connectsTo: ["water", "bridge"],
    },
    B: {
      terrain: "bridge",
      walkable: true,
      baseAssetIds: [...GRASS_TILE_ASSET_IDS],
      overlayAssetIds: WATER_CONNECTION_ASSET_IDS,
      connectsTo: ["water", "bridge"],
    },
    X: {
      terrain: "blocked",
      walkable: false,
      baseAssetIds: ["forest-boundary-01"],
    },
  },
};

function createStarterTerrain(): GameSceneTerrain {
  return {
    ...STARTER_TERRAIN,
    rows: [...STARTER_TERRAIN.rows],
    palette: Object.fromEntries(
      Object.entries(STARTER_TERRAIN.palette).map(([symbol, entry]) => [
        symbol,
        {
          ...entry,
          baseAssetIds: [...entry.baseAssetIds],
          ...(entry.overlayAssetIds
            ? { overlayAssetIds: [...entry.overlayAssetIds] }
            : {}),
          ...(entry.connectsTo ? { connectsTo: [...entry.connectsTo] } : {}),
        },
      ]),
    ),
  };
}

function createNumberedAssetIds(prefix: string, count: number): string[] {
  return Array.from(
    { length: count },
    (_, index) => `${prefix}-${index.toString().padStart(2, "0")}`,
  );
}

const primitiveVisual = (
  shape: "rectangle" | "circle",
  color: string,
  opacity = 1,
) =>
  ({
    mode: "primitive",
    shape,
    color,
    opacity,
  }) as const;

const tileTopLeft = (tileX: number, tileY: number, size: Size2): Vector2 => ({
  x: tileX * TILE_SIZE + TILE_SIZE * 0.5 - size.width * 0.5,
  y: tileY * TILE_SIZE + TILE_SIZE * 0.5 - size.height * 0.5,
});

const makeSolid = (
  id: string,
  name: string,
  position: Vector2,
  size: Size2,
  color: string,
  layer = 5,
  colliderSize: Size2 = size,
): GameEntity => ({
  id,
  name,
  kind: "solid",
  components: {
    transform: {
      position,
      size,
      layer,
    },
    visual: primitiveVisual("rectangle", color),
    collider: {
      shape: "rectangle",
      size: colliderSize,
      offset: {
        x: (size.width - colliderSize.width) / 2,
        y: size.height - colliderSize.height,
      },
      isTrigger: false,
    },
    solid: {
      blocksMovement: true,
    },
  },
});

const makeSolidProp = (
  id: string,
  name: string,
  tileX: number,
  tileY: number,
  size: Size2,
  color: string,
): GameEntity =>
  makeSolid(
    id,
    name,
    tileTopLeft(tileX, tileY, size),
    size,
    color,
    9,
    {
      width: Math.max(24, Math.round(size.width * 0.65)),
      height: Math.min(32, Math.round(size.height * 0.45)),
    },
  );

const makeDecoration = (
  id: string,
  name: string,
  position: Vector2,
  size: Size2,
  color: string,
  layer = 0,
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
    visual: primitiveVisual("rectangle", color),
  },
});

const makeDecorationAtTile = (
  id: string,
  name: string,
  tileX: number,
  tileY: number,
  size: Size2,
  color: string,
  layer = 0,
): GameEntity =>
  makeDecoration(id, name, tileTopLeft(tileX, tileY, size), size, color, layer);

const makeCollectible = (
  id: string,
  name: string,
  position: Vector2,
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
    visual: primitiveVisual("circle", "#f7c948"),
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

const makeInteractableItem = (
  id: string,
  name: string,
  position: Vector2,
  size: Size2,
  color: string,
  prompt: string,
  dialogue: string,
): GameEntity => ({
  id,
  name,
  kind: "item",
  components: {
    transform: {
      position,
      size,
      layer: 10,
    },
    visual: primitiveVisual("rectangle", color),
    collider: {
      shape: "rectangle",
      offset: { x: 0, y: 0 },
      isTrigger: true,
    },
    interaction: {
      prompt,
      action: "showDialogue",
    },
    dialogue: {
      lines: [dialogue],
    },
  },
});

const makeGoal = (
  id: string,
  name: string,
  position: Vector2,
  size: Size2,
): GameEntity => ({
  id,
  name,
  kind: "goal",
  components: {
    transform: {
      position,
      size,
      layer: 8,
    },
    visual: primitiveVisual("rectangle", "#28a745", 0.85),
    collider: {
      shape: "rectangle",
      offset: { x: 0, y: 0 },
      isTrigger: true,
    },
    goal: {},
  },
});

export const createDefaultGameDocument = (): GameDocument => ({
  schemaVersion: "game-document-v1",
  engine: "pixi-top-down-v1",
  engineVersion: "1.0.0",
  id: "forest-crossing-starter",
  title: "Forest Crossing Adventure",
  startSceneId: "forest-crossing",
  metadata: {
    createdBy: "system",
    template: "forest-crossing",
    documentVersion: 1,
  },
  assets: createBundledStarterAssets(),
  inventory: {
    items: [
      {
        id: "gem-01",
        name: "Gem",
        assetId: "gem-01",
        description: "A bright forest gem.",
      },
    ],
  },
  systems: [
    { id: "top-down-movement", enabled: true },
    { id: "collection", enabled: true },
    { id: "interaction", enabled: true },
    { id: "goal", enabled: true },
  ],
  scenes: [
    {
      id: "forest-crossing",
      name: "Forest Crossing",
      themeId: "day-forest",
      world: {
        size: WORLD_SIZE,
        backgroundColor: "#8fcf7a",
        grid: {
          cellSize: TILE_SIZE,
          visible: false,
        },
      },
      terrain: createStarterTerrain(),
      spawns: [
        {
          id: "player-start",
          position: { x: 96, y: 1056 },
          facing: "right",
        },
      ],
      exits: [
        {
          id: "northeast-exit",
          position: { x: 1824, y: 160 },
          size: { width: TILE_SIZE, height: TILE_SIZE },
        },
      ],
      entities: [
        {
          id: "player",
          name: "Nova",
          kind: "player",
          components: {
            transform: {
              position: { x: 96, y: 1056 },
              size: { width: 42, height: 42 },
              layer: 10,
            },
            visual: {
              mode: "asset",
              assetId: "hero-sprite",
              animation: "idle-down",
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
        makeSolid(
          "blocked-boundary-north",
          "North Forest Boundary",
          { x: 0, y: 0 },
          { width: WORLD_SIZE.width, height: TILE_SIZE },
          "#24452f",
        ),
        makeSolid(
          "blocked-boundary-south",
          "South Forest Boundary",
          { x: 0, y: WORLD_SIZE.height - TILE_SIZE },
          { width: WORLD_SIZE.width, height: TILE_SIZE },
          "#24452f",
        ),
        makeSolid(
          "blocked-boundary-west",
          "West Forest Boundary",
          { x: 0, y: 0 },
          { width: TILE_SIZE, height: WORLD_SIZE.height },
          "#24452f",
        ),
        makeSolid(
          "blocked-boundary-east",
          "East Forest Boundary",
          { x: WORLD_SIZE.width - TILE_SIZE, y: 0 },
          { width: TILE_SIZE, height: WORLD_SIZE.height },
          "#24452f",
        ),
        makeSolid(
          "creek-north",
          "North Creek",
          { x: 14 * TILE_SIZE, y: TILE_SIZE },
          { width: 2 * TILE_SIZE, height: 9 * TILE_SIZE },
          "#2f8ea3",
        ),
        makeSolid(
          "creek-south",
          "South Creek",
          { x: 14 * TILE_SIZE, y: 11 * TILE_SIZE },
          { width: 2 * TILE_SIZE, height: 8 * TILE_SIZE },
          "#2f8ea3",
        ),
        makeDecoration(
          "bridge-crossing-01",
          "Bridge Crossing",
          { x: 15 * TILE_SIZE, y: 10 * TILE_SIZE },
          { width: 2 * TILE_SIZE, height: TILE_SIZE },
          "#b9854f",
        ),
        makeDecorationAtTile(
          "path-southwest",
          "Southwest Path",
          2,
          16,
          { width: 180, height: 72 },
          "#c59a62",
        ),
        makeDecorationAtTile(
          "path-northeast",
          "Northeast Path",
          27,
          2,
          { width: 180, height: 72 },
          "#c59a62",
        ),
        makeSolidProp(
          "tree-large-01-base",
          "Large Tree Base",
          5,
          4,
          { width: 72, height: 96 },
          "#4d7c0f",
        ),
        makeDecorationAtTile(
          "tree-large-01-canopy",
          "Large Tree Canopy",
          5,
          4,
          { width: 160, height: 144 },
          "#166534",
          20,
        ),
        makeSolidProp(
          "tree-large-02-base",
          "Large Tree Base",
          10,
          15,
          { width: 72, height: 96 },
          "#4d7c0f",
        ),
        makeDecorationAtTile(
          "tree-large-02-canopy",
          "Large Tree Canopy",
          10,
          15,
          { width: 160, height: 144 },
          "#166534",
          20,
        ),
        makeSolidProp(
          "tree-small-01",
          "Small Tree",
          4,
          3,
          { width: 54, height: 92 },
          "#3f6212",
        ),
        makeSolidProp(
          "tree-small-02",
          "Small Tree",
          6,
          3,
          { width: 54, height: 92 },
          "#3f6212",
        ),
        makeSolidProp(
          "tree-small-03",
          "Small Tree",
          11,
          14,
          { width: 54, height: 92 },
          "#3f6212",
        ),
        makeSolidProp(
          "tree-small-04",
          "Small Tree",
          13,
          15,
          { width: 54, height: 92 },
          "#3f6212",
        ),
        makeSolidProp(
          "rock-large-01",
          "Large Rock",
          23,
          7,
          { width: 96, height: 72 },
          "#64748b",
        ),
        makeSolidProp(
          "rock-small-01",
          "Small Rock",
          8,
          9,
          { width: 64, height: 44 },
          "#94a3b8",
        ),
        makeSolidProp(
          "rock-small-02",
          "Small Rock",
          24,
          12,
          { width: 64, height: 44 },
          "#94a3b8",
        ),
        makeDecorationAtTile(
          "bush-01",
          "Bush",
          3,
          13,
          { width: 64, height: 48 },
          "#22c55e",
        ),
        makeDecorationAtTile(
          "bush-02",
          "Bush",
          21,
          5,
          { width: 64, height: 48 },
          "#22c55e",
        ),
        makeDecorationAtTile(
          "bush-03",
          "Bush",
          26,
          9,
          { width: 64, height: 48 },
          "#22c55e",
        ),
        makeDecorationAtTile(
          "mushroom-01",
          "Mushroom Cluster",
          7,
          16,
          { width: 48, height: 40 },
          "#ef4444",
        ),
        makeCollectible("sun-crystal", "Sun Crystal", { x: 300, y: 960 }),
        makeCollectible("moon-crystal", "Moon Crystal", { x: 720, y: 760 }),
        makeCollectible("star-crystal", "Star Crystal", { x: 1320, y: 360 }),
        makeInteractableItem(
          "treasure-chest-01",
          "Treasure Chest",
          tileTopLeft(6, 15, { width: 56, height: 34 }),
          { width: 56, height: 34 },
          "#a16207",
          "Press Enter to Open",
          "Inside the chest is a bright gem.",
        ),
        makeInteractableItem(
          "signpost-01",
          "Signpost",
          tileTopLeft(20, 10, { width: 40, height: 64 }),
          { width: 40, height: 64 },
          "#92400e",
          "Read Sign",
          "The bridge leads toward the northeast exit.",
        ),
        {
          id: "guide-npc",
          name: "Guide",
          kind: "npc",
          components: {
            transform: {
              position: tileTopLeft(3, 16, { width: 44, height: 52 }),
              size: { width: 44, height: 52 },
              layer: 10,
            },
            visual: primitiveVisual("circle", "#8b6ad9"),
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
              lines: ["Follow the path, cross the bridge, and find the exit."],
            },
          },
        },
        makeGoal(
          "northeast-exit",
          "Northeast Exit",
          { x: 1824, y: 160 },
          { width: TILE_SIZE, height: TILE_SIZE },
        ),
      ],
    },
  ],
});
