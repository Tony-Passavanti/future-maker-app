import type {
  SharedAssetAnimationContract,
  SharedAssetCatalogEntry,
  SharedAssetCatalogQuery,
  SharedAssetCatalogRole,
  SharedAssetStyleContract,
} from "./assetCatalog";
import batch003ArcadeCatalog from "./batch003ArcadeCatalog.json";
import batch004ArcadeCatalog from "./batch004ArcadeCatalog.json";
import batch005ArcadeCatalog from "./batch005ArcadeCatalog.json";
import type { GameAsset, Size2, Vector2 } from "./types";

const GAME_ENGINE_ASSET_ROOT = "/game-engine-assets";
const GAME_ENGINE_SAMPLE_ROOT = "/game-engine-samples";
const BUNDLED_PIXI_ADVENTURE_PACK_ID = "first-pixi-forest";
const BUNDLED_PIXI_ADVENTURE_STYLE_CONTRACT =
  "pixi-top-down-adventure-v1" satisfies SharedAssetStyleContract;
const MOON_GARDEN_ADVENTURE_PACK_ID = "moon-garden-adventure-pack";
const CORAL_COVE_ADVENTURE_PACK_ID = "coral-cove-adventure-pack";
const STAR_CATCHER_ARCADE_PACK_ID = "star-catcher-arcade-pack";
const BUBBLE_REEF_ARCADE_PACK_ID = "bubble-reef-arcade-pack";
const ASSET_FACTORY_OVERHEAD_ARCADE_STYLE_CONTRACT =
  "pixi-overhead-arcade-v1" satisfies SharedAssetStyleContract;

const playerAnimationStates = ["idle", "walk", "jump", "crouch"] as const;
const playerAnimationDirections = [
  "up",
  "down",
  "left",
  "right",
  "up-left",
  "up-right",
  "down-left",
  "down-right",
] as const;

export type BundledAssetRole = SharedAssetCatalogRole;

export type BundledAssetCatalogQuery = {
  role?: BundledAssetRole;
  tags?: string[];
  aliases?: string[];
};

export type BundledAssetAnimationContract = SharedAssetAnimationContract;

export type BundledAssetCatalogEntry = SharedAssetCatalogEntry & {
  style: string;
};

type InternalBundledAssetCatalogEntry = Omit<
  BundledAssetCatalogEntry,
  "styleContract"
>;

type SimpleCatalogAssetDefinition = {
  id: string;
  src: string;
  roles: BundledAssetRole[];
  tags: string[];
  aliases: string[];
  animations?: GameAsset["animations"];
  animationContract?: SharedAssetAnimationContract;
  packId?: string;
  style?: string;
  defaultSize: Size2;
  defaultAnchor: Vector2;
};

const batch003ArcadeAssetDefinitions: SimpleCatalogAssetDefinition[] =
  batch003ArcadeCatalog.map((entry) => ({
    id: entry.assetId,
    src: entry.src,
    roles: [entry.role as SharedAssetCatalogRole],
    tags: [...entry.tags],
    aliases: [...entry.aliases],
    animations: entry.animations,
    ...(Object.hasOwn(entry, "animationContract")
      ? {
          animationContract: (
            entry as typeof entry & {
              animationContract: SharedAssetAnimationContract;
            }
          ).animationContract,
        }
      : {}),
    packId: entry.packId,
    style: entry.styleContract,
    defaultSize: { ...entry.defaultSize },
    defaultAnchor: { ...entry.defaultAnchor },
  }));

const batch004ArcadeAssetDefinitions: SimpleCatalogAssetDefinition[] =
  batch004ArcadeCatalog.map((entry) => ({
    id: entry.assetId,
    src: entry.src,
    roles: [entry.role as SharedAssetCatalogRole],
    tags: [...entry.tags],
    aliases: [...entry.aliases],
    animations: entry.animations,
    ...(Object.hasOwn(entry, "animationContract")
      ? {
          animationContract: (
            entry as typeof entry & {
              animationContract: SharedAssetAnimationContract;
            }
          ).animationContract,
        }
      : {}),
    packId: entry.packId,
    style: entry.styleContract,
    defaultSize: { ...entry.defaultSize },
    defaultAnchor: { ...entry.defaultAnchor },
  }));

const batch005ArcadeAssetDefinitions: SimpleCatalogAssetDefinition[] =
  batch005ArcadeCatalog.map((entry) => ({
    id: entry.assetId,
    src: entry.src,
    roles: [entry.role as SharedAssetCatalogRole],
    tags: [...entry.tags],
    aliases: [...entry.aliases],
    animations: entry.animations,
    packId: entry.packId,
    style: entry.styleContract,
    defaultSize: { ...entry.defaultSize },
    defaultAnchor: { ...entry.defaultAnchor },
  }));

const forestGroundTiles = [
  "forest-boundary-01",
  "forest-floor-01",
  "forest-floor-02",
  "forest-floor-03",
  "grass-01",
  "grass-02",
  "grass-03",
  "grass-04",
] as const;

const dirtPathTiles = [
  "dirt-center-01",
  "dirt-center-02",
  "dirt-center-03",
  "dirt-center-04",
  "dirt-connect-00",
  "dirt-connect-01",
  "dirt-connect-02",
  "dirt-connect-03",
  "dirt-connect-04",
  "dirt-connect-05",
  "dirt-connect-06",
  "dirt-connect-07",
  "dirt-connect-08",
  "dirt-connect-09",
  "dirt-connect-10",
  "dirt-connect-11",
  "dirt-connect-12",
  "dirt-connect-13",
  "dirt-connect-14",
  "dirt-connect-15",
  "dirt-corner-ne",
  "dirt-corner-nw",
  "dirt-corner-se",
  "dirt-corner-sw",
  "dirt-edge-e",
  "dirt-edge-n",
  "dirt-edge-s",
  "dirt-edge-w",
] as const;

const waterTiles = [
  "water-01",
  "water-02",
  "water-03",
  "water-bank-e",
  "water-bank-n",
  "water-bank-s",
  "water-bank-w",
  "water-connect-00",
  "water-connect-01",
  "water-connect-02",
  "water-connect-03",
  "water-connect-04",
  "water-connect-05",
  "water-connect-06",
  "water-connect-07",
  "water-connect-08",
  "water-connect-09",
  "water-connect-10",
  "water-connect-11",
  "water-connect-12",
  "water-connect-13",
  "water-connect-14",
  "water-connect-15",
  "water-corner-ne",
  "water-corner-nw",
  "water-corner-se",
  "water-corner-sw",
] as const;

