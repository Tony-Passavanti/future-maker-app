import type {
  AssetVisualComponent,
  ColliderComponent,
  EntityComponents,
  GameAsset,
  GameDocument,
  GameDocumentIssue,
  GameDocumentResult,
  GameEntity,
  GameEntityKind,
  GameScene,
  PrimitiveVisualComponent,
  Size2,
  TransformComponent,
  Vector2,
  VisualComponent,
} from "./types";

const ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const HEX_COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;
const COMPONENTS_BY_KIND: Record<
  GameEntityKind,
  Array<keyof EntityComponents>
> = {
  player: ["transform", "visual", "collider", "playerControl"],
  solid: ["transform", "visual", "collider", "solid"],
  collectible: ["transform", "visual", "collider", "collectible"],
  goal: ["transform", "visual", "collider", "goal"],
  hazard: ["transform", "visual", "collider", "hazard"],
  item: ["transform", "visual", "collider", "interaction"],
  npc: ["transform", "visual", "collider", "interaction", "dialogue"],
  decoration: ["transform", "visual"],
};

export const normalizeGameDocument = (input: unknown): GameDocumentResult => {
  const issues: GameDocumentIssue[] = [];

  if (!isRecord(input)) {
    return {
      ok: false,
      issues: [
        {
          path: "$",
          code: "invalid_type",
          message: "Game document must be an object.",
        },
      ],
    };
  }

  const document = input;
  const normalized: GameDocument = {
    schemaVersion: readLiteral(
      document.schemaVersion,
      "game-document-v1",
      "schemaVersion",
      issues,
    ),
    engine:
      document.engine === undefined
        ? "pixi-top-down-v1"
        : readLiteral(
            document.engine,
            "pixi-top-down-v1",
            "engine",
            issues,
          ),
    engineVersion: readString(document.engineVersion, "engineVersion", issues),
    id: readId(document.id, "id", issues),
    title: readNonEmptyString(document.title, "title", issues),
    startSceneId: readId(document.startSceneId, "startSceneId", issues),
    metadata: normalizeMetadata(document.metadata, "metadata", issues),
    assets: normalizeAssets(document.assets, "assets", issues),
    scenes: normalizeScenes(document.scenes, "scenes", issues),
    systems: normalizeSystems(document.systems, "systems", issues),
  };

  validateDocumentReferences(normalized, issues);

  if (issues.length > 0) {
    return {
      ok: false,
      issues,
    };
  }

  return {
    ok: true,
    document: normalized,
  };
};

const normalizeMetadata = (
  input: unknown,
  path: string,
  issues: GameDocumentIssue[],
): GameDocument["metadata"] => {
  if (!isRecord(input)) {
    addIssue(issues, path, "invalid_type", "Metadata must be an object.");
    return {
      createdBy: "system",
      template: "",
    };
  }

  const createdBy =
    input.createdBy === "system" || input.createdBy === "user"
      ? input.createdBy
      : "system";
  if (input.createdBy !== "system" && input.createdBy !== "user") {
    addIssue(
      issues,
      `${path}.createdBy`,
      "invalid_value",
      "Metadata createdBy must be system or user.",
    );
  }

  return {
    createdBy,
    template: readNonEmptyString(input.template, `${path}.template`, issues),
  };
};

const normalizeAssets = (
  input: unknown,
  path: string,
  issues: GameDocumentIssue[],
): GameAsset[] => {
  if (!Array.isArray(input)) {
    addIssue(issues, path, "invalid_type", "Assets must be an array.");
    return [];
  }

  const seenAssetIds = new Set<string>();

  return input.map((assetInput, index): GameAsset => {
    const assetPath = `${path}[${index}]`;
    if (!isRecord(assetInput)) {
      addIssue(issues, assetPath, "invalid_type", "Asset must be an object.");
      return {
        id: "",
        kind: "image",
        src: "",
        animations: [],
      };
    }

    const id = readId(assetInput.id, `${assetPath}.id`, issues);
    checkDuplicate(id, seenAssetIds, `${assetPath}.id`, issues);
    const kind = readLiteral(
      assetInput.kind,
      "image",
      `${assetPath}.kind`,
      issues,
    );

    return {
      id,
      kind,
      src: readNonEmptyString(assetInput.src, `${assetPath}.src`, issues),
      animations: normalizeAssetAnimations(
        assetInput.animations,
        `${assetPath}.animations`,
        issues,
      ),
    };
  });
};

