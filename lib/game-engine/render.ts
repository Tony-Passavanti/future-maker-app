import { PLAYER_JUMP_DURATION_MS } from "./runtime";
import type {
  GameAssetAnimation,
  GameDocument,
  GameEntity,
  GameScene,
  GameSceneTerrain,
  GameRuntimeState,
  PrimitiveVisualComponent,
  Size2,
  Vector2,
} from "./types";

export type RenderFrame = {
  width: number;
  height: number;
  camera: RenderCamera;
  backgroundColor: string;
  items: RenderItem[];
};

export type RenderCamera = {
  x: number;
  y: number;
  width: number;
  height: number;
};

type CameraViewportOptions = {
  fixedFullWorld?: boolean;
};

export type RenderItem =
  | {
      type: "primitive";
      id: string;
      layer: number;
      position: Vector2;
      size: Size2;
      shape: PrimitiveVisualComponent["shape"];
      color: string;
      opacity: number;
    }
  | {
      type: "asset";
      id: string;
      layer: number;
      position: Vector2;
      size: Size2;
      assetId: string;
      src: string;
      animation?: string;
      tint?: string;
      opacity: number;
    }
  | {
      type: "text";
      id: string;
      layer: number;
      position: Vector2;
      text: string;
      color: string;
      fontSize: number;
      maxWidth: number;
      align: "left" | "center" | "right";
      anchor: { x: number; y: number };
      opacity: number;
    };

export const createRenderFrame = (
  document: GameDocument,
  runtime: GameRuntimeState,
): RenderFrame => {
  const scene = document.scenes.find(
    (candidate) => candidate.id === runtime.sceneId,
  );
  if (!scene) {
    throw new Error("Cannot render runtime state without a matching scene.");
  }

  const sceneOrder = new Map(
    scene.entities.map((entity, index) => [entity.id, index]),
  );
  const camera = createDocumentCameraViewport(document, scene, runtime);
  const terrainItems = createTerrainRenderItems(document, scene);
  const entityItems = scene.entities
    .map((entity) => createRenderItem(document, runtime, entity))
    .filter((item): item is RenderItem => Boolean(item));
  const promptItems = createPromptRenderItems(document, runtime, camera);
  const arcadePresentationItems = createArcadePresentationRenderItems(
    document,
    scene,
    runtime,
  );
  const renderItems = [
    ...terrainItems,
    ...entityItems,
    ...arcadePresentationItems,
    ...promptItems,
  ];
  const renderOrder = new Map(
    renderItems.map((item, index) => [
      item.id,
      sceneOrder.get(item.id) ?? index - terrainItems.length,
    ]),
  );

  return {
    width: camera.width,
    height: camera.height,
    camera,
    backgroundColor: scene.world.backgroundColor,
    items: renderItems.sort((first, second) => {
      if (first.layer !== second.layer) {
        return first.layer - second.layer;
      }

      return renderOrder.get(first.id)! - renderOrder.get(second.id)!;
    }),
  };
};

const createArcadePresentationRenderItems = (
  document: GameDocument,
  scene: GameScene,
  runtime: GameRuntimeState,
): RenderItem[] => {
  const effects = [
    ...(runtime.arcade?.catchEffect
      ? [
          {
            id: "arcade:presentation:catch-effect",
            effect: runtime.arcade.catchEffect,
            clampToScene: false,
          },
        ]
      : []),
    ...Object.entries(runtime.arcade?.spawners ?? {}).flatMap(
      ([entityId, spawner]) =>
        spawner.warning
          ? [
              {
                id: `arcade:presentation:warning:${entityId}`,
                effect: spawner.warning,
                clampToScene: true,
              },
            ]
          : [],
    ),
  ];

  return effects.flatMap<RenderItem>(({ id, effect, clampToScene }) => {
    const position = {
      x: clampToScene
        ? clamp(
            effect.position.x - effect.size.width / 2,
            0,
            Math.max(0, scene.world.size.width - effect.size.width),
          )
        : effect.position.x - effect.size.width / 2,
      y: clampToScene
        ? clamp(
            effect.position.y - effect.size.height / 2,
            0,
            Math.max(0, scene.world.size.height - effect.size.height),
          )
        : effect.position.y - effect.size.height / 2,
    };
    if (!effect.assetId) {
      return [
        {
          type: "primitive" as const,
          id,
          layer: 999,
          position,
          size: { ...effect.size },
          shape: "circle" as const,
          color: "#fbbf24",
          opacity: 0.8,
        },
      ];
    }
    const asset = document.assets.find(
      (candidate) => candidate.id === effect.assetId,
    );
    if (!asset) {
      return [];
    }

    const animation = asset.animations.find(
      (candidate) => candidate.frames.length > 0,
    );
    const src = animation
      ? (selectAnimationFrame(animation, effect.elapsedMs) ?? asset.src)
      : asset.src;

    return [
      {
        type: "asset" as const,
        id,
        layer: 999,
        position,
        size: { ...effect.size },
        assetId: asset.id,
        src,
        ...(animation ? { animation: animation.name } : {}),
        opacity: 1,
      },
    ];
  });
};

