import { normalizeGameDocument } from "./document";
import type {
  AssetVisualComponent,
  GameDocument,
  GameDocumentIssue,
  GameDocumentOperation,
  GameDocumentResult,
  GameEntity,
  GameScene,
  PrimitiveVisualComponent,
} from "./types";

const HEX_COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;

export const applyGameDocumentOperation = (
  source: GameDocument,
  operation: GameDocumentOperation,
): GameDocumentResult => {
  const issues = validateOperation(source, operation);
  if (issues.length > 0) {
    return {
      ok: false,
      issues,
    };
  }

  const document = cloneGameDocument(source);
  applyValidatedOperation(document, operation);

  return normalizeGameDocument(document);
};

const applyValidatedOperation = (
  document: GameDocument,
  operation: GameDocumentOperation,
) => {
  switch (operation.type) {
    case "renameGame":
      document.title = operation.title;
      return;
    case "renameScene":
      findScene(document, operation.sceneId).name = operation.name;
      return;
    case "renameEntity":
      findEntity(document, operation.entityId).name = operation.name;
      return;
    case "moveEntity":
      findEntity(document, operation.entityId).components.transform!.position =
        { ...operation.position };
      return;
    case "changeEntityColor":
      changeEntityColor(
        findEntity(document, operation.entityId),
        operation.color,
      );
      return;
    case "changeEntityAsset":
      changeEntityAsset(findEntity(document, operation.entityId), operation);
      return;
    case "changePlayerSpeed":
      findPlayerControlEntity(
        document,
        operation.entityId,
      ).components.playerControl!.speed = operation.speed;
      return;
    case "changeWorldBackground":
      findScene(document, operation.sceneId).world.backgroundColor =
        operation.backgroundColor;
      return;
  }
};

const validateOperation = (
  document: GameDocument,
  operation: GameDocumentOperation,
): GameDocumentIssue[] => {
  const normalized = normalizeGameDocument(document);
  if (!normalized.ok) {
    return normalized.issues;
  }

  switch (operation.type) {
    case "renameGame":
      return validateNonEmptyString(operation.title, "title");
    case "renameScene":
      return [
        ...validateSceneId(document, operation.sceneId),
        ...validateNonEmptyString(operation.name, "name"),
      ];
    case "renameEntity":
      return [
        ...validateEntityId(document, operation.entityId),
        ...validateNonEmptyString(operation.name, "name"),
      ];
    case "moveEntity":
      return [
        ...validateEntityId(document, operation.entityId),
        ...validatePosition(operation.position, "position"),
      ];
    case "changeEntityColor":
      return [
        ...validateEntityId(document, operation.entityId),
        ...validateVisualEntity(document, operation.entityId),
        ...validateHexColor(operation.color, "color"),
      ];
    case "changeEntityAsset":
      return [
        ...validateEntityId(document, operation.entityId),
        ...validateVisualEntity(document, operation.entityId),
        ...validateAssetReference(document, operation),
        ...(operation.tint === undefined
          ? []
          : validateHexColor(operation.tint, "tint")),
        ...(operation.opacity === undefined
          ? []
          : validateOpacity(operation.opacity, "opacity")),
      ];
    case "changePlayerSpeed":
      return [
        ...validatePlayerControlEntity(document, operation.entityId),
        ...validatePositiveNumber(operation.speed, "speed"),
      ];
    case "changeWorldBackground":
      return [
        ...validateSceneId(document, operation.sceneId),
        ...validateHexColor(operation.backgroundColor, "backgroundColor"),
      ];
  }
};

const validateSceneId = (
  document: GameDocument,
  sceneId: string,
): GameDocumentIssue[] =>
  document.scenes.some((scene) => scene.id === sceneId)
    ? []
    : [
        {
          path: "sceneId",
          code: "missing_reference",
          message: "Operation sceneId must reference an existing scene.",
        },
      ];