const normalizeAssetAnimations = (
  input: unknown,
  path: string,
  issues: GameDocumentIssue[],
): GameAsset["animations"] => {
  if (input === undefined) {
    return [];
  }

  if (!Array.isArray(input)) {
    addIssue(
      issues,
      path,
      "invalid_type",
      "Asset animations must be an array.",
    );
    return [];
  }

  return input.map((animationInput, index) => {
    const animationPath = `${path}[${index}]`;
    if (!isRecord(animationInput)) {
      addIssue(
        issues,
        animationPath,
        "invalid_type",
        "Asset animation must be an object.",
      );
      return {
        name: "",
        frames: [],
        frameDurationMs: 0,
      };
    }

    return {
      name: readId(animationInput.name, `${animationPath}.name`, issues),
      frames: readStringArray(
        animationInput.frames,
        `${animationPath}.frames`,
        issues,
      ),
      frameDurationMs: readNumberInRange(
        animationInput.frameDurationMs,
        `${animationPath}.frameDurationMs`,
        50,
        500,
        issues,
      ),
    };
  });
};

const normalizeScenes = (
  input: unknown,
  path: string,
  issues: GameDocumentIssue[],
): GameScene[] => {
  if (!Array.isArray(input) || input.length === 0) {
    addIssue(issues, path, "invalid_type", "Scenes must be a non-empty array.");
    return [];
  }

  const seenSceneIds = new Set<string>();

  return input.map((sceneInput, index): GameScene => {
    const scenePath = `${path}[${index}]`;
    if (!isRecord(sceneInput)) {
      addIssue(issues, scenePath, "invalid_type", "Scene must be an object.");
      return emptyScene();
    }

    const id = readId(sceneInput.id, `${scenePath}.id`, issues);
    checkDuplicate(id, seenSceneIds, `${scenePath}.id`, issues);

    return {
      id,
      name: readNonEmptyString(sceneInput.name, `${scenePath}.name`, issues),
      world: normalizeWorld(sceneInput.world, `${scenePath}.world`, issues),
      entities: normalizeEntities(
        sceneInput.entities,
        `${scenePath}.entities`,
        issues,
      ),
    };
  });
};

const normalizeWorld = (
  input: unknown,
  path: string,
  issues: GameDocumentIssue[],
): GameScene["world"] => {
  if (!isRecord(input)) {
    addIssue(issues, path, "invalid_type", "Scene world must be an object.");
    return {
      size: { width: 0, height: 0 },
      backgroundColor: "",
    };
  }

  const grid = normalizeGrid(input.grid, `${path}.grid`, issues);

  return {
    size: normalizeSize(input.size, `${path}.size`, issues),
    backgroundColor: readHexColor(
      input.backgroundColor,
      `${path}.backgroundColor`,
      issues,
    ),
    ...(grid ? { grid } : {}),
  };
};

const normalizeGrid = (
  input: unknown,
  path: string,
  issues: GameDocumentIssue[],
): GameScene["world"]["grid"] => {
  if (input === undefined) {
    return undefined;
  }

  if (!isRecord(input)) {
    addIssue(issues, path, "invalid_type", "Grid metadata must be an object.");
    return undefined;
  }

  return {
    cellSize: readPositiveNumber(input.cellSize, `${path}.cellSize`, issues),
    visible: readBoolean(input.visible, `${path}.visible`, issues),
  };
};

