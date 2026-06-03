# Pixi JSON Game Document Contract

This document defines the first concrete document contract for the Pixi-backed
top-down game path.

The runtime source of truth is a versioned JSON document. Pixi renders that
document. Chatty and manual editor controls produce structured operations
against that document. They do not edit Pixi code, React code, imports, or
runtime source files.

## Purpose

This contract exists so implementation slices can share the same target before
code is written.

It is intentionally narrower than a universal game format. It should express
the sort of game proven by the local Pixi starter at:

```text
C:\Users\Tony Passavanti\code\pixijs\first-pixi
```

That starter proves:

- Tile-based top-down maps.
- Player movement, direction, idle/walk/crouch/jump animations.
- Foot-based collision.
- Props with collision, sorting, and foreground layers.
- Interaction prompts.
- A stateful treasure chest interaction.
- Camera bounds, spawns, exits, and debug overlays.

## Non-Negotiable Boundary

AI edits must follow this path:

```text
User request
  -> safety and consent checks
  -> model emits structured domain operations
  -> server validates and applies operations
  -> resulting document validates
  -> persisted document version is saved
  -> Pixi preview re-renders from document
```

AI edits must not:

- Write or patch Pixi source files.
- Add arbitrary TypeScript or JavaScript.
- Add raw imports.
- Edit package files.
- Create browser-executed code from a prompt.
- Bypass document validation.
- Bypass asset approval flows.

## Document Shape

The first Pixi document should use this top-level shape:

```ts
export interface PixiGameDocument {
  schemaVersion: 1;
  engine: "pixi-top-down-v1";
  id: string;
  title: string;
  metadata: GameMetadata;
  assets: AssetManifest;
  input: InputBindings;
  player: PlayerDefinition;
  scenes: SceneDefinition[];
  startSceneId: string;
  inventory: InventoryDefinition;
}
```

All IDs are stable, lowercase kebab-case strings. Template defaults should use
semantic IDs when possible, such as `player`, `forest-crossing`,
`treasure-chest-01`, `gem-01`, and `northeast-exit`.

## Implementation Naming Note

As of May 9, 2026, `feat/new-engine-v1` already contains an implementation under
`lib/game-engine` with types named `GameDocument`, `GameScene`, `GameEntity`,
and related helpers.

Those names are acceptable. This contract defines the semantic capabilities the
document must support, not a mandatory rename to `PixiGameDocument`. Future
slices should extend the existing `lib/game-engine` model unless a dedicated
rename slice is explicitly planned.

Do not create a parallel document model only to match the names in this
contract.

## Metadata

```ts
export interface GameMetadata {
  createdWithTemplateId: string;
  documentVersion: number;
  updatedAt?: string;
}
```

`documentVersion` is an application-level revision number. It is not a schema
version. It increments when a saved game document changes.

## Asset Manifest

Runtime code should not hardcode every game-specific asset import long-term.
The first implementation can still use bundled imports internally, but the
document should reference stable asset IDs.

```ts
export interface AssetManifest {
  sprites: SpriteAsset[];
  tileSets: TileSetAsset[];
  ui: UiAsset[];
}

export interface SpriteAsset {
  id: string;
  kind:
    | "player"
    | "prop"
    | "item"
    | "npc"
    | "decoration"
    | "effect";
  source: AssetSource;
  defaultAnchor: Point;
  defaultSize?: Size;
  animations?: Record<string, AnimationDefinition>;
  primitiveFallback?: PrimitiveVisual;
}

export interface TileSetAsset {
  id: string;
  tileSize: number;
  terrain: Record<string, TileAssetRef[]>;
  connections?: Record<string, TileConnectionSet>;
}

export interface UiAsset {
  id: string;
  kind: "message-panel";
  source: AssetSource;
  primitiveFallback?: PrimitiveVisual;
}

export type AssetSource =
  | { type: "bundled"; path: string }
  | { type: "storage"; publicUrl: string }
  | { type: "generated-preview"; previewId: string };
```

Rules:

- `generated-preview` assets cannot be used in a saved public document.
- Approved generated assets should be promoted to public storage before the
  document references them.
- Every asset reference in scenes must point to an asset manifest entry.
- Primitive fallback is required for early slices that render before the final
  asset pipeline exists.

## Input Bindings

```ts
export interface InputBindings {
  moveLeft: string[];
  moveRight: string[];
  moveUp: string[];
  moveDown: string[];
  action: string[];
  jump: string[];
  debug?: string[];
}
```

Default bindings should map to:

- Arrow keys for movement.
- `Enter` for interaction.
- `Space` for crouch/jump.
- `F2` for debug overlay in development builds.

## Player Definition

```ts
export interface PlayerDefinition {
  entityId: string;
  height: number;
  moveSpeed: number;
  footCollision: EllipseCollider;
  walkFrameDurationMs: number;
  jumpFrameDurationMs: number;
  jumpMoveSpeedMultiplier: number;
  jumpVisualHeight: number;
  animationAssetId: string;
}
```

Bounds:

- `moveSpeed`: 1 to 20.
- `height`: 32 to 256.
- `jumpMoveSpeedMultiplier`: 0 to 1.
- `jumpVisualHeight`: 0 to 160.
- Animation frame durations: 50 to 500 milliseconds.

These bounds are intentionally product bounds, not physics truth. They keep
Chatty edits useful without making the game unreadable.

## Scene Definition

```ts
export interface SceneDefinition {
  id: string;
  name: string;
  themeId: string;
  tileSize: number;
  widthInTiles: number;
  heightInTiles: number;
  worldSize: Size;
  cameraBounds: Rect;
  layers: SceneLayers;
  terrainRules: Record<string, TerrainRule>;
  entities: SceneEntity[];
  spawns: SpawnPoint[];
  exits: ExitTrigger[];
}
```

`themeId` is an editor semantic, not a renderer requirement. Examples:

- `day-forest`
- `night-forest`
- `crystal-cave`
- `snowy-woods`

Themes can choose tile palettes, background color, lighting tint, default prop
sets, and safe generation prompts.

## Terrain

```ts
export interface SceneLayers {
  terrain: string[];
}

export interface TerrainRule {
  terrain: string;
  walkable: boolean;
  movementMultiplier: number;
}
```

Initial terrain symbols should preserve the starter pattern:

| Symbol | Meaning | Terrain |
| --- | --- | --- |
| `G` | Grass | `grass` |
| `P` | Path | `path` |
| `S` | Spawn path | `path` |
| `E` | Exit path | `path` |
| `F` | Forest floor | `forest-floor` |
| `W` | Water | `water` |
| `B` | Bridge | `bridge` |
| `X` | Blocked boundary | `blocked` |

Rules:

- Terrain rows must all have the same length.
- Row count must equal `heightInTiles`.
- Row length must equal `widthInTiles`.
- `worldSize.width = widthInTiles * tileSize`.
- `worldSize.height = heightInTiles * tileSize`.
- `water` and `blocked` are non-walkable by default.
- `bridge` is walkable even when visually crossing water.

## Entities

```ts
export interface SceneEntity {
  id: string;
  kind:
    | "player"
    | "solid"
    | "decoration"
    | "item"
    | "container"
    | "npc"
    | "goal"
    | "hazard";
  transform: TransformComponent;
  visual: VisualComponent;
  collider?: ColliderComponent;
  interaction?: InteractionComponent;
  inventoryPickup?: InventoryPickupComponent;
  container?: ContainerComponent;
  dialogue?: DialogueComponent;
  solid?: SolidComponent;
}
```

### Transform

```ts
export interface TransformComponent {
  position: Point;
  size?: Size;
  anchor: Point;
  layer: "ground" | "lower-prop" | "sortable" | "foreground";
  zIndexMode?: "fixed" | "y-sort";
}
```

Rules:

- Positions are world pixels.
- Anchor values are normalized from 0 to 1.
- Sortable props and actors should use `zIndexMode: "y-sort"`.
- Foreground-only visuals should not define blocking collision unless paired
  with a separate base entity.

