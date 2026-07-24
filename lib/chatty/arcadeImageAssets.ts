import type { ArcadeGeneratedAssetRole } from "@/lib/chatty/imageAssetKinds";
import {
  findArcadeVisualTargetEntities,
  upsertArcadeBackgroundEntity,
} from "@/lib/game-engine/arcadeVisualTargets";
import type {
  GameAsset,
  GameAssetSource,
  GameDocument,
  GameScene,
} from "@/lib/game-engine/types";

export type ApplyGeneratedArcadeAssetInput = {
  document: GameDocument;
  publicUrl: string;
  role: ArcadeGeneratedAssetRole;
};

export type ApplyGeneratedArcadeAssetResult =
  | {
      ok: true;
      document: GameDocument;
      assetId: string;
    }
  | {
      ok: false;
      error: string;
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
  const startScene = document.scenes.find(
    (scene) => scene.id === document.startSceneId,
  );
  if (!startScene) {
    return {
      ok: false,
      error: "The game scene for this arcade image could not be found.",
    };
  }
  const appliedStartScene = applyArcadeAssetToScene(startScene, assetId, role);
  if (!appliedStartScene) {
    return {
      ok: false,
      error: unsupportedArcadeAssetRoleError(role),
    };
  }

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

  return {
    ok: true,
    assetId,
    document: {
      ...document,
      assets: [...document.assets, asset],
      scenes: document.scenes.map((scene) =>
        scene.id === document.startSceneId ? appliedStartScene : scene,
      ),
    },
  };
};

const applyArcadeAssetToScene = (
  scene: GameScene,
  assetId: string,
  role: ArcadeGeneratedAssetRole,
): GameScene | null => {
  if (role === "background") {
    return upsertArcadeBackgroundEntity(
      scene,
      assetId,
      "Generated arcade background",
    );
  }

  if (role === "projectile" || role === "effect") {
    return null;
  }

  const targetIds = new Set(
    findArcadeVisualTargetEntities(scene, role).map((entity) => entity.id),
  );
  if (targetIds.size === 0) {
    return null;
  }

  return {
    ...scene,
    entities: scene.entities.map((entity) =>
      targetIds.has(entity.id)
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

const unsupportedArcadeAssetRoleError = (
  role: ArcadeGeneratedAssetRole,
): string => {
  if (role === "projectile" || role === "effect") {
    return `Generated arcade ${role} images are not supported yet.`;
  }
  if (role === "arcade-player-object") {
    return "This game does not have an arcade player image target.";
  }
  return `This game does not have an arcade ${role} image target.`;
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