const validateEntityId = (
  document: GameDocument,
  entityId: string,
): GameDocumentIssue[] =>
  document.scenes.some((scene) =>
    scene.entities.some((entity) => entity.id === entityId),
  )
    ? []
    : [
        {
          path: "entityId",
          code: "missing_reference",
          message: "Operation entityId must reference an existing entity.",
        },
      ];

const validateVisualEntity = (
  document: GameDocument,
  entityId: string,
): GameDocumentIssue[] => {
  const entity = maybeFindEntity(document, entityId);

  return entity?.components.visual
    ? []
    : [
        {
          path: "entityId",
          code: "missing_component",
          message: "Operation entity must include a visual component.",
        },
      ];
};

const validatePlayerControlEntity = (
  document: GameDocument,
  entityId: string | undefined,
): GameDocumentIssue[] => {
  const entity = entityId
    ? maybeFindEntity(document, entityId)
    : document.scenes
        .flatMap((scene) => scene.entities)
        .find((candidate) => candidate.kind === "player");

  if (!entity) {
    return [
      {
        path: entityId ? "entityId" : "type",
        code: "missing_reference",
        message: "Operation must reference an existing player entity.",
      },
    ];
  }

  return entity.components.playerControl
    ? []
    : [
        {
          path: "entityId",
          code: "missing_component",
          message: "Operation entity must include a playerControl component.",
        },
      ];
};

const validateAssetReference = (
  document: GameDocument,
  operation: Extract<GameDocumentOperation, { type: "changeEntityAsset" }>,
): GameDocumentIssue[] => {
  const asset = document.assets.find(
    (candidate) => candidate.id === operation.assetId,
  );

  if (!asset) {
    return [
      {
        path: "assetId",
        code: "missing_reference",
        message: "Operation assetId must reference an asset in the manifest.",
      },
    ];
  }

  if (
    operation.animation &&
    !asset.animations.some(
      (animation) => animation.name === operation.animation,
    )
  ) {
    return [
      {
        path: "animation",
        code: "missing_reference",
        message: "Operation animation must exist on the referenced asset.",
      },
    ];
  }

  return [];
};

const validateNonEmptyString = (
  value: string,
  path: string,
): GameDocumentIssue[] =>
  typeof value === "string" && value.trim() !== ""
    ? []
    : [
        {
          path,
          code: "empty_string",
          message: "Operation value must be a non-empty string.",
        },
      ];

const validatePosition = (
  value: unknown,
  path: string,
): GameDocumentIssue[] => {
  if (
    typeof value === "object" &&
    value !== null &&
    "x" in value &&
    "y" in value &&
    typeof value.x === "number" &&
    Number.isFinite(value.x) &&
    typeof value.y === "number" &&
    Number.isFinite(value.y)
  ) {
    return [];
  }

  return [
    {
      path,
      code: "invalid_type",
      message: "Operation position must include finite x and y numbers.",
    },
  ];
};

const validateHexColor = (value: string, path: string): GameDocumentIssue[] =>
  HEX_COLOR_PATTERN.test(value)
    ? []
    : [
        {
          path,
          code: "invalid_color",
          message: "Operation color must be a #RRGGBB hex value.",
        },
      ];

const validateOpacity = (value: number, path: string): GameDocumentIssue[] =>
  typeof value === "number" &&
  Number.isFinite(value) &&
  value >= 0 &&
  value <= 1
    ? []
    : [
        {
          path,
          code: "invalid_range",
          message: "Operation opacity must be between 0 and 1.",
        },
      ];

const validatePositiveNumber = (
  value: number,
  path: string,
): GameDocumentIssue[] =>
  typeof value === "number" && Number.isFinite(value) && value > 0
    ? []
    : [
        {
          path,
          code: "invalid_range",
          message: "Operation value must be greater than zero.",
        },
      ];

const changeEntityColor = (entity: GameEntity, color: string) => {
  const visual = entity.components.visual!;

  if (visual.mode === "asset") {
    visual.tint = color;
    return;
  }

  visual.color = color;
};