export const usesFixedFullWorldCamera = (document: GameDocument): boolean =>
  document.systems.some(
    (system) => system.id === "arcade-loop" && system.enabled,
  );

export const getCameraViewportSize = (
  worldSize: Size2,
  options: CameraViewportOptions = {},
): Size2 => {
  if (options.fixedFullWorld) {
    return { ...worldSize };
  }

  return {
    width: Math.min(
      worldSize.width,
      Math.max(1, Math.floor(worldSize.width / 2)),
    ),
    height: Math.min(
      worldSize.height,
      Math.max(1, Math.floor(worldSize.height / 2)),
    ),
  };
};

export const getDocumentCameraViewportSize = (
  document: GameDocument,
  scene: GameScene,
): Size2 =>
  getCameraViewportSize(scene.world.size, {
    fixedFullWorld: usesFixedFullWorldCamera(document),
  });

export const createDocumentCameraViewport = (
  document: GameDocument,
  scene: GameScene,
  runtime: GameRuntimeState,
): RenderCamera =>
  createCameraViewport(scene, runtime, {
    fixedFullWorld: usesFixedFullWorldCamera(document),
  });

export const createCameraViewport = (
  scene: GameScene,
  runtime: GameRuntimeState,
  options: CameraViewportOptions = {},
): RenderCamera => {
  const viewport = getCameraViewportSize(scene.world.size, options);
  if (options.fixedFullWorld) {
    return {
      x: 0,
      y: 0,
      width: viewport.width,
      height: viewport.height,
    };
  }

  const playerEntity = runtime.entitiesById[runtime.playerEntityId];
  const playerCenter = playerEntity
    ? {
        x: playerEntity.position.x + playerEntity.size.width / 2,
        y: playerEntity.position.y + playerEntity.size.height / 2,
      }
    : { ...runtime.player.position };

  return {
    x: clamp(
      playerCenter.x - viewport.width / 2,
      0,
      Math.max(0, scene.world.size.width - viewport.width),
    ),
    y: clamp(
      playerCenter.y - viewport.height / 2,
      0,
      Math.max(0, scene.world.size.height - viewport.height),
    ),
    width: viewport.width,
    height: viewport.height,
  };
};

const createPromptRenderItems = (
  document: GameDocument,
  runtime: GameRuntimeState,
  camera: RenderCamera,
): RenderItem[] => {
  if (!runtime.activePrompt) {
    return [];
  }

  const panelAsset = document.assets.find(
    (asset) => asset.id === "message-panel",
  );
  if (!panelAsset) {
    return [];
  }

  const panelSize = { width: 320, height: 96 };
  const panelPosition = {
    x: camera.x + camera.width / 2 - panelSize.width / 2,
    y: camera.y + camera.height - panelSize.height - 32,
  };

  return [
    {
      type: "asset",
      id: "ui:active-prompt:panel",
      layer: 1000,
      position: panelPosition,
      size: panelSize,
      assetId: panelAsset.id,
      src: panelAsset.src,
      opacity: 1,
    },
    {
      type: "text",
      id: "ui:active-prompt:text",
      layer: 1001,
      position: {
        x: panelPosition.x + panelSize.width / 2,
        y: panelPosition.y + panelSize.height / 2,
      },
      text: runtime.activePrompt,
      color: "#f8fafc",
      fontSize: 22,
      maxWidth: panelSize.width - 64,
      align: "center",
      anchor: { x: 0.5, y: 0.5 },
      opacity: 1,
    },
  ];
};

