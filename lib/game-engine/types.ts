export type GameDocumentSchemaVersion = "game-document-v1";
export type GameDocumentEngine = "pixi-top-down-v1";

export type Vector2 = {
  x: number;
  y: number;
};

export type Size2 = {
  width: number;
  height: number;
};

export type GameDocument = {
  schemaVersion: GameDocumentSchemaVersion;
  engine: GameDocumentEngine;
  engineVersion: string;
  id: string;
  title: string;
  startSceneId: string;
  metadata: {
    createdBy: "system" | "user";
    template: string;
    documentVersion: number;
  };
  assets: GameAsset[];
  scenes: GameScene[];
  systems: GameSystem[];
  inventory: InventoryDefinition;
};

export type GameAsset = {
  id: string;
  kind: "image";
  src: string;
  animations: GameAssetAnimation[];
  source?: GameAssetSource;
};

export type GameAssetSource = {
  type: "bundled" | "shared-warehouse" | "project-generated";
  storageBucket?: "game-assets";
  role?: GameAssetSourceRole;
  catalogAssetId?: string;
  packId?: string;
  styleContract?: "pixi-top-down-adventure-v1" | "pixi-overhead-arcade-v1";
};

export type GameAssetSourceRole =
  | "player-character"
  | "arcade-player-object"
  | "npc"
  | "prop"
  | "container"
  | "item"
  | "collectible"
  | "hazard"
  | "terrain-tile"
  | "tileset"
  | "background"
  | "projectile"
  | "effect"
  | "ui-icon"
  | "ui-panel";

export type GameAssetAnimation = {
  name: string;
  frames: string[];
  frameDurationMs: number;
};

export type GameScene = {
  id: string;
  name: string;
  themeId: string;
  world: {
    size: Size2;
    backgroundColor: string;
    grid?: {
      cellSize: number;
      visible: boolean;
    };
  };
  terrain?: GameSceneTerrain;
  entities: GameEntity[];
  spawns: SpawnPoint[];
  exits: ExitTrigger[];
};

export type TerrainKind =
  | "grass"
  | "path"
  | "forestFloor"
  | "water"
  | "bridge"
  | "blocked";

export type GameSceneTerrain = {
  tileSize: number;
  layer: number;
  rows: string[];
  palette: Record<string, TerrainPaletteEntry>;
};

export type TerrainPaletteEntry = {
  terrain: TerrainKind;
  walkable: boolean;
  baseAssetIds: string[];
  overlayAssetIds?: string[];
  connectsTo?: TerrainKind[];
};

export type GameEntityKind =
  | "player"
  | "solid"
  | "collectible"
  | "goal"
  | "hazard"
  | "decoration"
  | "container"
  | "item"
  | "npc";

export type GameEntity = {
  id: string;
  name: string;
  kind: GameEntityKind;
  components: EntityComponents;
};

export type EntityComponents = {
  transform?: TransformComponent;
  visual?: VisualComponent;
  collider?: ColliderComponent;
  playerControl?: PlayerControlComponent;
  solid?: SolidComponent;
  collectible?: CollectibleComponent;
  goal?: GoalComponent;
  hazard?: HazardComponent;
  arcadeObject?: ArcadeObjectComponent;
  fallingMotion?: FallingMotionComponent;
  spawner?: SpawnerComponent;
  projectileMotion?: ProjectileMotionComponent;
  patrolMotion?: PatrolMotionComponent;
  checkpoint?: CheckpointComponent;
  interaction?: InteractionComponent;
  container?: ContainerComponent;
  inventoryPickup?: InventoryPickupComponent;
  dialogue?: DialogueComponent;
};

export type TransformComponent = {
  position: Vector2;
  size: Size2;
  rotation?: number;
  layer: number;
};

export type VisualComponent = PrimitiveVisualComponent | AssetVisualComponent;

export type PrimitiveVisualComponent = {
  mode: "primitive";
  shape: "rectangle" | "circle";
  color: string;
  opacity: number;
};

export type AssetVisualComponent = {
  mode: "asset";
  assetId: string;
  animation?: string;
  tint?: string;
  opacity: number;
};

export type ColliderComponent =
  | {
      shape: "rectangle";
      size?: Size2;
      offset: Vector2;
      isTrigger: boolean;
    }
  | {
      shape: "circle";
      radius?: number;
      offset: Vector2;
      isTrigger: boolean;
    };

export type PlayerControlComponent = {
  speed: number;
  jumpVisualHeight?: number;
};

export type SolidComponent = {
  blocksMovement: true;
};