const crystalPondTiles = [
  "crystal-pond-water-01",
  "crystal-pond-bank-n",
  "crystal-pond-bank-e",
  "crystal-pond-bank-s",
  "crystal-pond-bank-w",
] as const;

const reefLagoonTiles = [
  "reef-lagoon-water-01",
  "reef-lagoon-bank-n",
  "reef-lagoon-bank-e",
  "reef-lagoon-bank-s",
  "reef-lagoon-bank-w",
] as const;

export const bundledStarterAssetIds = [
  "hero-sprite",
  "gem-01",
  "treasure-chest-closed",
  "treasure-chest-open",
  "message-panel",
  "forest-ground-tile",
  "tree-large-base-01",
  "tree-large-canopy-01",
  "tree-small-01",
  "rock-large-01",
  "rock-small-01",
  "bush-01",
  "mushroom-cluster-01",
  "bridge-crossing-01",
  "signpost-01",
  ...forestGroundTiles,
  ...dirtPathTiles,
  ...waterTiles,
  "bridge-horizontal",
] as const;

export type BundledStarterAssetId = (typeof bundledStarterAssetIds)[number];

const simpleCatalogAssetDefinitions: SimpleCatalogAssetDefinition[] = [
  ...batch003ArcadeAssetDefinitions,
  ...batch004ArcadeAssetDefinitions,
  ...batch005ArcadeAssetDefinitions,
  {
    id: "star-seed-01",
    src: bundledAssetPath("items/star-seed-01.png"),
    roles: ["collectible"],
    tags: ["star", "seed", "collectible", "magic", "quest", "moon", "garden"],
    aliases: ["star seed", "magic seed", "quest seed", "collectible"],
    packId: MOON_GARDEN_ADVENTURE_PACK_ID,
    style: "pixi-top-down-adventure-v1",
    defaultSize: { width: 28, height: 28 },
    defaultAnchor: { x: 0.5, y: 0.5 },
  },
  {
    id: "moon-garden-helper-01",
    src: bundledAssetPath("characters/moon-garden-helper-01/idle/down.png"),
    roles: ["npc"],
    tags: ["gardener", "helper", "npc", "garden", "friendly", "moon"],
    aliases: ["gardener", "guide", "helper"],
    animations: createIdleDownAnimation(
      bundledAssetPath("characters/moon-garden-helper-01/idle/down.png"),
    ),
    packId: MOON_GARDEN_ADVENTURE_PACK_ID,
    style: "pixi-top-down-adventure-v1",
    defaultSize: { width: 44, height: 52 },
    defaultAnchor: { x: 0.5, y: 1 },
  },
  {
    id: "lunar-fox-companion-01",
    src: bundledAssetPath("characters/lunar-fox-companion-01/idle/down.png"),
    roles: ["npc"],
    tags: ["fox", "animal", "companion", "moon", "npc", "garden", "friendly"],
    aliases: ["lunar fox", "fox companion", "animal helper", "moon fox"],
    animations: createIdleDownAnimation(
      bundledAssetPath("characters/lunar-fox-companion-01/idle/down.png"),
    ),
    packId: MOON_GARDEN_ADVENTURE_PACK_ID,
    style: "pixi-top-down-adventure-v1",
    defaultSize: { width: 44, height: 38 },
    defaultAnchor: { x: 0.5, y: 1 },
  },
  {
    id: "garden-helper-robot-01",
    src: bundledAssetPath("characters/garden-helper-robot-01/idle/down.png"),
    roles: ["npc"],
    tags: ["robot", "helper", "npc", "garden", "friendly", "moon"],
    aliases: ["garden robot", "robot helper", "friendly robot", "helper bot"],
    animations: createIdleDownAnimation(
      bundledAssetPath("characters/garden-helper-robot-01/idle/down.png"),
    ),
    packId: MOON_GARDEN_ADVENTURE_PACK_ID,
    style: "pixi-top-down-adventure-v1",
    defaultSize: { width: 42, height: 48 },
    defaultAnchor: { x: 0.5, y: 1 },
  },
  {
    id: "moon-flower-01",
    src: bundledAssetPath("map/props/plants/moon-flower-01.png"),
    roles: ["prop"],
    tags: ["flower", "moon", "garden", "scenery", "glow", "plant", "glowing"],
    aliases: ["moon flower", "glowing flower", "garden flower", "flower"],
    packId: MOON_GARDEN_ADVENTURE_PACK_ID,
    style: "pixi-top-down-adventure-v1",
    defaultSize: { width: 40, height: 44 },
    defaultAnchor: { x: 0.5, y: 1 },
  },
  {
    id: "moon-gate-01",
    src: bundledAssetPath("map/props/structures/moon-gate-01.png"),
    roles: ["prop"],
    tags: [
      "gate",
      "moon",
      "portal",
      "goal",
      "interactable",
      "garden",
      "structure",
    ],
    aliases: ["moon gate", "portal", "goal gate", "garden gate"],
    packId: MOON_GARDEN_ADVENTURE_PACK_ID,
    style: "pixi-top-down-adventure-v1",
    defaultSize: { width: 96, height: 128 },
    defaultAnchor: { x: 0.5, y: 1 },
  },
  {
    id: "falling-star-01",
    src: bundledAssetPath("arcade/collectibles/falling-star-01.png"),
    roles: ["collectible"],
    tags: ["star", "falling", "collectible", "score", "arcade", "catch"],
    aliases: [
      "falling star",
      "score star",
      "catch star",
      "star",
      "catchable star",
    ],
    packId: STAR_CATCHER_ARCADE_PACK_ID,
    style: "pixi-overhead-arcade-v1",
    defaultSize: { width: 34, height: 34 },
    defaultAnchor: { x: 0.5, y: 0.5 },
  },
  {
    id: "falling-rock-01",
    src: bundledAssetPath("arcade/hazards/falling-rock-01.png"),
    roles: ["hazard"],
    tags: ["rock", "falling", "hazard", "avoid", "arcade", "obstacle"],
    aliases: ["falling rock", "avoid rock", "hazard rock", "rock", "hazard"],
    packId: STAR_CATCHER_ARCADE_PACK_ID,
    style: "pixi-overhead-arcade-v1",
    defaultSize: { width: 42, height: 42 },
    defaultAnchor: { x: 0.5, y: 0.5 },
  },
  {
    id: "soft-starfield-bg-01",
    src: bundledAssetPath("arcade/backgrounds/soft-starfield-bg-01.png"),
    roles: ["background"],
    tags: [
      "starfield",
      "background",
      "night",
      "arcade",
      "sky",
      "space",
      "soft",
    ],
    aliases: [
      "starfield",
      "night sky",
      "arcade background",
      "space background",
      "stars",
    ],
    packId: STAR_CATCHER_ARCADE_PACK_ID,
    style: "pixi-overhead-arcade-v1",
    defaultSize: { width: 640, height: 480 },
    defaultAnchor: { x: 0, y: 0 },
  },
  {
    id: "life-heart-icon-01",
    src: bundledAssetPath("arcade/ui/life-heart-icon-01.png"),
    roles: ["ui-icon"],
    tags: ["life", "heart", "hud", "icon", "arcade"],
    aliases: ["life icon", "heart icon", "hud heart"],
    packId: STAR_CATCHER_ARCADE_PACK_ID,
    style: "pixi-overhead-arcade-v1",
    defaultSize: { width: 24, height: 24 },
    defaultAnchor: { x: 0.5, y: 0.5 },
  },
  {
    id: "pearl-shell-01",
    src: bundledAssetPath("items/pearl-shell-01.png"),
    roles: ["collectible"],
    tags: ["pearl", "shell", "collectible", "reef", "quest", "coral"],
    aliases: ["pearl shell", "shell collectible", "quest shell"],
    packId: CORAL_COVE_ADVENTURE_PACK_ID,
    style: "pixi-top-down-adventure-v1",
    defaultSize: { width: 28, height: 28 },
    defaultAnchor: { x: 0.5, y: 0.5 },
  },
  {
    id: "coral-cove-guide-01",
    src: bundledAssetPath("characters/coral-cove-guide-01/idle/down.png"),
    roles: ["npc"],
    tags: ["guide", "marine", "npc", "reef", "friendly", "coral"],
    aliases: ["marine guide", "reef guide", "cove guide"],
    animations: createIdleDownAnimation(
      bundledAssetPath("characters/coral-cove-guide-01/idle/down.png"),
    ),
    packId: CORAL_COVE_ADVENTURE_PACK_ID,
    style: "pixi-top-down-adventure-v1",
    defaultSize: { width: 44, height: 52 },
    defaultAnchor: { x: 0.5, y: 1 },
  },
  {
    id: "turtle-companion-01",
    src: bundledAssetPath("characters/turtle-companion-01/idle/down.png"),
    roles: ["npc"],
    tags: ["turtle", "animal", "companion", "reef", "npc", "friendly"],
    aliases: ["sea turtle", "turtle companion", "reef companion"],
    animations: createIdleDownAnimation(
      bundledAssetPath("characters/turtle-companion-01/idle/down.png"),
    ),
    packId: CORAL_COVE_ADVENTURE_PACK_ID,
    style: "pixi-top-down-adventure-v1",
    defaultSize: { width: 44, height: 38 },
    defaultAnchor: { x: 0.5, y: 1 },
  },
  {
    id: "reef-helper-crab-01",
    src: bundledAssetPath("characters/reef-helper-crab-01/idle/down.png"),
    roles: ["npc"],
    tags: ["crab", "animal", "helper", "reef", "npc", "friendly"],
    aliases: ["helper crab", "reef crab", "crab NPC"],
    animations: createIdleDownAnimation(
      bundledAssetPath("characters/reef-helper-crab-01/idle/down.png"),
    ),
    packId: CORAL_COVE_ADVENTURE_PACK_ID,
    style: "pixi-top-down-adventure-v1",
    defaultSize: { width: 44, height: 36 },
    defaultAnchor: { x: 0.5, y: 1 },
  },
  {
    id: "tide-door-01",
    src: bundledAssetPath("map/props/structures/tide-door-01.png"),
    roles: ["prop"],
    tags: ["door", "coral", "arch", "goal", "interactable", "reef"],
    aliases: ["tide door", "coral door", "reef gate"],
    packId: CORAL_COVE_ADVENTURE_PACK_ID,
    style: "pixi-top-down-adventure-v1",
    defaultSize: { width: 96, height: 128 },
    defaultAnchor: { x: 0.5, y: 1 },
  },
  {
    id: "coral-lantern-01",
    src: bundledAssetPath("map/props/plants/coral-lantern-01.png"),
    roles: ["prop"],
    tags: ["coral", "lantern", "reef", "scenery", "glow"],
    aliases: ["coral lantern", "reef lantern", "glowing coral"],
    packId: CORAL_COVE_ADVENTURE_PACK_ID,
    style: "pixi-top-down-adventure-v1",
    defaultSize: { width: 40, height: 44 },
    defaultAnchor: { x: 0.5, y: 1 },
  },
  {
    id: "air-bubble-01",
    src: bundledAssetPath("arcade/collectibles/air-bubble-01.png"),
    roles: ["collectible"],
    tags: ["bubble", "air", "collectible", "score", "arcade", "reef"],
    aliases: ["air bubble", "score bubble", "oxygen bubble"],
    packId: BUBBLE_REEF_ARCADE_PACK_ID,
    style: "pixi-overhead-arcade-v1",
    defaultSize: { width: 34, height: 34 },
    defaultAnchor: { x: 0.5, y: 0.5 },
  },
  {
    id: "jellyfish-hazard-01",
    src: bundledAssetPath("arcade/hazards/jellyfish-hazard-01.png"),
    roles: ["hazard"],
    tags: ["jellyfish", "hazard", "avoid", "reef", "arcade"],
    aliases: ["jellyfish", "avoid jellyfish", "reef hazard"],
    packId: BUBBLE_REEF_ARCADE_PACK_ID,
    style: "pixi-overhead-arcade-v1",
    defaultSize: { width: 42, height: 42 },
    defaultAnchor: { x: 0.5, y: 0.5 },
  },
  {
    id: "reef-depth-bg-01",
    src: bundledAssetPath("arcade/backgrounds/reef-depth-bg-01.png"),
    roles: ["background"],
    tags: ["reef", "background", "ocean", "arcade", "water"],
    aliases: ["reef depth", "underwater background", "arcade reef background"],
    packId: BUBBLE_REEF_ARCADE_PACK_ID,
    style: "pixi-overhead-arcade-v1",
    defaultSize: { width: 640, height: 480 },
    defaultAnchor: { x: 0, y: 0 },
  },
  {
    id: "oxygen-tank-icon-01",
    src: bundledAssetPath("arcade/ui/oxygen-tank-icon-01.png"),
    roles: ["ui-icon"],
    tags: ["oxygen", "hud", "icon", "arcade", "reef"],
    aliases: ["oxygen icon", "tank icon", "hud tank"],
    packId: BUBBLE_REEF_ARCADE_PACK_ID,
    style: "pixi-overhead-arcade-v1",
    defaultSize: { width: 24, height: 24 },
    defaultAnchor: { x: 0.5, y: 0.5 },
  },
  ...crystalPondTiles.map((id) =>
    createTerrainTileDefinition(
      id,
      `map/tiles/crystal-pond/${id}.png`,
      ["crystal", "pond", "water", "moon", "garden"],
      "pixi-top-down-adventure-v1",
      MOON_GARDEN_ADVENTURE_PACK_ID,
    ),
  ),
  ...reefLagoonTiles.map((id) =>
    createTerrainTileDefinition(
      id,
      `map/tiles/reef-lagoon/${id}.png`,
      ["reef", "lagoon", "water", "coral", "cove"],
      "pixi-top-down-adventure-v1",
      CORAL_COVE_ADVENTURE_PACK_ID,
    ),
  ),
  {
    id: "gem-01",
    src: sampleAssetPath("gem.png"),
    roles: ["item"],
    tags: ["gem", "item", "reward", "treasure", "crystal"],
    aliases: ["gem", "jewel", "crystal", "treasure"],
    defaultSize: { width: 28, height: 28 },
    defaultAnchor: { x: 0.5, y: 0.5 },
  },
  {
    id: "signpost-01",
    src: bundledAssetPath("map/props/interactables/signpost-01.png"),
    roles: ["prop"],
    tags: ["sign", "signpost", "wood", "forest", "interactable"],
    aliases: ["sign", "post", "marker"],
    defaultSize: { width: 40, height: 64 },
    defaultAnchor: { x: 0.5, y: 1 },
  },
  {
    id: "bush-01",
    src: bundledAssetPath("map/props/plants/bush-01.png"),
    roles: ["prop"],
    tags: ["bush", "plant", "green", "forest", "cute"],
    aliases: ["bush", "shrub", "plant"],
    defaultSize: { width: 64, height: 48 },
    defaultAnchor: { x: 0.5, y: 1 },
  },
  {
    id: "mushroom-cluster-01",
    src: bundledAssetPath("map/props/plants/mushroom-cluster-01.png"),
    roles: ["prop"],
    tags: ["mushroom", "plant", "forest", "cute", "cluster"],
    aliases: ["mushroom", "fungus", "toadstool"],
    defaultSize: { width: 48, height: 40 },
    defaultAnchor: { x: 0.5, y: 1 },
  },
  {
    id: "rock-large-01",
    src: bundledAssetPath("map/props/rocks/rock-large-01.png"),
    roles: ["prop"],
    tags: ["rock", "stone", "large", "forest", "solid"],
    aliases: ["rock", "stone", "boulder"],
    defaultSize: { width: 96, height: 72 },
    defaultAnchor: { x: 0.5, y: 1 },
  },
  {
    id: "rock-small-01",
    src: bundledAssetPath("map/props/rocks/rock-small-01.png"),
    roles: ["prop"],
    tags: ["rock", "stone", "small", "forest", "solid"],
    aliases: ["rock", "stone"],
    defaultSize: { width: 64, height: 44 },
    defaultAnchor: { x: 0.5, y: 1 },
  },
  {
    id: "bridge-crossing-01",
    src: bundledAssetPath("map/props/structures/bridge-crossing-01.png"),
    roles: ["prop"],
    tags: ["bridge", "wood", "crossing", "structure", "forest"],
    aliases: ["bridge", "crossing", "walkway"],
    defaultSize: { width: 128, height: 64 },
    defaultAnchor: { x: 0.5, y: 0.5 },
  },
  {
    id: "tree-small-01",
    src: bundledAssetPath("map/props/trees/tree-small-01.png"),
    roles: ["prop"],
    tags: ["tree", "small", "forest", "plant"],
    aliases: ["tree", "sapling", "pine"],
    defaultSize: { width: 54, height: 92 },
    defaultAnchor: { x: 0.5, y: 1 },
  },
  {
    id: "message-panel",
    src: bundledAssetPath("ui/messages/message-panel-01.png"),
    roles: ["ui-panel"],
    tags: ["message", "panel", "dialogue", "ui"],
    aliases: ["message box", "dialogue panel", "text panel"],
    defaultSize: { width: 320, height: 96 },
    defaultAnchor: { x: 0.5, y: 0.5 },
  },
  {
    id: "bridge-horizontal",
    src: bundledAssetPath("map/tiles/edges/bridge-horizontal.png"),
    roles: ["terrain-tile"],
    tags: ["bridge", "tile", "path", "wood", "horizontal"],
    aliases: ["bridge tile", "wood path"],
    defaultSize: { width: 64, height: 64 },
    defaultAnchor: { x: 0, y: 0 },
  },
  ...forestGroundTiles.map((id) =>
    createTerrainTileDefinition(id, `map/tiles/ground/${id}.png`, [
      id.startsWith("grass") ? "grass" : "forest-floor",
      "ground",
      "forest",
    ]),
  ),
  ...dirtPathTiles.map((id) =>
    createTerrainTileDefinition(id, `map/tiles/paths/${id}.png`, [
      "dirt",
      "path",
      "trail",
    ]),
  ),
  ...waterTiles.map((id) =>
    createTerrainTileDefinition(id, `map/tiles/water/${id}.png`, [
      "water",
      "river",
      "creek",
    ]),
  ),
];

