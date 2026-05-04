import { boundsOverlap, getEntityBounds } from "./collision";
import type {
  GameDocument,
  GameEntity,
  GameRuntimeState,
  RuntimeStepOptions,
  RuntimeEntityState,
  Vector2,
} from "./types";

export const createRuntimeState = (
  document: GameDocument,
): GameRuntimeState => {
  const startScene = document.scenes.find(
    (scene) => scene.id === document.startSceneId,
  );

  if (!startScene) {
    throw new Error("Cannot create runtime state without a valid start scene.");
  }

  const player = startScene.entities.find((entity) => entity.kind === "player");
  if (!player) {
    throw new Error("Cannot create runtime state without a player entity.");
  }

  return {
    status: "ready",
    sceneId: startScene.id,
    playerEntityId: player.id,
    entitiesById: Object.fromEntries(
      startScene.entities.map((entity) => [
        entity.id,
        createRuntimeEntityState(startScene.id, entity),
      ]),
    ),
    collectedEntityIds: new Set<string>(),
    interactionTargetId: null,
    completed: false,
  };
};

const createRuntimeEntityState = (
  sceneId: string,
  entity: GameEntity,
): RuntimeEntityState => {
  const transform = entity.components.transform;
  if (!transform) {
    throw new Error(`Cannot initialize entity ${entity.id} without transform.`);
  }

  return {
    id: entity.id,
    sceneId,
    kind: entity.kind,
    position: { ...transform.position },
    size: { ...transform.size },
    layer: transform.layer,
    active: true,
  };
};

export const stepRuntime = (
  document: GameDocument,
  runtime: GameRuntimeState,
  options: RuntimeStepOptions,
): GameRuntimeState => {
  const nextRuntime = cloneRuntimeState(runtime);
  const scene = document.scenes.find(
    (candidate) => candidate.id === runtime.sceneId,
  );
  const playerDocumentEntity = scene?.entities.find(
    (entity) => entity.id === runtime.playerEntityId,
  );

  if (!scene || !playerDocumentEntity?.components.playerControl) {
    return nextRuntime;
  }

  const playerRuntimeEntity = nextRuntime.entitiesById[runtime.playerEntityId];
  if (!playerRuntimeEntity) {
    return nextRuntime;
  }

  if (runtime.completed || runtime.status === "completed") {
    return nextRuntime;
  }

  nextRuntime.status = "playing";

  const deltaSeconds = Math.max(0, Math.min(options.deltaMs, 100)) / 1000;
  const movement = normalizeMovement(options.input.moveX, options.input.moveY);
  const distance =
    playerDocumentEntity.components.playerControl.speed * deltaSeconds;
  const maxStepDistance =
    Math.min(playerRuntimeEntity.size.width, playerRuntimeEntity.size.height) /
    2;
  const stepCount = Math.max(1, Math.ceil(distance / maxStepDistance));
  const stepDelta = {
    x: (movement.x * distance) / stepCount,
    y: (movement.y * distance) / stepCount,
  };

  for (let stepIndex = 0; stepIndex < stepCount; stepIndex += 1) {
    const targetPosition = {
      x: playerRuntimeEntity.position.x + stepDelta.x,
      y: playerRuntimeEntity.position.y + stepDelta.y,
    };

    const candidateRuntimeEntity = {
      ...playerRuntimeEntity,
      position: targetPosition,
    };

    if (
      collidesWithSolid(scene.entities, nextRuntime, candidateRuntimeEntity)
    ) {
      break;
    }

    playerRuntimeEntity.position = targetPosition;
  }

  processTriggers(scene.entities, nextRuntime, playerRuntimeEntity);

  return nextRuntime;
};

const collidesWithSolid = (
  entities: GameEntity[],
  runtime: GameRuntimeState,
  candidatePlayer: RuntimeEntityState,
): boolean => {
  const playerDocumentEntity = entities.find(
    (entity) => entity.id === candidatePlayer.id,
  );

  if (!playerDocumentEntity) {
    return false;
  }

  const playerBounds = getEntityBounds(candidatePlayer, playerDocumentEntity);

  return entities.some((entity) => {
    const runtimeEntity = runtime.entitiesById[entity.id];

    if (
      !runtimeEntity ||
      !runtimeEntity.active ||
      entity.id === candidatePlayer.id ||
      !entity.components.solid ||
      entity.components.collider?.isTrigger
    ) {
      return false;
    }

    return boundsOverlap(playerBounds, getEntityBounds(runtimeEntity, entity));
  });
};

const normalizeMovement = (x: number, y: number): Vector2 => {
  const length = Math.hypot(x, y);
  if (length === 0) {
    return { x: 0, y: 0 };
  }

  return {
    x: x / length,
    y: y / length,
  };
};

const processTriggers = (
  entities: GameEntity[],
  runtime: GameRuntimeState,
  playerRuntimeEntity: RuntimeEntityState,
) => {
  const playerDocumentEntity = entities.find(
    (entity) => entity.id === playerRuntimeEntity.id,
  );
  if (!playerDocumentEntity) {
    return;
  }

  const playerBounds = getEntityBounds(
    playerRuntimeEntity,
    playerDocumentEntity,
  );
  runtime.interactionTargetId = null;

  for (const entity of entities) {
    const runtimeEntity = runtime.entitiesById[entity.id];

    if (
      !runtimeEntity ||
      !runtimeEntity.active ||
      entity.id === playerRuntimeEntity.id ||
      !entity.components.collider?.isTrigger ||
      !boundsOverlap(playerBounds, getEntityBounds(runtimeEntity, entity))
    ) {
      continue;
    }

    if (entity.components.collectible) {
      runtime.collectedEntityIds.add(entity.id);
      runtimeEntity.active = false;
      continue;
    }

    if (entity.components.goal) {
      if (hasCollectedAllCollectibles(entities, runtime)) {
        runtime.status = "completed";
        runtime.completed = true;
      } else if (entity.components.interaction) {
        runtime.interactionTargetId = entity.id;
      }
      continue;
    }

    if (entity.components.hazard?.effect === "restart") {
      const playerTransform = playerDocumentEntity.components.transform;
      if (!playerTransform) {
        return;
      }

      playerRuntimeEntity.position = { ...playerTransform.position };
      runtime.status = "ready";
      runtime.completed = false;
      runtime.interactionTargetId = null;
      return;
    }

    if (entity.components.interaction) {
      runtime.interactionTargetId = entity.id;
    }
  }
};

const hasCollectedAllCollectibles = (
  entities: GameEntity[],
  runtime: GameRuntimeState,
): boolean =>
  entities
    .filter((entity) => entity.kind === "collectible")
    .every((entity) => runtime.collectedEntityIds.has(entity.id));

const cloneRuntimeState = (runtime: GameRuntimeState): GameRuntimeState => ({
  ...runtime,
  entitiesById: Object.fromEntries(
    Object.entries(runtime.entitiesById).map(([id, entity]) => [
      id,
      {
        ...entity,
        position: { ...entity.position },
        size: { ...entity.size },
      },
    ]),
  ),
  collectedEntityIds: new Set(runtime.collectedEntityIds),
});
