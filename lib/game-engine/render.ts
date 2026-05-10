import { PLAYER_JUMP_DURATION_MS } from "./runtime";
import type {
  GameDocument,
  GameEntity,
  GameRuntimeState,
  PrimitiveVisualComponent,
  Size2,
  Vector2,
} from "./types";

export type RenderFrame = {
  width: number;
  height: number;
  backgroundColor: string;
  items: RenderItem[];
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

  return {
    width: scene.world.size.width,
    height: scene.world.size.height,
    backgroundColor: scene.world.backgroundColor,
    items: scene.entities
      .map((entity) => createRenderItem(document, runtime, entity))
      .filter((item): item is RenderItem => Boolean(item))
      .sort((first, second) => {
        if (first.layer !== second.layer) {
          return first.layer - second.layer;
        }

        return sceneOrder.get(first.id)! - sceneOrder.get(second.id)!;
      }),
  };
};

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
    const asset = document.assets.find(
      (candidate) => candidate.id === assetId,
    );
    if (!asset) {
      return undefined;
    }

    return {
      type: "asset",
      id: entity.id,
      layer: runtimeEntity.layer,
      position,
      size: { ...runtimeEntity.size },
      assetId: asset.id,
      src: asset.src,
      ...(visual.animation ? { animation: visual.animation } : {}),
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