const bundledCatalogAssets: Record<string, GameAsset> = {
  "hero-sprite": createPlayerAsset("hero-sprite", "player"),
  "girl-avatar-sprite": createPlayerAsset(
    "girl-avatar-sprite",
    "characters/girl-avatar",
  ),
  "coral-cove-diver-01": createPlayerAsset(
    "coral-cove-diver-01",
    "characters/coral-cove-diver-01",
    "up",
  ),
  ...Object.fromEntries(
    simpleCatalogAssetDefinitions.map((definition) => [
      definition.id,
      createImageAsset(definition.id, definition.src, definition.animations),
    ]),
  ),
  "treasure-chest-closed": createImageAsset(
    "treasure-chest-closed",
    bundledAssetPath("map/props/interactables/treasure-chest-closed-01.png"),
  ),
  "treasure-chest-open": createImageAsset(
    "treasure-chest-open",
    bundledAssetPath("map/props/interactables/treasure-chest-open-01.png"),
  ),
  "tree-large-base-01": createImageAsset(
    "tree-large-base-01",
    bundledAssetPath("map/props/trees/tree-large-base-01.png"),
  ),
  "tree-large-canopy-01": createImageAsset(
    "tree-large-canopy-01",
    bundledAssetPath("map/props/trees/tree-large-canopy-01.png"),
  ),
  "forest-ground-tile": createImageAsset(
    "forest-ground-tile",
    bundledAssetPath("map/tiles/ground/forest-floor-01.png"),
  ),
  "star-catcher-basket-01": createAnimatedImageAsset(
    "star-catcher-basket-01",
    bundledAssetPath("arcade/players/star-catcher-basket-01/idle.png"),
    [
      {
        name: "idle",
        frames: [
          bundledAssetPath("arcade/players/star-catcher-basket-01/idle.png"),
        ],
        frameDurationMs: 160,
      },
      {
        name: "catch",
        frames: [1, 2].map((frame) =>
          bundledAssetPath(
            `arcade/players/star-catcher-basket-01/catch/${frame}.png`,
          ),
        ),
        frameDurationMs: 120,
      },
      {
        name: "hit",
        frames: [1, 2].map((frame) =>
          bundledAssetPath(
            `arcade/players/star-catcher-basket-01/hit/${frame}.png`,
          ),
        ),
        frameDurationMs: 120,
      },
    ],
  ),
  "bubble-submarine-01": createAnimatedImageAsset(
    "bubble-submarine-01",
    bundledAssetPath("arcade/players/bubble-submarine-01/idle.png"),
    [
      {
        name: "idle",
        frames: [
          bundledAssetPath("arcade/players/bubble-submarine-01/idle.png"),
        ],
        frameDurationMs: 160,
      },
      {
        name: "collect",
        frames: [1, 2].map((frame) =>
          bundledAssetPath(
            `arcade/players/bubble-submarine-01/collect/${frame}.png`,
          ),
        ),
        frameDurationMs: 120,
      },
      {
        name: "hit",
        frames: [1, 2].map((frame) =>
          bundledAssetPath(
            `arcade/players/bubble-submarine-01/hit/${frame}.png`,
          ),
        ),
        frameDurationMs: 120,
      },
    ],
  ),
  "sparkle-catch-effect-01": createAnimatedImageAsset(
    "sparkle-catch-effect-01",
    bundledAssetPath("arcade/effects/sparkle-catch-effect-01/1.png"),
    [
      {
        name: "sparkle",
        frames: [1, 2, 3, 4].map((frame) =>
          bundledAssetPath(
            `arcade/effects/sparkle-catch-effect-01/${frame}.png`,
          ),
        ),
        frameDurationMs: 80,
      },
    ],
  ),
  "bubble-pop-effect-01": createAnimatedImageAsset(
    "bubble-pop-effect-01",
    bundledAssetPath("arcade/effects/bubble-pop-effect-01/1.png"),
    [
      {
        name: "pop",
        frames: [1, 2, 3, 4].map((frame) =>
          bundledAssetPath(`arcade/effects/bubble-pop-effect-01/${frame}.png`),
        ),
        frameDurationMs: 80,
      },
    ],
  ),
};