const normalizeEntities = (
  input: unknown,
  path: string,
  issues: GameDocumentIssue[],
): GameEntity[] => {
  if (!Array.isArray(input)) {
    addIssue(issues, path, "invalid_type", "Scene entities must be an array.");
    return [];
  }

  return input.map((entityInput, index): GameEntity => {
    const entityPath = `${path}[${index}]`;
    if (!isRecord(entityInput)) {
      addIssue(issues, entityPath, "invalid_type", "Entity must be an object.");
      return emptyEntity();
    }

    const kind = readEntityKind(entityInput.kind, `${entityPath}.kind`, issues);
    const components = normalizeComponents(
      entityInput.components,
      `${entityPath}.components`,
      issues,
    );
    validateRequiredComponents(
      kind,
      components,
      `${entityPath}.components`,
      issues,
    );

    return {
      id: readId(entityInput.id, `${entityPath}.id`, issues),
      name: readNonEmptyString(entityInput.name, `${entityPath}.name`, issues),
      kind,
      components,
    };
  });
};

const normalizeComponents = (
  input: unknown,
  path: string,
  issues: GameDocumentIssue[],
): EntityComponents => {
  if (!isRecord(input)) {
    addIssue(
      issues,
      path,
      "invalid_type",
      "Entity components must be an object.",
    );
    return {};
  }

  return {
    ...(input.transform !== undefined
      ? {
          transform: normalizeTransform(
            input.transform,
            `${path}.transform`,
            issues,
          ),
        }
      : {}),
    ...(input.visual !== undefined
      ? {
          visual: normalizeVisual(input.visual, `${path}.visual`, issues),
        }
      : {}),
    ...(input.collider !== undefined
      ? {
          collider: normalizeCollider(
            input.collider,
            `${path}.collider`,
            issues,
          ),
        }
      : {}),
    ...(input.playerControl !== undefined
      ? {
          playerControl: normalizePlayerControl(
            input.playerControl,
            `${path}.playerControl`,
            issues,
          ),
        }
      : {}),
    ...(input.solid !== undefined
      ? {
          solid: normalizeSolid(input.solid, `${path}.solid`, issues),
        }
      : {}),
    ...(input.collectible !== undefined
      ? {
          collectible: normalizeCollectible(
            input.collectible,
            `${path}.collectible`,
            issues,
          ),
        }
      : {}),
    ...(input.goal !== undefined
      ? {
          goal: normalizeGoal(input.goal, `${path}.goal`, issues),
        }
      : {}),
    ...(input.hazard !== undefined
      ? {
          hazard: normalizeHazard(input.hazard, `${path}.hazard`, issues),
        }
      : {}),
    ...(input.interaction !== undefined
      ? {
          interaction: normalizeInteraction(
            input.interaction,
            `${path}.interaction`,
            issues,
          ),
        }
      : {}),
    ...(input.dialogue !== undefined
      ? {
          dialogue: normalizeDialogue(
            input.dialogue,
            `${path}.dialogue`,
            issues,
          ),
        }
      : {}),
  };
};

const normalizeTransform = (
  input: unknown,
  path: string,
  issues: GameDocumentIssue[],
): TransformComponent => {
  if (!isRecord(input)) {
    addIssue(issues, path, "invalid_type", "Transform must be an object.");
    return {
      position: { x: 0, y: 0 },
      size: { width: 0, height: 0 },
      layer: 0,
    };
  }

  const rotation =
    input.rotation === undefined
      ? undefined
      : readNumber(input.rotation, `${path}.rotation`, issues);

  return {
    position: normalizeVector(input.position, `${path}.position`, issues),
    size: normalizeSize(input.size, `${path}.size`, issues),
    ...(rotation === undefined ? {} : { rotation }),
    layer:
      input.layer === undefined
        ? 0
        : readIntegerInRange(input.layer, `${path}.layer`, -100, 100, issues),
  };
};

const normalizeVisual = (
  input: unknown,
  path: string,
  issues: GameDocumentIssue[],
): VisualComponent => {
  if (!isRecord(input)) {
    addIssue(issues, path, "invalid_type", "Visual must be an object.");
    return {
      mode: "primitive",
      shape: "rectangle",
      color: "",
      opacity: 1,
    };
  }

  if (input.mode === "asset") {
    return normalizeAssetVisual(input, path, issues);
  }

  if (input.mode !== "primitive") {
    addIssue(
      issues,
      `${path}.mode`,
      "invalid_value",
      "Visual mode must be primitive or asset.",
    );
  }

  return normalizePrimitiveVisual(input, path, issues);
};