### Visual

```ts
export type VisualComponent =
  | {
      mode: "asset";
      assetId: string;
      animation?: string;
      frame?: number;
      tint?: string;
      opacity?: number;
    }
  | {
      mode: "primitive";
      primitive: PrimitiveVisual;
    };
```

Rules:

- `assetId` must exist in the document asset manifest.
- `animation`, if present, must exist on the asset.
- `tint` must be a hex color.
- `opacity` defaults to 1 and must be between 0 and 1.

### Collision

```ts
export type ColliderComponent =
  | RectCollider
  | CircleCollider
  | EllipseCollider;

export interface RectCollider {
  type: "rect";
  offset?: Point;
  size: Size;
  isTrigger: boolean;
}

export interface CircleCollider {
  type: "circle";
  offset?: Point;
  radius: number;
  isTrigger: boolean;
}

export interface EllipseCollider {
  type: "ellipse";
  offset?: Point;
  size: Size;
  isTrigger: boolean;
}
```

Rules:

- Solid colliders block movement.
- Trigger colliders detect interactions, exits, collectibles, and hazards.
- Tall props should collide at their base, not their full painted silhouette.
- Player movement uses the player foot ellipse.

### Interactions

```ts
export interface InteractionComponent {
  id: string;
  prompt: string;
  radius: number;
  action:
    | { type: "open-container"; containerId: string }
    | { type: "collect-item"; itemId: string }
    | { type: "show-dialogue"; dialogueId: string }
    | { type: "transition-scene"; exitId: string };
}
```

Rules:

- Interaction IDs are globally unique in the document.
- Prompt text length is bounded to 80 characters.
- Runtime state stores completed/opened interactions separately from static
  document data.

### Containers And Items

```ts
export interface ContainerComponent {
  closedAssetId: string;
  openAssetId: string;
  rewardItemIds: string[];
  openedInteractionId: string;
}

export interface InventoryPickupComponent {
  itemId: string;
}

export interface InventoryDefinition {
  items: InventoryItemDefinition[];
}

export interface InventoryItemDefinition {
  id: string;
  name: string;
  assetId: string;
  description?: string;
}
```

Treasure chest behavior:

- A closed chest is a `container` entity.
- The chest visual starts with `closedAssetId`.
- When opened, runtime state records `openedInteractionId`.
- The renderer swaps to `openAssetId`.
- Inventory pickup behavior:
  - A pickup uses `interaction.action = collectItem`.
  - The pickup's `itemId` must reference `inventory.items`.
  - Collecting it updates transient runtime inventory and hides that pickup for
    the current play session.
- Reward item IDs are added to runtime inventory state.
- Static map data is not mutated by opening the chest.

## Scene Transitions

```ts
export interface SpawnPoint {
  id: string;
  position: Point;
  facing: Direction;
}

export interface ExitTrigger {
  id: string;
  position: Point;
  size: Size;
  targetSceneId?: string;
  targetSpawnId?: string;
  facingAfterTransition?: Direction;
}
```

Rules:

- `startSceneId` must exist.
- Every scene must have at least one spawn.
- Exit targets, when set, must reference existing scenes and spawns.
- A scene can have an exit without a target during early slices, but the debug
  overlay must expose it.

## Operation Envelope

All manual and Chatty edits should use the same operation envelope.

```ts
export interface PixiGameOperationEnvelope {
  schemaVersion: 1;
  operations: PixiGameOperation[];
}
```

The server applies operations in order to a normalized document. If any
operation fails, the full edit fails and the source document remains unchanged.

Every operation application returns:

```ts
type OperationResult =
  | { ok: true; document: PixiGameDocument; summary: string[] }
  | { ok: false; issues: ValidationIssue[] };
```

## Domain Operation Catalog

### Player Feel

```ts
{ type: "set-player-move-speed"; speed: number }
{ type: "set-player-jump-height"; jumpVisualHeight: number }
```

Supported request examples:

- "Make the character move faster."
- "Slow the character down."
- "Make the character jump higher."
- "Make the jump smaller."