const bundledAssetCatalogEntries: InternalBundledAssetCatalogEntry[] = [
  {
    id: "hero-sprite",
    assetIds: ["hero-sprite"],
    roles: ["player-character"],
    tags: ["hero", "character", "player", "kid", "top-down", "forest"],
    aliases: ["character", "avatar", "hero", "kid", "player"],
    packId: BUNDLED_PIXI_ADVENTURE_PACK_ID,
    style: "first-pixi-forest",
    defaultSize: { width: 42, height: 42 },
    defaultAnchor: { x: 0.5, y: 1 },
    animationContract: {
      kind: "adventure-character",
      states: [...playerAnimationStates],
      directions: [...playerAnimationDirections],
      framesPerAnimation: createPlayerFramesPerAnimation(),
    },
  },
  {
    id: "girl-avatar-sprite",
    assetIds: ["girl-avatar-sprite"],
    roles: ["player-character"],
    tags: [
      "girl",
      "avatar",
      "hero",
      "character",
      "player",
      "kid",
      "child",
      "top-down",
      "eight-direction",
      "adventure",
      "friendly",
      "human",
      "feminine-presenting",
    ],
    aliases: [
      "girl",
      "girl avatar",
      "girl character",
      "heroine",
      "player",
      "main character",
      "kid",
      "child avatar",
    ],
    packId: BUNDLED_PIXI_ADVENTURE_PACK_ID,
    style: "first-pixi-forest",
    defaultSize: { width: 42, height: 42 },
    defaultAnchor: { x: 0.5, y: 1 },
    animationContract: {
      kind: "adventure-character",
      states: [...playerAnimationStates],
      directions: [...playerAnimationDirections],
      framesPerAnimation: createPlayerFramesPerAnimation(),
    },
  },
  {
    id: "coral-cove-diver-01",
    assetIds: ["coral-cove-diver-01"],
    roles: ["player-character"],
    tags: [
      "child",
      "diver",
      "reef",
      "adventure",
      "player",
      "coral",
      "cove",
      "top-down",
      "eight-direction",
      "friendly",
      "human",
    ],
    aliases: ["reef diver", "main diver", "coral cove hero"],
    packId: CORAL_COVE_ADVENTURE_PACK_ID,
    style: "pixi-top-down-adventure-v1",
    defaultSize: { width: 42, height: 42 },
    defaultAnchor: { x: 0.5, y: 1 },
    animationContract: {
      kind: "adventure-character",
      states: [...playerAnimationStates],
      directions: [...playerAnimationDirections],
      framesPerAnimation: createPlayerFramesPerAnimation(),
    },
  },
  {
    id: "treasure-chest",
    assetIds: ["treasure-chest-closed", "treasure-chest-open"],
    roles: ["container"],
    tags: ["treasure", "chest", "container", "reward", "forest"],
    aliases: ["chest", "treasure box", "box"],
    packId: BUNDLED_PIXI_ADVENTURE_PACK_ID,
    style: "first-pixi-forest",
    defaultSize: { width: 56, height: 40 },
    defaultAnchor: { x: 0.5, y: 1 },
    setMembers: {
      closed: "treasure-chest-closed",
      open: "treasure-chest-open",
    },
  },
  {
    id: "tree-large-01",
    assetIds: ["tree-large-base-01", "tree-large-canopy-01"],
    roles: ["prop"],
    tags: ["tree", "large", "forest", "layered"],
    aliases: ["tree", "large tree", "forest tree"],
    packId: BUNDLED_PIXI_ADVENTURE_PACK_ID,
    style: "first-pixi-forest",
    defaultSize: { width: 160, height: 144 },
    defaultAnchor: { x: 0.5, y: 1 },
    setMembers: {
      base: "tree-large-base-01",
      canopy: "tree-large-canopy-01",
    },
  },
  {
    id: "forest-terrain-palette",
    assetIds: [
      "forest-ground-tile",
      ...forestGroundTiles,
      ...dirtPathTiles,
      ...waterTiles,
      "bridge-horizontal",
    ],
    roles: ["tileset"],
    tags: ["terrain", "tileset", "forest", "grass", "water", "path", "bridge"],
    aliases: ["terrain", "tiles", "forest floor", "map tiles"],
    packId: BUNDLED_PIXI_ADVENTURE_PACK_ID,
    style: "first-pixi-forest",
    defaultSize: { width: 64, height: 64 },
    defaultAnchor: { x: 0, y: 0 },
    setMembers: {
      grass: forestGroundTiles.filter((id) => id.startsWith("grass")),
      forestFloor: ["forest-ground-tile", "forest-floor-01"],
      path: [...dirtPathTiles],
      water: [...waterTiles],
      bridge: "bridge-horizontal",
    },
  },
  {
    id: "crystal-pond-tileset-01",
    assetIds: [...crystalPondTiles],
    roles: ["tileset"],
    tags: [
      "water",
      "crystal",
      "pond",
      "terrain",
      "tile",
      "tileset",
      "moon",
      "garden",
    ],
    aliases: ["crystal pond", "magic water", "pond tiles", "moon pond"],
    packId: MOON_GARDEN_ADVENTURE_PACK_ID,
    style: "pixi-top-down-adventure-v1",
    defaultSize: { width: 64, height: 64 },
    defaultAnchor: { x: 0, y: 0 },
    setMembers: {
      water: "crystal-pond-water-01",
      banks: [
        "crystal-pond-bank-n",
        "crystal-pond-bank-e",
        "crystal-pond-bank-s",
        "crystal-pond-bank-w",
      ],
    },
  },
  {
    id: "reef-lagoon-tileset-01",
    assetIds: [...reefLagoonTiles],
    roles: ["tileset"],
    tags: [
      "water",
      "lagoon",
      "coral",
      "terrain",
      "tile",
      "reef",
      "tileset",
      "cove",
    ],
    aliases: ["reef lagoon", "lagoon tiles", "coral bank tiles"],
    packId: CORAL_COVE_ADVENTURE_PACK_ID,
    style: "pixi-top-down-adventure-v1",
    defaultSize: { width: 64, height: 64 },
    defaultAnchor: { x: 0, y: 0 },
    setMembers: {
      water: "reef-lagoon-water-01",
      banks: [
        "reef-lagoon-bank-n",
        "reef-lagoon-bank-e",
        "reef-lagoon-bank-s",
        "reef-lagoon-bank-w",
      ],
    },
  },
  {
    id: "star-catcher-basket-01",
    assetIds: ["star-catcher-basket-01"],
    roles: ["arcade-player-object"],
    tags: ["catcher", "basket", "arcade", "player", "lane", "star"],
    aliases: ["basket", "star catcher", "catcher"],
    packId: STAR_CATCHER_ARCADE_PACK_ID,
    style: "pixi-overhead-arcade-v1",
    defaultSize: { width: 72, height: 44 },
    defaultAnchor: { x: 0.5, y: 0.5 },
    animationContract: {
      kind: "arcade-profile",
      profile: "arcade-catcher",
      states: ["idle", "catch", "hit"],
      directions: ["none"],
      framesPerAnimation: {
        idle: 1,
        catch: 2,
        hit: 2,
      },
    },
  },
  {
    id: "bubble-submarine-01",
    assetIds: ["bubble-submarine-01"],
    roles: ["arcade-player-object"],
    tags: ["submarine", "player", "arcade", "catcher", "reef"],
    aliases: ["mini submarine", "bubble sub", "arcade submarine"],
    packId: BUBBLE_REEF_ARCADE_PACK_ID,
    style: "pixi-overhead-arcade-v1",
    defaultSize: { width: 72, height: 48 },
    defaultAnchor: { x: 0.5, y: 0.5 },
    animationContract: {
      kind: "arcade-profile",
      profile: "arcade-catcher",
      states: ["idle", "collect", "hit"],
      directions: ["none"],
      framesPerAnimation: {
        idle: 1,
        collect: 2,
        hit: 2,
      },
    },
  },
  {
    id: "sparkle-catch-effect-01",
    assetIds: ["sparkle-catch-effect-01"],
    roles: ["effect"],
    tags: ["sparkle", "effect", "catch", "reward", "arcade", "star"],
    aliases: [
      "sparkle",
      "catch effect",
      "reward effect",
      "catch sparkle",
      "star effect",
    ],
    packId: STAR_CATCHER_ARCADE_PACK_ID,
    style: "pixi-overhead-arcade-v1",
    defaultSize: { width: 48, height: 48 },
    defaultAnchor: { x: 0.5, y: 0.5 },
  },
  {
    id: "bubble-pop-effect-01",
    assetIds: ["bubble-pop-effect-01"],
    roles: ["effect"],
    tags: ["bubble", "effect", "collect", "reward", "arcade", "reef"],
    aliases: ["bubble pop", "collect effect", "reward bubble"],
    packId: BUBBLE_REEF_ARCADE_PACK_ID,
    style: "pixi-overhead-arcade-v1",
    defaultSize: { width: 48, height: 48 },
    defaultAnchor: { x: 0.5, y: 0.5 },
  },
  ...simpleCatalogAssetDefinitions.map(createSimpleCatalogEntry),
  {
    id: "forest-ground-tile",
    assetIds: ["forest-ground-tile"],
    roles: ["terrain-tile"],
    tags: ["forest-floor", "ground", "forest", "tile"],
    aliases: ["forest floor", "ground tile"],
    packId: BUNDLED_PIXI_ADVENTURE_PACK_ID,
    style: "first-pixi-forest",
    defaultSize: { width: 64, height: 64 },
    defaultAnchor: { x: 0, y: 0 },
  },
];