const normalizePrimitiveVisual = (
  input: Record<string, unknown>,
  path: string,
  issues: GameDocumentIssue[],
): PrimitiveVisualComponent => {
  const shape =
    input.shape === "rectangle" || input.shape === "circle"
      ? input.shape
      : "rectangle";
  if (input.shape !== "rectangle" && input.shape !== "circle") {
    addIssue(
      issues,
      `${path}.shape`,
      "invalid_value",
      "Primitive visual shape must be rectangle or circle.",
    );
  }

  return {
    mode: "primitive",
    shape,
    color: readHexColor(input.color, `${path}.color`, issues),
    opacity:
      input.opacity === undefined
        ? 1
        : readNumberInRange(input.opacity, `${path}.opacity`, 0, 1, issues),
  };
};

const normalizeAssetVisual = (
  input: Record<string, unknown>,
  path: string,
  issues: GameDocumentIssue[],
): AssetVisualComponent => ({
  mode: "asset",
  assetId: readId(input.assetId, `${path}.assetId`, issues),
  ...(input.animation === undefined
    ? {}
    : { animation: readId(input.animation, `${path}.animation`, issues) }),
  ...(input.tint === undefined
    ? {}
    : { tint: readHexColor(input.tint, `${path}.tint`, issues) }),
  opacity:
    input.opacity === undefined
      ? 1
      : readNumberInRange(input.opacity, `${path}.opacity`, 0, 1, issues),
});

const normalizeCollider = (
  input: unknown,
  path: string,
  issues: GameDocumentIssue[],
): ColliderComponent => {
  if (!isRecord(input)) {
    addIssue(issues, path, "invalid_type", "Collider must be an object.");
    return {
      shape: "rectangle",
      offset: { x: 0, y: 0 },
      isTrigger: false,
    };
  }

  const offset =
    input.offset === undefined
      ? { x: 0, y: 0 }
      : normalizeVector(input.offset, `${path}.offset`, issues);
  const isTrigger =
    input.isTrigger === undefined
      ? false
      : readBoolean(input.isTrigger, `${path}.isTrigger`, issues);

  if (input.shape === "circle") {
    return {
      shape: "circle",
      ...(input.radius === undefined
        ? {}
        : {
            radius: readPositiveNumber(input.radius, `${path}.radius`, issues),
          }),
      offset,
      isTrigger,
    };
  }

  if (input.shape !== "rectangle") {
    addIssue(
      issues,
      `${path}.shape`,
      "invalid_value",
      "Collider shape must be rectangle or circle.",
    );
  }

  return {
    shape: "rectangle",
    ...(input.size === undefined
      ? {}
      : { size: normalizeSize(input.size, `${path}.size`, issues) }),
    offset,
    isTrigger,
  };
};

const normalizePlayerControl = (
  input: unknown,
  path: string,
  issues: GameDocumentIssue[],
): EntityComponents["playerControl"] => {
  if (!isRecord(input)) {
    addIssue(issues, path, "invalid_type", "Player control must be an object.");
    return {
      speed: 0,
    };
  }

  return {
    speed: readPositiveNumber(input.speed, `${path}.speed`, issues),
  };
};

const normalizeSolid = (
  input: unknown,
  path: string,
  issues: GameDocumentIssue[],
): EntityComponents["solid"] => {
  if (!isRecord(input)) {
    addIssue(issues, path, "invalid_type", "Solid must be an object.");
  }

  return {
    blocksMovement: true,
  };
};

const normalizeCollectible = (
  input: unknown,
  path: string,
  issues: GameDocumentIssue[],
): EntityComponents["collectible"] => {
  if (!isRecord(input)) {
    addIssue(issues, path, "invalid_type", "Collectible must be an object.");
    return {
      value: 0,
    };
  }

  return {
    value: readPositiveNumber(input.value, `${path}.value`, issues),
  };
};

