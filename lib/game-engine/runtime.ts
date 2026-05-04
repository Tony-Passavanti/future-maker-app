import type {
  GameDocument,
  GameEntity,
  GameRuntimeState,
  RuntimeEntityState,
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