export const findBundledAssetCatalogEntries = (
  query: BundledAssetCatalogQuery,
): BundledAssetCatalogEntry[] =>
  bundledAssetCatalogEntries
    .filter((entry) => matchesRole(entry, query.role))
    .filter((entry) => matchesTerms(entry.tags, query.tags))
    .filter((entry) => matchesTerms(entry.aliases, query.aliases))
    .map(cloneCatalogEntry);

export const findSharedAssetCatalogEntries = (
  query: SharedAssetCatalogQuery,
): SharedAssetCatalogEntry[] =>
  findBundledAssetCatalogEntries({
    role: query.role,
    tags: query.tags,
    aliases: query.aliases,
  })
    .filter((entry) =>
      matchesStyleContract(entry.styleContract, query.styleContract),
    )
    .map(cloneSharedCatalogEntry);

export const resolveBundledCatalogAsset = (entryId: string): GameAsset[] => {
  const entry = bundledAssetCatalogEntries.find(
    (candidate) => candidate.id === entryId,
  );
  if (!entry) {
    throw new Error(`Unknown bundled catalog asset: ${entryId}`);
  }

  return entry.assetIds.map(resolveBundledAssetById);
};

export const copyBundledCatalogAssetToManifest = (
  manifest: GameAsset[],
  entryId: string,
): GameAsset[] => {
  const nextManifest = manifest.map(cloneAsset);
  const existingAssetIds = new Set(nextManifest.map((asset) => asset.id));

  for (const asset of resolveBundledCatalogAsset(entryId)) {
    if (!existingAssetIds.has(asset.id)) {
      nextManifest.push(asset);
      existingAssetIds.add(asset.id);
    }
  }

  return nextManifest;
};