const normalizeGoal = (
  input: unknown,
  path: string,
  issues: GameDocumentIssue[],
): EntityComponents["goal"] => {
  if (!isRecord(input)) {
    addIssue(issues, path, "invalid_type", "Goal must be an object.");
    return {};
  }

  return input.targetSceneId === undefined
    ? {}
    : {
        targetSceneId: readId(
          input.targetSceneId,
          `${path}.targetSceneId`,
          issues,
        ),
      };
};

const normalizeHazard = (
  input: unknown,
  path: string,
  issues: GameDocumentIssue[],
): EntityComponents["hazard"] => {
  if (!isRecord(input)) {
    addIssue(issues, path, "invalid_type", "Hazard must be an object.");
    return {
      effect: "restart",
    };
  }

  const effect = readLiteral(input.effect, "restart", `${path}.effect`, issues);

  return {
    effect,
  };
};

const normalizeInteraction = (
  input: unknown,
  path: string,
  issues: GameDocumentIssue[],
): EntityComponents["interaction"] => {
  if (!isRecord(input)) {
    addIssue(issues, path, "invalid_type", "Interaction must be an object.");
    return {
      prompt: "",
      action: "showDialogue",
    };
  }

  return {
    prompt: readNonEmptyString(input.prompt, `${path}.prompt`, issues),
    action: readLiteral(input.action, "showDialogue", `${path}.action`, issues),
  };
};

const normalizeDialogue = (
  input: unknown,
  path: string,
  issues: GameDocumentIssue[],
): EntityComponents["dialogue"] => {
  if (!isRecord(input)) {
    addIssue(issues, path, "invalid_type", "Dialogue must be an object.");
    return {
      lines: [],
    };
  }

  const lines = readStringArray(input.lines, `${path}.lines`, issues);
  if (lines.length === 0) {
    addIssue(
      issues,
      `${path}.lines`,
      "empty_dialogue",
      "Dialogue must include at least one line.",
    );
  }

  lines.forEach((line, index) => {
    if (line.trim() === "") {
      addIssue(
        issues,
        `${path}.lines[${index}]`,
        "empty_dialogue_line",
        "Dialogue lines must not be empty.",
      );
    }
  });

  return {
    lines,
  };
};

const normalizeSystems = (
  input: unknown,
  path: string,
  issues: GameDocumentIssue[],
): GameDocument["systems"] => {
  if (!Array.isArray(input)) {
    addIssue(issues, path, "invalid_type", "Systems must be an array.");
    return [];
  }

  return input
    .map((systemInput, index) => {
      const systemPath = `${path}[${index}]`;
      if (!isRecord(systemInput)) {
        addIssue(
          issues,
          systemPath,
          "invalid_type",
          "System must be an object.",
        );
        return undefined;
      }

      if (
        systemInput.id !== "top-down-movement" &&
        systemInput.id !== "collection" &&
        systemInput.id !== "interaction" &&
        systemInput.id !== "goal"
      ) {
        addIssue(
          issues,
          `${systemPath}.id`,
          "invalid_value",
          "System id is not supported.",
        );
        return undefined;
      }

      return {
        id: systemInput.id,
        enabled: readBoolean(
          systemInput.enabled,
          `${systemPath}.enabled`,
          issues,
        ),
      };
    })
    .filter((system): system is GameDocument["systems"][number] =>
      Boolean(system),
    );
};

const validateDocumentReferences = (
  document: GameDocument,
  issues: GameDocumentIssue[],
) => {
  const sceneIds = new Set(document.scenes.map((scene) => scene.id));
  if (!sceneIds.has(document.startSceneId)) {
    addIssue(
      issues,
      "startSceneId",
      "missing_reference",
      "startSceneId must reference an existing scene.",
    );
  }

  const assetIds = new Set(document.assets.map((asset) => asset.id));
  const assetAnimations = new Map(
    document.assets.map((asset) => [
      asset.id,
      new Set(asset.animations.map((animation) => animation.name)),
    ]),
  );
  const seenEntityIds = new Set<string>();

  document.scenes.forEach((scene, sceneIndex) => {
    scene.entities.forEach((entity, entityIndex) => {
      const entityPath = `scenes[${sceneIndex}].entities[${entityIndex}]`;
      checkDuplicate(entity.id, seenEntityIds, `${entityPath}.id`, issues);
      validateEntityReferences(
        entity,
        entityPath,
        sceneIds,
        assetIds,
        assetAnimations,
        issues,
      );
    });
  });
};