export type CollectibleComponent = {
  value: number;
};

export type GoalComponent = {
  targetSceneId?: string;
  targetSpawnId?: string;
  requiredItemId?: string;
  lockedPrompt?: string;
  successPrompt?: string;
};

export type HazardComponent = {
  effect: "restart" | "lose-life";
};

export type ArcadeObjectComponent = {
  role: "catch" | "avoid";
  scoreDelta: number;
  lifeDelta: number;
  resetOnContact: boolean;
};

export type FallingMotionComponent = {
  speedY: number;
  resetY: number;
  bottomY: number;
  laneX: number;
};

export type HazardEntryEdge = "top" | "left" | "right";

export type HazardExitEdge = "bottom" | "left" | "right";

export type HazardMotionProfile =
  | "straight"
  | "diagonal"
  | "weave"
  | "horizontal-sweep";

export type ArcadeHazardType = {
  id: string;
  label: string;
  baseSpeed: number;
  speedVariation: number;
  spawnWeight: number;
  allowedEntries: HazardEntryEdge[];
  motionProfiles: HazardMotionProfile[];
};

export type ArcadeHazardPoolMember = {
  entityId: string;
  hazardTypeId: string;
};

export type ArcadeHazardTypeTuning = {
  speedMultiplier?: number;
  spawnWeight?: number;
  motionProfiles?: HazardMotionProfile[];
};

export type ArcadeHazardMovementVariety = "straight-only" | "mixed" | "varied";

export type ArcadeHazardConfiguration = {
  seed: string;
  poolCapacity: number;
  types: ArcadeHazardType[];
  pool: ArcadeHazardPoolMember[];
  tuning?: {
    maxConcurrent?: number;
    frequencyMultiplier?: number;
    globalSpeedMultiplier?: number;
    movementVariety?: ArcadeHazardMovementVariety;
    types?: Record<string, ArcadeHazardTypeTuning>;
  };
};

export type SpawnerComponent = {
  seed: string;
  intervalMs: number;
  maxActive: number;
  lanes: number[];
  objectRole: "catch" | "avoid";
  allowedEntries?: HazardEntryEdge[];
  motionProfiles?: HazardMotionProfile[];
  weaveAmplitude?: number;
  weaveFrequency?: number;
};

export type ProjectileMotionComponent = {
  speedY: number;
  cooldownMs: number;
  spawnOffset: Vector2;
  maxActive: number;
  targetRole: "catch" | "avoid";
};

export type PatrolMotionComponent = {
  axis: "horizontal" | "vertical";
  speed: number;
  min: number;
  max: number;
};

export type CheckpointComponent = {
  checkpointId: string;
  spawnId: string;
};

export type InteractionComponent = {
  prompt: string;
  action: "showDialogue" | "openContainer" | "collectItem";
};

export type ContainerComponent = {
  closedAssetId: string;
  openAssetId: string;
  rewardItemIds: string[];
};

export type InventoryPickupComponent = {
  itemId: string;
};

export type DialogueComponent = {
  lines: string[];
};

export type InventoryDefinition = {
  items: InventoryItemDefinition[];
};

export type InventoryItemDefinition = {
  id: string;
  name: string;
  assetId: string;
  description?: string;
};

export type Direction =
  | "up"
  | "down"
  | "left"
  | "right"
  | "up-left"
  | "up-right"
  | "down-left"
  | "down-right";

export type SpawnPoint = {
  id: string;
  position: Vector2;
  facing: Direction;
};

export type ExitTrigger = {
  id: string;
  position: Vector2;
  size: Size2;
  targetSceneId?: string;
  targetSpawnId?: string;
  facingAfterTransition?: Direction;
};

export type GameSystem =
  | {
      id: "top-down-movement";
      enabled: boolean;
    }
  | {
      id: "collection";
      enabled: boolean;
    }
  | {
      id: "interaction";
      enabled: boolean;
    }
  | {
      id: "goal";
      enabled: boolean;
    }
  | {
      id: "arcade-loop";
      enabled: boolean;
      mode: "catch-avoid" | "dodge-collect" | "soft-shooter" | "maze-dot";
      score: {
        start: number;
        min: number;
        max: number;
        winScore?: number;
      };
      lives: {
        start: number;
        min: number;
        max: number;
      };
      retry: {
        enabled: true;
      };
      timer?: {
        durationMs: number;
        endBehavior: "complete" | "game-over";
        warningMs?: number;
      };
      difficulty?: {
        preset: ArcadeDifficultyPreset;
        speedMultiplier: number;
        spawnRateMultiplier: number;
      };
      checkpoints?: {
        enabled: boolean;
      };
      hazards?: ArcadeHazardConfiguration;
      presentation?: ArcadePresentation;
    };