export const copyMatchingSharedCatalogAssetToManifest = (
  manifest: GameAsset[],
  query: SharedAssetCatalogQuery,
): GameAsset[] => {
  const [entry] = findSharedAssetCatalogEntries(query);

  if (!entry) {
    throw new Error("No shared catalog asset matched the query.");
  }

  return copySharedCatalogAssetToManifest(manifest, entry.id);
};

export const resolveSharedAssetCatalogEntry = (
  entryId: string,
): SharedAssetCatalogEntry => {
  const entry = bundledAssetCatalogEntries.find(
    (candidate) => candidate.id === entryId,
  );
  if (!entry) {
    throw new Error(`Unknown shared catalog asset: ${entryId}`);
  }

  return cloneSharedCatalogEntry(cloneCatalogEntry(entry));
};

export const copySharedCatalogAssetToManifest = (
  manifest: GameAsset[],
  entryId: string,
): GameAsset[] => {
  const entry = resolveSharedAssetCatalogEntry(entryId);
  const assetSource = sharedCatalogAssetSource(entry);
  const trustedAssetsById = new Map(
    resolveBundledCatalogAsset(entry.id).map((asset) => [
      asset.id,
      cloneAsset({ ...asset, source: assetSource }),
    ]),
  );
  const nextManifest = manifest.map((asset) => {
    const trustedAsset = trustedAssetsById.get(asset.id);
    if (trustedAsset) {
      trustedAssetsById.delete(asset.id);
      return cloneAsset(trustedAsset);
    }

    return cloneAsset(asset);
  });
  const existingAssetIds = new Set(nextManifest.map((asset) => asset.id));

  for (const asset of trustedAssetsById.values()) {
    if (!existingAssetIds.has(asset.id)) {
      nextManifest.push(cloneAsset(asset));
      existingAssetIds.add(asset.id);
    }
  }

  return nextManifest;
};