const validateEntityReferences = (
  entity: GameEntity,
  path: string,
  sceneIds: Set<string>,
  assetIds: Set<string>,
  assetAnimations: Map<string, Set<string>>,
  issues: GameDocumentIssue[],
) => {
  if (
    entity.components.interaction?.action === "showDialogue" &&
    !entity.components.dialogue
  ) {
    addIssue(
      issues,
      `${path}.components.dialogue`,
      "missing_component",
      "Entities with showDialogue interactions must include dialogue.",
    );
  }

  const goal = entity.components.goal;
  if (goal?.targetSceneId && !sceneIds.has(goal.targetSceneId)) {
    addIssue(
      issues,
      `${path}.components.goal.targetSceneId`,
      "missing_reference",
      "Goal targetSceneId must reference an existing scene.",
    );
  }

  const visual = entity.components.visual;
  if (visual?.mode !== "asset") {
    return;
  }

  if (!assetIds.has(visual.assetId)) {
    addIssue(
      issues,
      `${path}.components.visual.assetId`,
      "missing_reference",
      "Asset visual must reference an asset in the manifest.",
    );
    return;
  }

  if (
    visual.animation &&
    !assetAnimations.get(visual.assetId)?.has(visual.animation)
  ) {
    addIssue(
      issues,
      `${path}.components.visual.animation`,
      "missing_reference",
      "Asset visual animation must exist on the referenced asset.",
    );
  }
};

const validateRequiredComponents = (
  kind: GameEntityKind,
  components: EntityComponents,
  path: string,
  issues: GameDocumentIssue[],
) => {
  for (const componentName of COMPONENTS_BY_KIND[kind]) {
    if (!components[componentName]) {
      addIssue(
        issues,
        `${path}.${componentName}`,
        "missing_component",
        `${kind} entities require a ${componentName} component.`,
      );
    }
  }
};

const readEntityKind = (
  input: unknown,
  path: string,
  issues: GameDocumentIssue[],
): GameEntityKind => {
  if (
    input === "player" ||
    input === "solid" ||
    input === "collectible" ||
    input === "goal" ||
    input === "hazard" ||
    input === "decoration" ||
    input === "item" ||
    input === "npc"
  ) {
    return input;
  }

  addIssue(issues, path, "invalid_value", "Entity kind is not supported.");
  return "decoration";
};

const readId = (
  input: unknown,
  path: string,
  issues: GameDocumentIssue[],
): string => {
  if (typeof input !== "string" || input.trim() === "") {
    addIssue(issues, path, "invalid_type", "ID must be a non-empty string.");
    return "";
  }

  if (!ID_PATTERN.test(input)) {
    addIssue(issues, path, "invalid_id", "ID must use kebab-case.");
  }

  return input;
};

const readString = (
  input: unknown,
  path: string,
  issues: GameDocumentIssue[],
): string => {
  if (typeof input !== "string") {
    addIssue(issues, path, "invalid_type", "Value must be a string.");
    return "";
  }

  return input;
};

const readNonEmptyString = (
  input: unknown,
  path: string,
  issues: GameDocumentIssue[],
): string => {
  const value = readString(input, path, issues);
  if (value.trim() === "") {
    addIssue(issues, path, "empty_string", "Value must not be empty.");
  }

  return value;
};

const readStringArray = (
  input: unknown,
  path: string,
  issues: GameDocumentIssue[],
): string[] => {
  if (!Array.isArray(input)) {
    addIssue(
      issues,
      path,
      "invalid_type",
      "Value must be an array of strings.",
    );
    return [];
  }

  return input.map((value, index) =>
    readString(value, `${path}[${index}]`, issues),
  );
};

