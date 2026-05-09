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
  };
  assets: GameAsset[];
  scenes: GameScene[];
  systems: GameSystem[];
};

export type GameAsset = {
  id: string;
  kind: "image";
  src: string;
  animations: GameAssetAnimation[];
};

export type GameAssetAnimation = {
  name: string;
  frames: string[];
  frameDurationMs: number;
};

export type GameScene = {
  id: string;
  name: string;
  world: {
    size: Size2;
    backgroundColor: string;
    grid?: {
      cellSize: number;
      visible: boolean;
    };
  };
  entities: GameEntity[];
};

export type GameEntityKind =
  | "player"
  | "solid"
  | "collectible"
  | "goal"
  | "hazard"
  | "decoration"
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
  interaction?: InteractionComponent;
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
};

export type SolidComponent = {
  blocksMovement: true;
};

export type CollectibleComponent = {
  value: number;
};

export type GoalComponent = {
  targetSceneId?: string;
};

export type HazardComponent = {
  effect: "restart";
};

export type InteractionComponent = {
  prompt: string;
  action: "showDialogue";
};

export type DialogueComponent = {
  lines: string[];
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
    };

export type GameDocumentIssue = {
  path: string;
  code: string;
  message: string;
};

export type GameDocumentResult =
  | {
      ok: true;
      document: GameDocument;
    }
  | {
      ok: false;
      issues: GameDocumentIssue[];
    };

export type GameDocumentOperation =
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

export type RuntimeStatus = "ready" | "playing" | "completed";

export type RuntimeEntityState = {
  id: string;
  sceneId: string;
  kind: GameEntityKind;
  position: Vector2;
  size: Size2;
  layer: number;
  active: boolean;
};

export type GameRuntimeState = {
  status: RuntimeStatus;
  sceneId: string;
  playerEntityId: string;
  entitiesById: Record<string, RuntimeEntityState>;
  collectedEntityIds: Set<string>;
  interactionTargetId: string | null;
  completed: boolean;
};

export type RuntimeInputState = {
  moveX: number;
  moveY: number;
  interact: boolean;
};

export type RuntimeStepOptions = {
  input: RuntimeInputState;
  deltaMs: number;
};
