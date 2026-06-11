import type { ArcadeGeneratedAssetRole } from "@/lib/chatty/imageAssetKinds";
import type {
  GameAsset,
  GameAssetSource,
  GameDocument,
  GameEntity,
  GameScene,
} from "@/lib/game-engine/types";

export type ApplyGeneratedArcadeAssetInput = {
  document: GameDocument;
  publicUrl: string;
  role: ArcadeGeneratedAssetRole;
};

export type ApplyGeneratedArcadeAssetResult = {
  document: GameDocument;
  assetId: string;
};

const GENERATED_ARCADE_ASSET_SOURCE_BASE = {
  type: "project-generated",
  storageBucket: "game-assets",
  styleContract: "pixi-overhead-arcade-v1",
} as const satisfies Omit<GameAssetSource, "role">;

export const applyGeneratedArcadeAsset = ({
  document,
  publicUrl,
  role,
}: ApplyGeneratedArcadeAssetInput): ApplyGeneratedArcadeAssetResult => {
  const assetId = nextGeneratedArcadeAssetId(document, role);
  const asset: GameAsset = {
    id: assetId,
    kind: "image",
    src: publicUrl,
    animations: [],
    source: {
      ...GENERATED_ARCADE_ASSET_SOURCE_BASE,
      role,
    },
  };
  const startSceneId = document.startSceneId;

  return {
    assetId,
    document: {
      ...document,
      assets: [...document.assets, asset],
      scenes: document.scenes.map((scene) =>
        scene.id === startSceneId
          ? applyArcadeAssetToScene(scene, assetId, role)
          : scene,
      ),
    },
  };
};

const applyArcadeAssetToScene = (
  scene: GameScene,
  assetId: string,
  role: ArcadeGeneratedAssetRole,
): GameScene => {
  if (role === "background") {
    return applyArcadeBackgroundAsset(scene, assetId);
  }

  return {
    ...scene,
    entities: scene.entities.map((entity) =>
      isEntityTargetForArcadeAssetRole(entity, role)
        ? {
            ...entity,
            components: {
              ...entity.components,
              visual: {
                mode: "asset",
                assetId,
                opacity: entity.components.visual?.opacity ?? 1,
              },
            },
          }
        : entity,
    ),
  };
};

const applyArcadeBackgroundAsset = (
  scene: GameScene,
  assetId: string,
): GameScene => {
  const backgroundEntity = {
    id: "generated-arcade-background",
    name: "Generated arcade background",
    kind: "decoration",
    components: {
      transform: {
        position: { x: 0, y: 0 },
        size: scene.world.size,
        layer: 0,
      },
      visual: {
        mode: "asset",
        assetId,
        opacity: 1,
      },
    },
  } satisfies GameEntity;

  const replaced = scene.entities.some(
    (entity) => entity.id === backgroundEntity.id,
  );

  return {
    ...scene,
    entities: replaced
      ? scene.entities.map((entity) =>
          entity.id === backgroundEntity.id ? backgroundEntity : entity,
        )
      : [backgroundEntity, ...scene.entities],
  };
};

const isEntityTargetForArcadeAssetRole = (
  entity: GameEntity,
  role: ArcadeGeneratedAssetRole,
): boolean => {
  if (role === "arcade-player-object") {
    return entity.kind === "player";
  }
  if (role === "collectible") {
    return (
      entity.kind === "collectible" ||
      entity.components.arcadeObject?.role === "catch"
    );
  }
  if (role === "hazard") {
    return (
      entity.kind === "hazard" ||
      entity.components.arcadeObject?.role === "avoid"
    );
  }
  return false;
};

const nextGeneratedArcadeAssetId = (
  document: GameDocument,
  role: ArcadeGeneratedAssetRole,
) => {
  const assetIds = new Set(document.assets.map((asset) => asset.id));
  const roleSlug = role.replaceAll("_", "-");
  for (let index = 1; index <= 999; index += 1) {
    const candidate = `generated-${roleSlug}-${String(index).padStart(2, "0")}`;
    if (!assetIds.has(candidate)) {
      return candidate;
    }
  }
  throw new Error("No generated arcade asset ids are available.");
};