const readHexColor = (
  input: unknown,
  path: string,
  issues: GameDocumentIssue[],
): string => {
  const value = readString(input, path, issues);
  if (!HEX_COLOR_PATTERN.test(value)) {
    addIssue(
      issues,
      path,
      "invalid_color",
      "Color must be a #RRGGBB hex value.",
    );
  }

  return value;
};

const readNumber = (
  input: unknown,
  path: string,
  issues: GameDocumentIssue[],
): number => {
  if (typeof input !== "number" || !Number.isFinite(input)) {
    addIssue(issues, path, "invalid_type", "Value must be a finite number.");
    return 0;
  }

  return input;
};

const readPositiveNumber = (
  input: unknown,
  path: string,
  issues: GameDocumentIssue[],
): number => {
  const value = readNumber(input, path, issues);
  if (value <= 0) {
    addIssue(issues, path, "invalid_range", "Value must be greater than zero.");
  }

  return value;
};

const readNumberInRange = (
  input: unknown,
  path: string,
  min: number,
  max: number,
  issues: GameDocumentIssue[],
): number => {
  const value = readNumber(input, path, issues);
  if (value < min || value > max) {
    addIssue(
      issues,
      path,
      "invalid_range",
      `Value must be between ${min} and ${max}.`,
    );
  }

  return value;
};

const readIntegerInRange = (
  input: unknown,
  path: string,
  min: number,
  max: number,
  issues: GameDocumentIssue[],
): number => {
  const value = readNumberInRange(input, path, min, max, issues);
  if (!Number.isInteger(value)) {
    addIssue(issues, path, "invalid_integer", "Value must be an integer.");
  }

  return value;
};

const readBoolean = (
  input: unknown,
  path: string,
  issues: GameDocumentIssue[],
): boolean => {
  if (typeof input !== "boolean") {
    addIssue(issues, path, "invalid_type", "Value must be a boolean.");
    return false;
  }

  return input;
};

const readLiteral = <T extends string>(
  input: unknown,
  expected: T,
  path: string,
  issues: GameDocumentIssue[],
): T => {
  if (input !== expected) {
    addIssue(issues, path, "invalid_value", `Value must be ${expected}.`);
  }

  return expected;
};

const normalizeVector = (
  input: unknown,
  path: string,
  issues: GameDocumentIssue[],
): Vector2 => {
  if (!isRecord(input)) {
    addIssue(issues, path, "invalid_type", "Vector must be an object.");
    return { x: 0, y: 0 };
  }

  return {
    x: readNumber(input.x, `${path}.x`, issues),
    y: readNumber(input.y, `${path}.y`, issues),
  };
};

const normalizeSize = (
  input: unknown,
  path: string,
  issues: GameDocumentIssue[],
): Size2 => {
  if (!isRecord(input)) {
    addIssue(issues, path, "invalid_type", "Size must be an object.");
    return { width: 0, height: 0 };
  }

  return {
    width: readPositiveNumber(input.width, `${path}.width`, issues),
    height: readPositiveNumber(input.height, `${path}.height`, issues),
  };
};

const checkDuplicate = (
  id: string,
  seenIds: Set<string>,
  path: string,
  issues: GameDocumentIssue[],
) => {
  if (id === "") {
    return;
  }

  if (seenIds.has(id)) {
    addIssue(issues, path, "duplicate_id", "ID must be globally unique.");
    return;
  }

  seenIds.add(id);
};

const addIssue = (
  issues: GameDocumentIssue[],
  path: string,
  code: string,
  message: string,
) => {
  issues.push({
    path,
    code,
    message,
  });
};

const isRecord = (input: unknown): input is Record<string, unknown> =>
  typeof input === "object" && input !== null && !Array.isArray(input);

const emptyScene = (): GameScene => ({
  id: "",
  name: "",
  world: {
    size: { width: 0, height: 0 },
    backgroundColor: "",
  },
  entities: [],
});

const emptyEntity = (): GameEntity => ({
  id: "",
  name: "",
  kind: "decoration",
  components: {},
});