const changeEntityAsset = (
  entity: GameEntity,
  operation: Extract<GameDocumentOperation, { type: "changeEntityAsset" }>,
) => {
  const visual: AssetVisualComponent = {
    mode: "asset",
    assetId: operation.assetId,
    ...(operation.animation === undefined
      ? {}
      : { animation: operation.animation }),
    ...(operation.tint === undefined ? {} : { tint: operation.tint }),
    opacity: operation.opacity ?? entity.components.visual?.opacity ?? 1,
  };

  entity.components.visual = visual;
};

const findScene = (document: GameDocument, sceneId: string): GameScene => {
  const scene = document.scenes.find((candidate) => candidate.id === sceneId);
  if (!scene) {
    throw new Error(`Scene ${sceneId} was validated but not found.`);
  }

  return scene;
};

const findEntity = (document: GameDocument, entityId: string): GameEntity => {
  const entity = maybeFindEntity(document, entityId);
  if (!entity) {
    throw new Error(`Entity ${entityId} was validated but not found.`);
  }

  return entity;
};

const findPlayerControlEntity = (
  document: GameDocument,
  entityId: string | undefined,
): GameEntity => {
  const entity = entityId
    ? maybeFindEntity(document, entityId)
    : document.scenes
        .flatMap((scene) => scene.entities)
        .find((candidate) => candidate.kind === "player");

  if (!entity) {
    throw new Error("Player entity was validated but not found.");
  }

  return entity;
};

const maybeFindEntity = (
  document: GameDocument,
  entityId: string,
): GameEntity | undefined =>
  document.scenes
    .flatMap((scene) => scene.entities)
    .find((entity) => entity.id === entityId);

const cloneGameDocument = (document: GameDocument): GameDocument => ({
  ...document,
  metadata: { ...document.metadata },
  assets: document.assets.map((asset) => ({
    ...asset,
    animations: asset.animations.map((animation) => ({
      ...animation,
      frames: [...animation.frames],
    })),
  })),
  systems: document.systems.map((system) => ({ ...system })),
  scenes: document.scenes.map((scene) => ({
    ...scene,
    world: {
      ...scene.world,
      size: { ...scene.world.size },
      ...(scene.world.grid ? { grid: { ...scene.world.grid } } : {}),
    },
    entities: scene.entities.map((entity) => ({
      ...entity,
      components: cloneComponents(entity.components),
    })),
  })),
});

const cloneComponents = (
  components: GameEntity["components"],
): GameEntity["components"] => ({
  ...(components.transform
    ? {
        transform: {
          ...components.transform,
          position: { ...components.transform.position },
          size: { ...components.transform.size },
        },
      }
    : {}),
  ...(components.visual ? { visual: cloneVisual(components.visual) } : {}),
  ...(components.collider
    ? {
        collider:
          components.collider.shape === "rectangle"
            ? {
                ...components.collider,
                offset: { ...components.collider.offset },
                ...(components.collider.size
                  ? { size: { ...components.collider.size } }
                  : {}),
              }
            : {
                ...components.collider,
                offset: { ...components.collider.offset },
              },
      }
    : {}),
  ...(components.playerControl
    ? { playerControl: { ...components.playerControl } }
    : {}),
  ...(components.solid ? { solid: { ...components.solid } } : {}),
  ...(components.collectible
    ? { collectible: { ...components.collectible } }
    : {}),
  ...(components.goal ? { goal: { ...components.goal } } : {}),
  ...(components.hazard ? { hazard: { ...components.hazard } } : {}),
  ...(components.interaction
    ? { interaction: { ...components.interaction } }
    : {}),
  ...(components.dialogue
    ? { dialogue: { lines: [...components.dialogue.lines] } }
    : {}),
});

const cloneVisual = (
  visual: PrimitiveVisualComponent | AssetVisualComponent,
): PrimitiveVisualComponent | AssetVisualComponent => ({ ...visual });