### Entity Placement

```ts
{
  type: "add-prop";
  sceneId: string;
  entityId: string;
  kind: "decoration" | "solid";
  assetId: string;
  position: Point;
}

{
  type: "move-entity";
  sceneId: string;
  entityId: string;
  position: Point;
}
```

Supported request examples:

- "Add a mushroom near the bridge."
- "Move the signpost closer to the path."

### Containers And Rewards

```ts
{
  type: "add-container";
  sceneId: string;
  entityId: string;
  closedAssetId: string;
  openAssetId: string;
  position: Point;
  prompt: string;
  rewardItemIds: string[];
}

{
  type: "add-inventory-item";
  itemId: string;
  name: string;
  assetId: string;
  description?: string;
}

{
  type: "add-inventory-pickup";
  sceneId: string;
  entityId: string;
  itemId: string;
  position: Point;
  prompt: string;
}

{
  type: "set-goal-required-item";
  sceneId: string;
  entityId: string;
  requiredItemId: string;
  lockedPrompt: string;
  successPrompt?: string;
}
```

Supported request example:

- "Add a treasure chest to the game that has a gem inside."
- "Add a key near the start and make the gate require it."

Expected operation set:

```ts
{
  schemaVersion: 1,
  operations: [
    {
      type: "add-inventory-item",
      itemId: "gem-01",
      name: "Gem",
      assetId: "gem-01"
    },
    {
      type: "add-container",
      sceneId: "forest-crossing",
      entityId: "treasure-chest-01",
      closedAssetId: "treasure-chest-closed-01",
      openAssetId: "treasure-chest-open-01",
      position: { x: 416, y: 992 },
      prompt: "Press Enter to Open",
      rewardItemIds: ["gem-01"]
    }
  ]
}
```

A key-door item gate uses the same envelope ordering so the required inventory
item and pickup exist before the goal is locked:

```ts
{
  schemaVersion: 1,
  operations: [
    {
      type: "add-inventory-item",
      itemId: "moon-key",
      name: "Moon Key",
      assetId: "gem-01"
    },
    {
      type: "add-inventory-pickup",
      sceneId: "forest-crossing",
      entityId: "moon-key-pickup",
      itemId: "moon-key",
      position: { x: 96, y: 1056 },
      prompt: "Pick up Moon Key"
    },
    {
      type: "set-goal-required-item",
      sceneId: "forest-crossing",
      entityId: "northeast-exit",
      requiredItemId: "moon-key",
      lockedPrompt: "The gate needs the Moon Key."
    }
  ]
}
```

### Scene Creation

```ts
{
  type: "add-scene-from-template";
  sceneId: string;
  name: string;
  themeId: string;
  sourceSceneId?: string;
}

{
  type: "connect-scenes";
  fromSceneId: string;
  exitId: string;
  toSceneId: string;
  targetSpawnId: string;
}
```

Supported request example:

- "Add a new level that looks like a night time forest."

Expected operation set:

```ts
{
  schemaVersion: 1,
  operations: [
    {
      type: "add-scene-from-template",
      sceneId: "night-forest",
      name: "Night Forest",
      themeId: "night-forest",
      sourceSceneId: "forest-crossing"
    },
    {
      type: "connect-scenes",
      fromSceneId: "forest-crossing",
      exitId: "northeast-exit",
      toSceneId: "night-forest",
      targetSpawnId: "player-start"
    }
  ]
}
```

### Theme And Atmosphere

```ts
{
  type: "set-scene-theme";
  sceneId: string;
  themeId: string;
}

{
  type: "set-scene-lighting";
  sceneId: string;
  tint: string;
  backgroundColor: string;
}
```

Supported request examples:

- "Make this forest nighttime."
- "Make the cave glow purple."

## Chatty Tool Schema Guidance

The model-facing tool schema should expose domain operations, not low-level
patches. The server should compile or validate those operations into the
document operation layer.

The schema should:

- Use `additionalProperties: false`.
- Cap operation count per response.
- Use explicit enums for operation types.
- Use numeric bounds from this document.
- Require scene/entity/asset IDs where the request targets existing objects.
- Allow the server to choose safe default placement when the user did not name
  a coordinate.

The schema should not:

- Accept arbitrary JSON Patch paths from the model.
- Accept code.
- Accept URLs for executable content.
- Accept unapproved generated asset references.

## Placement Policy

When Chatty adds an object and the user does not specify coordinates, the
server should use deterministic safe placement helpers.

Safe placement should account for:

- The active scene.
- Player spawn position.
- The main path or route to exit.
- Non-walkable terrain.
- Existing solid collisions.
- A minimum spacing from other interactables.

Initial safe defaults:

- Chests near the starting route but not on the only route.
- Decorations near paths or scene edges.
- Rewards inside containers unless specifically requested as visible pickups.
- New exits near an existing edge tile.

## Validation Rules

Validation should return issues instead of throwing.

Each issue contains:

```ts
export interface ValidationIssue {
  path: string;
  code: string;
  message: string;
}
```

Required validations:

- Valid top-level schema version and engine.
- Unique document, scene, entity, asset, interaction, item, spawn, and exit IDs.
- Existing `startSceneId`.
- Existing scene references in operations and exits.
- Existing asset references in visuals, player animation, items, and containers.
- Terrain row dimensions match scene dimensions.
- World size matches tile size and grid size.
- Camera bounds fit inside world size.
- Player entity exists in start scene.
- Player animation asset exists.
- Player movement and jump values stay within product bounds.
- Colliders have positive dimensions.
- Interaction radius is positive and bounded.
- Prompt text is non-empty and bounded.
- Container rewards reference known inventory item definitions.
- Inventory pickups reference known inventory item definitions and use trigger
  colliders.
- Goals that require inventory items reference known inventory item definitions
  and have a same-scene pickup or container reward source for that item.
- Open/closed container assets exist and are prop or item compatible.
- Night/theme IDs are known by the template/theme registry.

## Runtime State

Runtime state is separate from the document:

```ts
export interface PixiRuntimeState {
  sceneId: string;
  player: {
    position: Point;
    facing: Direction;
    animationState: "idle" | "walk" | "crouch" | "jump";
    jumpElapsedMs: number;
  };
  openedInteractions: string[];
  collectedItemIds: string[];
  activePrompt?: string;
}
```

Rules:

- Opening a chest changes runtime state, not static scene data.
- Collecting an inventory pickup changes runtime state, hides the pickup for
  that play session, and does not mutate the saved game document.
- Reaching a locked goal without its required item shows the document-defined
  locked prompt and leaves the run incomplete.
- Saving progress can later persist runtime state separately from the authored
  game document.
- Editor document saves should not include transient player position unless a
  future slice explicitly adds authored spawn editing.

## Starter Mapping

The local Pixi starter maps into this contract as follows:

| Starter file | Document concept |
| --- | --- |
| `src/config/gameConfig.ts` | `player`, renderer settings |
| `src/map/forestSliceMap.ts` | first `SceneDefinition` |
| `src/map/mapTypes.ts` | first type source for scene/entity concepts |
| `src/map/terrain.ts` | `terrainRules` |
| `src/assets/assetUrls.ts` | initial bundled `AssetManifest` |
| `src/scenes/GameScene.ts` | future runtime orchestration |
| `src/map/GameMap.ts` | future Pixi renderer map adapter |
| `src/entities/Player.ts` | future player renderer/runtime adapter |
| `src/ui/GameMessagePanel.ts` | UI asset plus runtime prompt renderer |

## Minimum Acceptance Examples

These requests must succeed before the first Pixi JSON path is considered
feature-complete:

- "Make the character jump higher."
- "Make the character move faster."
- "Add a treasure chest to the game that has a gem inside."
- "Add a new level that looks like a night time forest."

These requests should produce friendly unsupported responses in the first pass:

- "Write custom code for the chest."
- "Let me paste JavaScript into the game."
- "Import a random package."
- "Make a 3D multiplayer shooter."
