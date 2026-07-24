import type { GameEntity, GameScene } from "./types";

export const ARCADE_BACKGROUND_ENTITY_ID = "generated-arcade-background";
export const STARTER_ARCADE_BACKGROUND_ENTITY_ID = "arcade-background";

export type ArcadeVisualTargetRole =
  | "arcade-player-object"
  | "collectible"
  | "hazard"
  | "background";

export const findArcadeVisualTargetEntities = (
  scene: GameScene,
  role: ArcadeVisualTargetRole,
): GameEntity[] =>
  scene.entities.filter((entity) => isArcadeVisualTarget(entity, role));

export const upsertArcadeBackgroundEntity = (
  scene: GameScene,
  assetId: string,
  name: string,
): GameScene => {
  const backgroundEntity = {
    id: ARCADE_BACKGROUND_ENTITY_ID,
    name,
    kind: "decoration",
    components: {
      transform: {
        position: { x: 0, y: 0 },
        size: { ...scene.world.size },
        layer: arcadeBackgroundLayer(scene),
      },
      visual: {
        mode: "asset",
        assetId,
        opacity: 1,
      },
    },
  } satisfies GameEntity;
  const existingIndex = scene.entities.findIndex(
    (entity) => entity.id === ARCADE_BACKGROUND_ENTITY_ID,
  );

  return {
    ...scene,
    entities:
      existingIndex === -1
        ? [
            backgroundEntity,
            ...scene.entities.filter(
              (entity) => entity.id !== STARTER_ARCADE_BACKGROUND_ENTITY_ID,
            ),
          ]
        : scene.entities
            .map((entity, index) =>
              index === existingIndex ? backgroundEntity : entity,
            )
            .filter(
              (entity) => entity.id !== STARTER_ARCADE_BACKGROUND_ENTITY_ID,
            ),
  };
};

const isArcadeVisualTarget = (
  entity: GameEntity,
  role: ArcadeVisualTargetRole,
): boolean => {
  switch (role) {
    case "arcade-player-object":
      return Boolean(entity.components.playerControl);
    case "collectible":
      return (
        entity.kind === "collectible" ||
        entity.components.arcadeObject?.role === "catch"
      );
    case "hazard":
      return (
        entity.kind === "hazard" ||
        entity.components.arcadeObject?.role === "avoid"
      );
    case "background":
      return entity.id === ARCADE_BACKGROUND_ENTITY_ID;
  }
};

const arcadeBackgroundLayer = (scene: GameScene): number =>
  scene.terrain ? scene.terrain.layer - 1 : 0;