const createTerrainRenderItems = (
  document: GameDocument,
  scene: GameScene,
): RenderItem[] => {
  const terrain = scene.terrain;
  if (!terrain) {
    return [];
  }

  return terrain.rows.flatMap((row, tileY) =>
    Array.from(row).flatMap((symbol, tileX) =>
      createTerrainTileRenderItems(
        document,
        scene,
        terrain,
        symbol,
        tileX,
        tileY,
      ),
    ),
  );
};

const createTerrainTileRenderItems = (
  document: GameDocument,
  scene: GameScene,
  terrain: GameSceneTerrain,
  symbol: string,
  tileX: number,
  tileY: number,
): RenderItem[] => {
  const paletteEntry = terrain.palette[symbol];
  if (!paletteEntry) {
    return [];
  }

  const baseAssetId = selectTileAssetId(
    paletteEntry.baseAssetIds,
    tileX,
    tileY,
  );
  const baseItem = createTerrainAssetRenderItem(
    document,
    scene.id,
    terrain,
    tileX,
    tileY,
    "base",
    terrain.layer,
    baseAssetId,
  );
  const overlayAssetId = selectOverlayTileAssetId(
    terrain,
    tileX,
    tileY,
    paletteEntry.overlayAssetIds,
    paletteEntry.connectsTo,
  );
  const overlayItem = overlayAssetId
    ? createTerrainAssetRenderItem(
        document,
        scene.id,
        terrain,
        tileX,
        tileY,
        "overlay",
        terrain.layer + 1,
        overlayAssetId,
      )
    : undefined;

  return [baseItem, overlayItem].filter((item): item is RenderItem =>
    Boolean(item),
  );
};

const createTerrainAssetRenderItem = (
  document: GameDocument,
  sceneId: string,
  terrain: GameSceneTerrain,
  tileX: number,
  tileY: number,
  part: "base" | "overlay",
  layer: number,
  assetId: string | undefined,
): RenderItem | undefined => {
  if (!assetId) {
    return undefined;
  }

  const asset = document.assets.find((candidate) => candidate.id === assetId);
  if (!asset) {
    return undefined;
  }

  return {
    type: "asset",
    id: `terrain:${sceneId}:${tileX}:${tileY}:${part}`,
    layer,
    position: {
      x: tileX * terrain.tileSize,
      y: tileY * terrain.tileSize,
    },
    size: { width: terrain.tileSize, height: terrain.tileSize },
    assetId: asset.id,
    src: asset.src,
    opacity: 1,
  };
};

const selectOverlayTileAssetId = (
  terrain: GameSceneTerrain,
  tileX: number,
  tileY: number,
  overlayAssetIds: string[] | undefined,
  connectsTo: GameSceneTerrain["palette"][string]["connectsTo"],
): string | undefined => {
  if (!overlayAssetIds || overlayAssetIds.length === 0) {
    return undefined;
  }

  if (overlayAssetIds.length === 16 && connectsTo && connectsTo.length > 0) {
    return overlayAssetIds[
      getTerrainConnectionMask(terrain, tileX, tileY, connectsTo)
    ];
  }

  return selectTileAssetId(overlayAssetIds, tileX, tileY);
};

const getTerrainConnectionMask = (
  terrain: GameSceneTerrain,
  tileX: number,
  tileY: number,
  connectsTo: NonNullable<GameSceneTerrain["palette"][string]["connectsTo"]>,
) =>
  (isTerrainConnected(terrain, tileX, tileY - 1, connectsTo) ? 1 : 0) |
  (isTerrainConnected(terrain, tileX + 1, tileY, connectsTo) ? 2 : 0) |
  (isTerrainConnected(terrain, tileX, tileY + 1, connectsTo) ? 4 : 0) |
  (isTerrainConnected(terrain, tileX - 1, tileY, connectsTo) ? 8 : 0);