export type ArcadePresentation = {
  catchEffectAssetId?: string;
  hazardWarningAssetId?: string;
  scoreIconAssetId?: string;
  livesIconAssetId?: string;
  timerIconAssetId?: string;
};

export type ArcadeDifficultyPreset =
  | "very-easy"
  | "easy"
  | "normal"
  | "hard"
  | "very-hard";

export type GameDocumentIssue = {
  path: string;
  code: string;
  message: string;
};

export type GameDocumentResult =
  | {
      ok: true;
      document: GameDocument;
      summary?: string[];
      changed?: false;
      operationChanges?: boolean[];
      authoritativeSummary?: true;
    }
  | {
      ok: false;
      issues: GameDocumentIssue[];
    };

export type GameDocumentOperationEnvelope = {
  schemaVersion: 1;
  operations: GameDocumentOperation[];
};

export type GameDocumentOperation =
  | {
      type: "set-player-move-speed";
      entityId?: string;
      speed: number;
    }
  | {
      type: "set-player-jump-height";
      entityId?: string;
      jumpVisualHeight: number;
    }
  | {
      type: "set-arcade-lives";
      lives: number;
    }
  | {
      type: "set-arcade-presentation";
      presentation: ArcadePresentation;
    }
  | {
      type: "set-arcade-timer";
      durationSeconds: number;
      endBehavior: "complete" | "game-over";
    }
  | {
      type: "set-arcade-difficulty";
      preset: ArcadeDifficultyPreset;
    }
  | {
      type: "change-arcade-difficulty";
      direction: "harder" | "easier";
    }
  | {
      type: "set-arcade-hazard-concurrency";
      maxConcurrent: number;
    }
  | {
      type: "change-arcade-hazard-concurrency";
      direction: "increase" | "decrease";
    }
  | {
      type: "set-arcade-hazard-frequency";
      frequencyMultiplier: number;
    }
  | {
      type: "change-arcade-hazard-frequency";
      direction: "increase" | "decrease";
    }
  | {
      type: "set-arcade-hazard-global-speed";
      speedMultiplier: number;
    }
  | {
      type: "change-arcade-hazard-global-speed";
      direction: "increase" | "decrease";
    }
  | {
      type: "set-arcade-hazard-type-speed";
      hazardTypeId: string;
      speedMultiplier: number;
    }
  | {
      type: "change-arcade-hazard-type-speed";
      hazardTypeId: string;
      direction: "increase" | "decrease";
    }
  | {
      type: "set-arcade-hazard-movement-variety";
      movementVariety: ArcadeHazardMovementVariety;
    }
  | {
      type: "set-arcade-hazard-type-motion";
      hazardTypeId: string;
      motionProfiles: HazardMotionProfile[];
    }
  | {
      type: "increase-arcade-hazard-type-abundance";
      hazardTypeId: string;
    }
  | {
      type: "set-arcade-spawn-rate";
      spawnRateMultiplier: number;
    }
  | {
      type: "add-arcade-checkpoint";
      sceneId: string;
      checkpointId: string;
      spawnId: string;
      position: Vector2;
      size: Size2;
    }
  | {
      type: "add-inventory-item";
      itemId: string;
      name: string;
      assetId: string;
      description?: string;
    }
  | {
      type: "add-container";
      sceneId: string;
      entityId: string;
      closedAssetId: string;
      openAssetId: string;
      position: Vector2;
      prompt: string;
      rewardItemIds: string[];
    }
  | {
      type: "add-inventory-pickup";
      sceneId: string;
      entityId: string;
      itemId: string;
      position: Vector2;
      prompt: string;
    }
  | {
      type: "copy-shared-catalog-asset";
      catalogEntryId: string;
    }
  | {
      type: "add-asset-decoration";
      sceneId: string;
      entityId: string;
      assetId: string;
      name: string;
      position: Vector2;
      size: Size2;
    }
  | {
      type: "set-goal-required-item";
      sceneId: string;
      entityId: string;
      requiredItemId: string;
      lockedPrompt: string;
      successPrompt?: string;
      visualAssetId?: string;
    }
  | {
      type: "repair-missing-key-for-goal";
      sceneId: string;
      entityId: string;
      requiredItemId?: string;
      lockedPrompt?: string;
      successPrompt?: string;
      visualAssetId?: string;
      pickupEntityId?: string;
      position?: Vector2;
      prompt?: string;
      itemName?: string;
      assetId?: string;
    }
  | {
      type: "set-dialogue-lines";
      sceneId: string;
      entityId: string;
      lines: string[];
    }
  | {
      type: "add-scene-from-template";
      sceneId: string;
      name: string;
      themeId: string;
      sourceSceneId?: string;
    }
  | {
      type: "connect-scenes";
      fromSceneId: string;
      exitId: string;
      toSceneId: string;
      targetSpawnId: string;
    }
  | {
      type: "set-scene-theme";
      sceneId: string;
      themeId: string;
    }
  | {
      type: "move-entity";
      sceneId: string;
      entityId: string;
      position: Vector2;
    }
  | {
      type: "renameGame";
      title: string;
    }
  | {
      type: "renameScene";
      sceneId: string;
      name: string;
    }
  | {
      type: "renameEntity";
      entityId: string;
      name: string;
    }
  | {
      type: "moveEntity";
      entityId: string;
      position: Vector2;
    }
  | {
      type: "changeEntityColor";
      entityId: string;
      color: string;
    }
  | {
      type: "changeEntityAsset";
      entityId: string;
      assetId: string;
      animation?: string;
      tint?: string;
      opacity?: number;
    }
  | {
      type: "changePlayerSpeed";
      entityId?: string;
      speed: number;
    }
  | {
      type: "changeWorldBackground";
      sceneId: string;
      backgroundColor: string;
    };