export const resolveBundledStarterAsset = (assetId: string): GameAsset => {
  if (!isBundledStarterAssetId(assetId)) {
    throw new Error(`Unknown bundled starter asset: ${assetId}`);
  }

  return resolveBundledAssetById(assetId);
};

export const createBundledStarterAssets = (): GameAsset[] =>
  createBundledAssetManifest([
    "hero-sprite",
    "gem-01",
    "treasure-chest",
    "message-panel",
    "forest-terrain-palette",
    "tree-large-01",
    "tree-small-01",
    "rock-large-01",
    "rock-small-01",
    "bush-01",
    "mushroom-cluster-01",
    "bridge-crossing-01",
    "signpost-01",
  ]);

const createBundledAssetManifest = (entryIds: string[]): GameAsset[] =>
  entryIds.reduce<GameAsset[]>(
    (manifest, entryId) => copyBundledCatalogAssetToManifest(manifest, entryId),
    [],
  );

const resolveBundledAssetById = (assetId: string): GameAsset => {
  const asset = bundledCatalogAssets[assetId];
  if (!asset) {
    throw new Error(`Unknown bundled asset: ${assetId}`);
  }

  return cloneAsset(asset);
};

const isBundledStarterAssetId = (
  assetId: string,
): assetId is BundledStarterAssetId =>
  bundledStarterAssetIds.some((candidate) => candidate === assetId);

function createImageAsset(
  id: string,
  src: string,
  animations: GameAsset["animations"] = [],
): GameAsset {
  return {
    id,
    kind: "image",
    src,
    animations: animations.map((animation) => ({
      ...animation,
      frames: [...animation.frames],
    })),
  };
}

function createIdleDownAnimation(src: string): GameAsset["animations"] {
  return [
    {
      name: "idle-down",
      frames: [src],
      frameDurationMs: 160,
    },
  ];
}

function createAnimatedImageAsset(
  id: string,
  src: string,
  animations: GameAsset["animations"],
): GameAsset {
  return {
    id,
    kind: "image",
    src,
    animations,
  };
}

function createPlayerAsset(
  id: string,
  assetRoot: string,
  primaryIdleDirection: (typeof playerAnimationDirections)[number] = "down",
): GameAsset {
  return {
    id,
    kind: "image",
    src: bundledAssetPath(`${assetRoot}/idle/${primaryIdleDirection}.png`),
    animations: [
      ...createDirectionalPlayerAnimations(assetRoot, "idle", 160),
      ...createDirectionalPlayerAnimations(assetRoot, "walk", 120),
      ...createDirectionalPlayerAnimations(assetRoot, "jump", 120),
      ...createDirectionalPlayerAnimations(assetRoot, "crouch", 160),
    ],
  };
}

function createDirectionalPlayerAnimations(
  assetRoot: string,
  state: (typeof playerAnimationStates)[number],
  frameDurationMs: number,
): GameAsset["animations"] {
  return playerAnimationDirections.map((direction) => ({
    name: `${state}-${direction}`,
    frames:
      state === "idle" || state === "crouch"
        ? [bundledAssetPath(`${assetRoot}/${state}/${direction}.png`)]
        : [1, 2, 3].map((frame) =>
            bundledAssetPath(`${assetRoot}/${state}/${direction}/${frame}.png`),
          ),
    frameDurationMs,
  }));
}