const isTerrainConnected = (
  terrain: GameSceneTerrain,
  tileX: number,
  tileY: number,
  connectsTo: NonNullable<GameSceneTerrain["palette"][string]["connectsTo"]>,
): boolean => {
  const row = terrain.rows[tileY];
  const symbol = row?.[tileX];
  if (!symbol) {
    return false;
  }

  const neighbor = terrain.palette[symbol];
  return neighbor ? connectsTo.includes(neighbor.terrain) : false;
};

const selectTileAssetId = (
  assetIds: string[],
  tileX: number,
  tileY: number,
): string | undefined => assetIds[getTileHash(tileX, tileY) % assetIds.length];

const getTileHash = (tileX: number, tileY: number): number =>
  Math.abs(tileX * 73_856_093 + tileY * 19_349_663);

const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

const createRenderItem = (
  document: GameDocument,
  runtime: GameRuntimeState,
  entity: GameEntity,
): RenderItem | undefined => {
  const runtimeEntity = runtime.entitiesById[entity.id];
  const visual = entity.components.visual;

  if (!runtimeEntity?.active || !visual) {
    return undefined;
  }

  const position = getRenderPosition(entity, runtime, runtimeEntity.position);

  if (visual.mode === "asset") {
    const container = entity.components.container;
    let assetId = visual.assetId;
    if (container) {
      assetId = runtime.openedInteractionIds.has(entity.id)
        ? container.openAssetId
        : container.closedAssetId;
    }
    const asset = document.assets.find((candidate) => candidate.id === assetId);
    if (!asset) {
      return undefined;
    }
    const animation = selectAssetAnimation(
      asset.animations,
      selectAnimationName(entity, runtime, visual.animation),
    );
    const src =
      (animation
        ? selectAnimationFrame(animation, runtime.player.animationElapsedMs)
        : undefined) ?? asset.src;

    return {
      type: "asset",
      id: entity.id,
      layer: runtimeEntity.layer,
      position,
      size: { ...runtimeEntity.size },
      assetId: asset.id,
      src,
      ...(animation ? { animation: animation.name } : {}),
      ...(visual.tint ? { tint: visual.tint } : {}),
      opacity: visual.opacity,
    };
  }

  return {
    type: "primitive",
    id: entity.id,
    layer: runtimeEntity.layer,
    position,
    size: { ...runtimeEntity.size },
    shape: visual.shape,
    color: visual.color,
    opacity: visual.opacity,
  };
};

const selectAnimationName = (
  entity: GameEntity,
  runtime: GameRuntimeState,
  visualAnimation: string | undefined,
): string | undefined => {
  if (entity.id !== runtime.playerEntityId) {
    return visualAnimation;
  }

  return `${runtime.player.animationState}-${runtime.player.facing}`;
};

const selectAssetAnimation = (
  animations: GameAssetAnimation[],
  animationName: string | undefined,
): GameAssetAnimation | undefined => {
  if (!animationName) {
    return undefined;
  }

  return animations.find((animation) => animation.name === animationName);
};

const selectAnimationFrame = (
  animation: GameAssetAnimation,
  elapsedMs: number,
): string | undefined => {
  const frames = animation.frames.filter((frame) => frame.trim() !== "");
  if (frames.length === 0) {
    return undefined;
  }

  const frameDurationMs = Math.max(1, animation.frameDurationMs);
  const frameIndex =
    Math.floor(Math.max(0, elapsedMs) / frameDurationMs) % frames.length;

  return frames[frameIndex];
};

const getRenderPosition = (
  entity: GameEntity,
  runtime: GameRuntimeState,
  position: Vector2,
): Vector2 => {
  if (
    entity.id !== runtime.playerEntityId ||
    runtime.player.animationState !== "jump"
  ) {
    return { ...position };
  }

  const jumpVisualHeight =
    entity.components.playerControl?.jumpVisualHeight ?? 64;
  const progress = Math.min(
    1,
    Math.max(0, runtime.player.jumpElapsedMs) / PLAYER_JUMP_DURATION_MS,
  );
  const jumpOffset = Math.sin(progress * Math.PI) * jumpVisualHeight;

  return {
    x: position.x,
    y: position.y - jumpOffset,
  };
};