export type RuntimeStatus = "ready" | "playing" | "completed" | "game-over";

export type RuntimeEntityState = {
  id: string;
  sceneId: string;
  kind: GameEntityKind;
  position: Vector2;
  size: Size2;
  layer: number;
  active: boolean;
};

export type RuntimePlayerState = {
  position: Vector2;
  facing: Direction;
  animationState: "idle" | "walk" | "crouch" | "jump";
  animationElapsedMs: number;
  jumpElapsedMs: number;
};

export type GameRuntimeState = {
  status: RuntimeStatus;
  sceneId: string;
  playerEntityId: string;
  player: RuntimePlayerState;
  entitiesById: Record<string, RuntimeEntityState>;
  collectedEntityIds: Set<string>;
  collectedItemIds: Set<string>;
  openedInteractionIds: Set<string>;
  interactionTargetId: string | null;
  activeDialogueTargetId: string | null;
  activePrompt: string | null;
  completed: boolean;
  arcade?: {
    score: number;
    lives: number;
    retryCount: number;
    hazardScheduleSequence?: number;
    hazardSpawnRateMultiplier?: number;
    timerMsRemaining?: number;
    hitProtectionMsRemaining?: number;
    spawners?: Record<
      string,
      {
        elapsedMs: number;
        sequence: number;
        warning?: RuntimeArcadeSpawnWarning;
        activeMotion?: RuntimeArcadeHazardMotion;
      }
    >;
    projectiles?: Record<
      string,
      {
        cooldownMsRemaining: number;
      }
    >;
    patrols?: Record<
      string,
      {
        direction: 1 | -1;
      }
    >;
    activeCheckpoint?: {
      checkpointId: string;
      sceneId: string;
      spawnId: string;
    };
    catchEffect?: RuntimeArcadePresentationEffect;
  };
};

export type RuntimeArcadePresentationEffect = {
  assetId: string;
  position: Vector2;
  size: Size2;
  elapsedMs: number;
  durationMs: number;
};

export type RuntimeArcadeSpawnWarning = Omit<
  RuntimeArcadePresentationEffect,
  "assetId"
> & {
  assetId?: string;
  entryEdge: HazardEntryEdge;
  profile: HazardMotionProfile;
  startPosition: Vector2;
  velocity: Vector2;
  exitEdge: HazardExitEdge;
  weavePhase: number;
  weaveAmplitude: number;
  weaveFrequency: number;
};

export type RuntimeArcadeHazardMotion = {
  entryEdge: HazardEntryEdge;
  profile: HazardMotionProfile;
  startPosition: Vector2;
  velocity: Vector2;
  exitEdge: HazardExitEdge;
  elapsedMs: number;
  hasEnteredWorld: boolean;
  weavePhase: number;
  weaveAmplitude: number;
  weaveFrequency: number;
};

export type RuntimeInputState = {
  moveX: number;
  moveY: number;
  interact: boolean;
  jump?: boolean;
  retry?: boolean;
  fire?: boolean;
};

export type RuntimeStepOptions = {
  input: RuntimeInputState;
  deltaMs: number;
};