function createPlayerFramesPerAnimation(): Record<string, number> {
  return {
    idle: 1,
    walk: 3,
    jump: 3,
    crouch: 1,
  };
}

function createTerrainTileDefinition(
  id: string,
  relativePath: string,
  terrainTags: string[],
  style = "first-pixi-forest",
  packId = BUNDLED_PIXI_ADVENTURE_PACK_ID,
): SimpleCatalogAssetDefinition {
  return {
    id,
    src: bundledAssetPath(relativePath),
    roles: ["terrain-tile"],
    tags: [...terrainTags, "tile", id],
    aliases: [id.replaceAll("-", " "), "tile"],
    packId,
    style,
    defaultSize: { width: 64, height: 64 },
    defaultAnchor: { x: 0, y: 0 },
  };
}

function createSimpleCatalogEntry(
  definition: SimpleCatalogAssetDefinition,
): InternalBundledAssetCatalogEntry {
  return {
    id: definition.id,
    assetIds: [definition.id],
    roles: [...definition.roles],
    tags: normalizeTerms(definition.tags),
    aliases: normalizeTerms(definition.aliases),
    packId: definition.packId ?? BUNDLED_PIXI_ADVENTURE_PACK_ID,
    style: definition.style ?? "first-pixi-forest",
    defaultSize: { ...definition.defaultSize },
    defaultAnchor: { ...definition.defaultAnchor },
    ...(definition.animationContract
      ? {
          animationContract: cloneAnimationContract(
            definition.animationContract,
          ),
        }
      : {}),
  };
}

function bundledAssetPath(relativePath: string): string {
  return `${GAME_ENGINE_ASSET_ROOT}/${relativePath}`;
}

function sampleAssetPath(relativePath: string): string {
  return `${GAME_ENGINE_SAMPLE_ROOT}/${relativePath}`;
}

const matchesRole = (
  entry: InternalBundledAssetCatalogEntry,
  role: BundledAssetRole | undefined,
): boolean => role === undefined || entry.roles.includes(role);

const matchesStyleContract = (
  entryStyleContract: SharedAssetStyleContract,
  queryStyleContract: SharedAssetStyleContract | undefined,
): boolean =>
  queryStyleContract === undefined || entryStyleContract === queryStyleContract;

const matchesTerms = (
  candidateTerms: string[],
  queryTerms: string[] | undefined,
): boolean => {
  if (!queryTerms || queryTerms.length === 0) {
    return true;
  }

  const normalizedCandidates = new Set(normalizeTerms(candidateTerms));
  return normalizeTerms(queryTerms).every((term) =>
    normalizedCandidates.has(term),
  );
};

function normalizeTerms(terms: string[]): string[] {
  return terms.map((term) => term.trim().toLowerCase()).filter(Boolean);
}

const cloneCatalogEntry = (
  entry: InternalBundledAssetCatalogEntry,
): BundledAssetCatalogEntry => ({
  ...entry,
  packId: entry.packId,
  styleContract: getBundledStyleContract(entry.style),
  assetIds: [...entry.assetIds],
  roles: [...entry.roles],
  tags: [...entry.tags],
  aliases: [...entry.aliases],
  defaultSize: { ...entry.defaultSize },
  defaultAnchor: { ...entry.defaultAnchor },
  ...(entry.animationContract
    ? {
        animationContract: cloneAnimationContract(entry.animationContract),
      }
    : {}),
  ...(entry.setMembers
    ? {
        setMembers: Object.fromEntries(
          Object.entries(entry.setMembers).map(([key, value]) => [
            key,
            Array.isArray(value) ? [...value] : value,
          ]),
        ),
      }
    : {}),
});

const cloneSharedCatalogEntry = (
  entry: SharedAssetCatalogEntry,
): SharedAssetCatalogEntry => ({
  id: entry.id,
  assetIds: [...entry.assetIds],
  packId: entry.packId,
  roles: [...entry.roles],
  tags: [...entry.tags],
  aliases: [...entry.aliases],
  styleContract: entry.styleContract,
  defaultSize: { ...entry.defaultSize },
  defaultAnchor: { ...entry.defaultAnchor },
  ...(entry.animationContract
    ? {
        animationContract: cloneAnimationContract(entry.animationContract),
      }
    : {}),
  ...(entry.setMembers
    ? {
        setMembers: Object.fromEntries(
          Object.entries(entry.setMembers).map(([key, value]) => [
            key,
            Array.isArray(value) ? [...value] : value,
          ]),
        ),
      }
    : {}),
});

function cloneAnimationContract(
  animationContract: BundledAssetAnimationContract,
): BundledAssetAnimationContract {
  const base = {
    states: [...animationContract.states],
    directions: [...animationContract.directions],
    framesPerAnimation: { ...animationContract.framesPerAnimation },
  };

  if (animationContract.kind === "arcade-profile") {
    return {
      ...base,
      kind: "arcade-profile",
      profile: animationContract.profile,
    };
  }

  return {
    ...base,
    kind: "adventure-character",
  };
}

function getBundledStyleContract(style: string): SharedAssetStyleContract {
  if (style === BUNDLED_PIXI_ADVENTURE_PACK_ID) {
    return BUNDLED_PIXI_ADVENTURE_STYLE_CONTRACT;
  }

  if (style === BUNDLED_PIXI_ADVENTURE_STYLE_CONTRACT) {
    return BUNDLED_PIXI_ADVENTURE_STYLE_CONTRACT;
  }

  if (style === ASSET_FACTORY_OVERHEAD_ARCADE_STYLE_CONTRACT) {
    return ASSET_FACTORY_OVERHEAD_ARCADE_STYLE_CONTRACT;
  }

  throw new Error(`Unknown bundled asset style: ${style}`);
}

const cloneAsset = (asset: GameAsset): GameAsset => ({
  ...asset,
  ...(asset.source ? { source: { ...asset.source } } : {}),
  animations: asset.animations.map((animation) => ({
    ...animation,
    frames: [...animation.frames],
  })),
});

const sharedCatalogAssetSource = (
  entry: SharedAssetCatalogEntry,
): NonNullable<GameAsset["source"]> => {
  const [role] = entry.roles;
  if (!role) {
    throw new Error(`Shared catalog asset ${entry.id} has no role.`);
  }

  return {
    type: "shared-warehouse",
    catalogAssetId: entry.id,
    packId: entry.packId,
    role,
    styleContract: entry.styleContract,
  };
};
