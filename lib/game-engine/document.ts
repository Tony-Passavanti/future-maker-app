import {
  effectiveArcadeHazardMotionProfiles,
  effectiveArcadeHazardMotionProfilesForSpawner,
} from "./hazardMotion";
import type {
  ArcadeHazardConfiguration,
  AssetVisualComponent,
  ColliderComponent,
  EntityComponents,
  GameAsset,
  GameDocument,
  GameDocumentIssue,
  GameDocumentResult,
  GameEntity,
  GameEntityKind,
  GameAssetSource,
  GameScene,
  GameSceneTerrain,
  HazardEntryEdge,
  HazardMotionProfile,
  TerrainKind,
  Direction,
  PrimitiveVisualComponent,
  Size2,
  TransformComponent,
  Vector2,
  VisualComponent,
} from "./types";

const ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const HEX_COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;
const ARCADE_TIMER_MIN_DURATION_MS = 1000;
const ARCADE_TIMER_MAX_DURATION_MS = 300000;
const ARCADE_SPAWNER_MIN_INTERVAL_MS = 250;
const ARCADE_SPAWNER_MAX_INTERVAL_MS = 5000;
const ARCADE_PROJECTILE_MIN_SPEED_Y = -800;
const ARCADE_PROJECTILE_MAX_SPEED_Y = -30;
const ARCADE_PROJECTILE_MIN_COOLDOWN_MS = 100;
const ARCADE_PROJECTILE_MAX_COOLDOWN_MS = 2000;
const ARCADE_PATROL_MIN_SPEED = 10;
const ARCADE_PATROL_MAX_SPEED = 300;
const ARCADE_HAZARD_MIN_SPEED = 30;
const ARCADE_HAZARD_MAX_SPEED = 500;
const PRIVATE_IMAGE_PREVIEW_SRC_PATTERNS = [
  "/storage/v1/object/sign/image-previews/",
  "/image-previews/",
];

export const collectReferencedGameAssetIds = (
  document: GameDocument,
): Set<string> =>
  new Set([
    ...document.inventory.items.map((item) => item.assetId),
    ...document.scenes.flatMap((scene) => [
      ...scene.entities.flatMap((entity) => [
        ...(entity.components.visual?.mode === "asset"
          ? [entity.components.visual.assetId]
          : []),
        ...(entity.components.container
          ? [
              entity.components.container.closedAssetId,
              entity.components.container.openAssetId,
            ]
          : []),
      ]),
      ...Object.values(scene.terrain?.palette ?? {}).flatMap((entry) => [
        ...entry.baseAssetIds,
        ...(entry.overlayAssetIds ?? []),
      ]),
    ]),
    ...document.systems.flatMap((system) =>
      system.id === "arcade-loop" && system.presentation
        ? Object.values(system.presentation)
        : [],
    ),
  ]);
const COMPONENTS_BY_KIND: Record<
  GameEntityKind,
  Array<keyof EntityComponents>
> = {
  player: ["transform", "visual", "collider", "playerControl"],
  solid: ["transform", "visual", "collider", "solid"],
  collectible: ["transform", "visual", "collider", "collectible"],
  goal: ["transform", "collider", "goal"],
  hazard: ["transform", "visual", "collider", "hazard"],
  container: ["transform", "visual", "collider", "interaction", "container"],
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
        : readLiteral(document.engine, "pixi-top-down-v1", "engine", issues),
    engineVersion: readString(document.engineVersion, "engineVersion", issues),
    id: readId(document.id, "id", issues),
    title: readNonEmptyString(document.title, "title", issues),
    startSceneId: readId(document.startSceneId, "startSceneId", issues),
    metadata: normalizeMetadata(document.metadata, "metadata", issues),
    assets: normalizeAssets(document.assets, "assets", issues),
    scenes: normalizeScenes(document.scenes, "scenes", issues),
    systems: normalizeSystems(document.systems, "systems", issues),
    inventory: normalizeInventory(document.inventory, "inventory", issues),
  };

  adaptLegacyArcadeHazards(normalized, issues);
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

const adaptLegacyArcadeHazards = (
  document: GameDocument,
  issues: GameDocumentIssue[],
) => {
  document.systems.forEach((system, systemIndex) => {
    if (
      system.id !== "arcade-loop" ||
      system.hazards ||
      (system.mode !== "catch-avoid" && system.mode !== "dodge-collect")
    ) {
      return;
    }
    const avoidSpawners = document.scenes.flatMap((scene) =>
      scene.entities.filter(
        (entity) =>
          entity.components.arcadeObject?.role === "avoid" &&
          entity.components.spawner?.objectRole === "avoid" &&
          entity.components.fallingMotion !== undefined,
      ),
    );
    if (avoidSpawners.length === 0) {
      return;
    }
    if (avoidSpawners.length !== 1) {
      addIssue(
        issues,
        `systems[${systemIndex}].hazards`,
        "invalid_value",
        "Legacy arcade documents must contain exactly one avoid spawner.",
      );
      return;
    }
    const entity = avoidSpawners[0];
    const spawner = entity.components.spawner!;
    const motion = entity.components.fallingMotion!;
    if (spawner.maxActive !== 1) {
      addIssue(
        issues,
        `systems[${systemIndex}].hazards`,
        "invalid_value",
        "Legacy hazard active limit must match its one-member static pool.",
      );
      return;
    }
    const hazardTypeId = `${entity.id}-type`;
    system.hazards = {
      seed: `${spawner.seed}-hazard-schedule`,
      poolCapacity: 1,
      types: [
        {
          id: hazardTypeId,
          label: entity.name,
          baseSpeed: motion.speedY,
          speedVariation: 0,
          spawnWeight: 1,
          allowedEntries: ["top"],
          motionProfiles: ["straight"],
        },
      ],
      pool: [{ entityId: entity.id, hazardTypeId }],
    };
  });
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
      documentVersion: 1,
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
    documentVersion: readIntegerInRange(
      input.documentVersion,
      `${path}.documentVersion`,
      1,
      1000000,
      issues,
    ),
  };
};

const normalizeInventory = (
  input: unknown,
  path: string,
  issues: GameDocumentIssue[],
): GameDocument["inventory"] => {
  if (input === undefined) {
    return { items: [] };
  }

  if (!isRecord(input)) {
    addIssue(issues, path, "invalid_type", "Inventory must be an object.");
    return { items: [] };
  }

  if (!Array.isArray(input.items)) {
    addIssue(
      issues,
      `${path}.items`,
      "invalid_type",
      "Inventory items must be an array.",
    );
    return { items: [] };
  }

  const seenItemIds = new Set<string>();

  return {
    items: input.items.map((itemInput, index) => {
      const itemPath = `${path}.items[${index}]`;
      if (!isRecord(itemInput)) {
        addIssue(
          issues,
          itemPath,
          "invalid_type",
          "Inventory item must be an object.",
        );
        return {
          id: "",
          name: "",
          assetId: "",
        };
      }

      const id = readId(itemInput.id, `${itemPath}.id`, issues);
      checkDuplicate(id, seenItemIds, `${itemPath}.id`, issues);

      return {
        id,
        name: readNonEmptyString(itemInput.name, `${itemPath}.name`, issues),
        assetId: readId(itemInput.assetId, `${itemPath}.assetId`, issues),
        ...(itemInput.description === undefined
          ? {}
          : {
              description: readNonEmptyString(
                itemInput.description,
                `${itemPath}.description`,
                issues,
              ),
            }),
      };
    }),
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

    const src = readNonEmptyString(assetInput.src, `${assetPath}.src`, issues);
    if (isPrivateImagePreviewSrc(src)) {
      addIssue(
        issues,
        `${assetPath}.src`,
        "private_preview_asset",
        "Asset src must not reference a private image preview.",
      );
    }

    return {
      id,
      kind,
      src,
      animations: normalizeAssetAnimations(
        assetInput.animations,
        `${assetPath}.animations`,
        issues,
      ),
      ...(assetInput.source === undefined
        ? {}
        : {
            source: normalizeAssetSource(
              assetInput.source,
              `${assetPath}.source`,
              issues,
            ),
          }),
    };
  });
};

const normalizeAssetSource = (
  input: unknown,
  path: string,
  issues: GameDocumentIssue[],
): GameAssetSource => {
  if (!isRecord(input)) {
    addIssue(issues, path, "invalid_type", "Asset source must be an object.");
    return { type: "bundled" };
  }

  const sourceType = readAssetSourceType(input.type, `${path}.type`, issues);
  const storageBucket =
    input.storageBucket === undefined
      ? undefined
      : readGameAssetStorageBucket(
          input.storageBucket,
          `${path}.storageBucket`,
          issues,
        );
  if (sourceType === "project-generated" && storageBucket !== "game-assets") {
    addIssue(
      issues,
      `${path}.storageBucket`,
      "missing_source_storage_bucket",
      "Project-generated assets must record the public game-assets bucket.",
    );
  }

  return {
    type: sourceType,
    ...(storageBucket === undefined ? {} : { storageBucket }),
    ...(input.role === undefined
      ? {}
      : { role: readAssetSourceRole(input.role, `${path}.role`, issues) }),
    ...(input.catalogAssetId === undefined
      ? {}
      : {
          catalogAssetId: readId(
            input.catalogAssetId,
            `${path}.catalogAssetId`,
            issues,
          ),
        }),
    ...(input.packId === undefined
      ? {}
      : { packId: readId(input.packId, `${path}.packId`, issues) }),
    ...(input.styleContract === undefined
      ? {}
      : {
          styleContract: readAssetStyleContract(
            input.styleContract,
            `${path}.styleContract`,
            issues,
          ),
        }),
  };
};

const isPrivateImagePreviewSrc = (src: string): boolean =>
  collectDecodedSrcCandidates(src).some((candidate) =>
    PRIVATE_IMAGE_PREVIEW_SRC_PATTERNS.some((pattern) =>
      candidate.includes(pattern),
    ),
  );

const collectDecodedSrcCandidates = (src: string): string[] => {
  const candidates = new Set([src]);

  addDecodedSrcCandidate(candidates, src);
  try {
    const pathname = new URL(src, "https://future-maker.local").pathname;
    candidates.add(pathname);
    addDecodedSrcCandidate(candidates, pathname);
  } catch {
    // Keep the raw string checks when URL parsing is unavailable for the input.
  }

  return [...candidates];
};

const addDecodedSrcCandidate = (
  candidates: Set<string>,
  value: string,
): void => {
  try {
    candidates.add(decodeURIComponent(value));
  } catch {
    candidates.add(value);
  }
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

    const framesPath = `${animationPath}.frames`;
    const frames = readStringArray(animationInput.frames, framesPath, issues);
    frames.forEach((frame, frameIndex) => {
      if (isPrivateImagePreviewSrc(frame)) {
        addIssue(
          issues,
          `${framesPath}[${frameIndex}]`,
          "private_preview_asset",
          "Asset animation frame must not reference a private image preview.",
        );
      }
    });

    return {
      name: readId(animationInput.name, `${animationPath}.name`, issues),
      frames,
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
    const entities = normalizeEntities(
      sceneInput.entities,
      `${scenePath}.entities`,
      issues,
    );

    return {
      id,
      name: readNonEmptyString(sceneInput.name, `${scenePath}.name`, issues),
      themeId:
        sceneInput.themeId === undefined
          ? "day-forest"
          : readId(sceneInput.themeId, `${scenePath}.themeId`, issues),
      world: normalizeWorld(sceneInput.world, `${scenePath}.world`, issues),
      ...(sceneInput.terrain === undefined
        ? {}
        : {
            terrain: normalizeTerrain(
              sceneInput.terrain,
              `${scenePath}.terrain`,
              issues,
            ),
          }),
      entities,
      spawns:
        sceneInput.spawns === undefined
          ? deriveDefaultSpawns(entities)
          : normalizeSpawns(sceneInput.spawns, `${scenePath}.spawns`, issues),
      exits:
        sceneInput.exits === undefined
          ? []
          : normalizeExits(sceneInput.exits, `${scenePath}.exits`, issues),
    };
  });
};

const deriveDefaultSpawns = (entities: GameEntity[]): GameScene["spawns"] => {
  const player = entities.find((entity) => entity.kind === "player");

  return [
    {
      id: "player-start",
      position: {
        ...(player?.components.transform?.position ?? { x: 0, y: 0 }),
      },
      facing: "down",
    },
  ];
};

const normalizeSpawns = (
  input: unknown,
  path: string,
  issues: GameDocumentIssue[],
): GameScene["spawns"] => {
  if (!Array.isArray(input) || input.length === 0) {
    addIssue(
      issues,
      path,
      "invalid_type",
      "Scene spawns must be a non-empty array.",
    );
    return [];
  }

  const seenSpawnIds = new Set<string>();

  return input.map((spawnInput, index) => {
    const spawnPath = `${path}[${index}]`;
    if (!isRecord(spawnInput)) {
      addIssue(issues, spawnPath, "invalid_type", "Spawn must be an object.");
      return {
        id: "",
        position: { x: 0, y: 0 },
        facing: "down",
      };
    }

    const id = readId(spawnInput.id, `${spawnPath}.id`, issues);
    checkDuplicate(id, seenSpawnIds, `${spawnPath}.id`, issues);

    return {
      id,
      position: normalizeVector(
        spawnInput.position,
        `${spawnPath}.position`,
        issues,
      ),
      facing: readDirection(spawnInput.facing, `${spawnPath}.facing`, issues),
    };
  });
};

const normalizeExits = (
  input: unknown,
  path: string,
  issues: GameDocumentIssue[],
): GameScene["exits"] => {
  if (!Array.isArray(input)) {
    addIssue(issues, path, "invalid_type", "Scene exits must be an array.");
    return [];
  }

  const seenExitIds = new Set<string>();

  return input.map((exitInput, index) => {
    const exitPath = `${path}[${index}]`;
    if (!isRecord(exitInput)) {
      addIssue(issues, exitPath, "invalid_type", "Exit must be an object.");
      return {
        id: "",
        position: { x: 0, y: 0 },
        size: { width: 0, height: 0 },
      };
    }

    const id = readId(exitInput.id, `${exitPath}.id`, issues);
    checkDuplicate(id, seenExitIds, `${exitPath}.id`, issues);

    return {
      id,
      position: normalizeVector(
        exitInput.position,
        `${exitPath}.position`,
        issues,
      ),
      size: normalizeSize(exitInput.size, `${exitPath}.size`, issues),
      ...(exitInput.targetSceneId === undefined
        ? {}
        : {
            targetSceneId: readId(
              exitInput.targetSceneId,
              `${exitPath}.targetSceneId`,
              issues,
            ),
          }),
      ...(exitInput.targetSpawnId === undefined
        ? {}
        : {
            targetSpawnId: readId(
              exitInput.targetSpawnId,
              `${exitPath}.targetSpawnId`,
              issues,
            ),
          }),
      ...(exitInput.facingAfterTransition === undefined
        ? {}
        : {
            facingAfterTransition: readDirection(
              exitInput.facingAfterTransition,
              `${exitPath}.facingAfterTransition`,
              issues,
            ),
          }),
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

const normalizeTerrain = (
  input: unknown,
  path: string,
  issues: GameDocumentIssue[],
): GameSceneTerrain => {
  if (!isRecord(input)) {
    addIssue(issues, path, "invalid_type", "Scene terrain must be an object.");
    return {
      tileSize: 0,
      layer: 0,
      rows: [],
      palette: {},
    };
  }

  const rows = readStringArray(input.rows, `${path}.rows`, issues);
  if (rows.length === 0) {
    addIssue(
      issues,
      `${path}.rows`,
      "invalid_type",
      "Terrain rows must be a non-empty array.",
    );
  }

  const expectedRowLength = rows[0]?.length ?? 0;
  rows.forEach((row, index) => {
    if (row.length === 0) {
      addIssue(
        issues,
        `${path}.rows[${index}]`,
        "empty_string",
        "Terrain rows must not be empty.",
      );
    }
    if (expectedRowLength > 0 && row.length !== expectedRowLength) {
      addIssue(
        issues,
        `${path}.rows[${index}]`,
        "invalid_size",
        "Terrain rows must all have the same width.",
      );
    }
  });

  return {
    tileSize: readPositiveNumber(input.tileSize, `${path}.tileSize`, issues),
    layer:
      input.layer === undefined
        ? -100
        : readIntegerInRange(input.layer, `${path}.layer`, -1000, 1000, issues),
    rows,
    palette: normalizeTerrainPalette(input.palette, `${path}.palette`, issues),
  };
};

const normalizeTerrainPalette = (
  input: unknown,
  path: string,
  issues: GameDocumentIssue[],
): GameSceneTerrain["palette"] => {
  if (!isRecord(input)) {
    addIssue(
      issues,
      path,
      "invalid_type",
      "Terrain palette must be an object.",
    );
    return {};
  }

  return Object.fromEntries(
    Object.entries(input).map(([symbol, paletteInput]) => {
      if (symbol.length !== 1) {
        addIssue(
          issues,
          `${path}.${symbol}`,
          "invalid_id",
          "Terrain palette symbols must be a single character.",
        );
      }

      return [
        symbol,
        normalizeTerrainPaletteEntry(paletteInput, `${path}.${symbol}`, issues),
      ];
    }),
  );
};

const normalizeTerrainPaletteEntry = (
  input: unknown,
  path: string,
  issues: GameDocumentIssue[],
): GameSceneTerrain["palette"][string] => {
  if (!isRecord(input)) {
    addIssue(
      issues,
      path,
      "invalid_type",
      "Terrain palette entries must be objects.",
    );
    return {
      terrain: "blocked",
      walkable: false,
      baseAssetIds: [],
    };
  }

  const baseAssetIds = readIdArray(
    input.baseAssetIds,
    `${path}.baseAssetIds`,
    issues,
  );
  if (baseAssetIds.length === 0) {
    addIssue(
      issues,
      `${path}.baseAssetIds`,
      "invalid_type",
      "Terrain palette entries must include at least one base asset.",
    );
  }

  return {
    terrain: readTerrainKind(input.terrain, `${path}.terrain`, issues),
    walkable: readBoolean(input.walkable, `${path}.walkable`, issues),
    baseAssetIds,
    ...(input.overlayAssetIds === undefined
      ? {}
      : {
          overlayAssetIds: readIdArray(
            input.overlayAssetIds,
            `${path}.overlayAssetIds`,
            issues,
          ),
        }),
    ...(input.connectsTo === undefined
      ? {}
      : {
          connectsTo: readTerrainKindArray(
            input.connectsTo,
            `${path}.connectsTo`,
            issues,
          ),
        }),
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
    ...(input.arcadeObject !== undefined
      ? {
          arcadeObject: normalizeArcadeObject(
            input.arcadeObject,
            `${path}.arcadeObject`,
            issues,
          ),
        }
      : {}),
    ...(input.fallingMotion !== undefined
      ? {
          fallingMotion: normalizeFallingMotion(
            input.fallingMotion,
            `${path}.fallingMotion`,
            issues,
          ),
        }
      : {}),
    ...(input.spawner !== undefined
      ? {
          spawner: normalizeSpawner(input.spawner, `${path}.spawner`, issues),
        }
      : {}),
    ...(input.projectileMotion !== undefined
      ? {
          projectileMotion: normalizeProjectileMotion(
            input.projectileMotion,
            `${path}.projectileMotion`,
            issues,
          ),
        }
      : {}),
    ...(input.patrolMotion !== undefined
      ? {
          patrolMotion: normalizePatrolMotion(
            input.patrolMotion,
            `${path}.patrolMotion`,
            issues,
          ),
        }
      : {}),
    ...(input.checkpoint !== undefined
      ? {
          checkpoint: normalizeCheckpoint(
            input.checkpoint,
            `${path}.checkpoint`,
            issues,
          ),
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
    ...(input.container !== undefined
      ? {
          container: normalizeContainer(
            input.container,
            `${path}.container`,
            issues,
          ),
        }
      : {}),
    ...(input.inventoryPickup !== undefined
      ? {
          inventoryPickup: normalizeInventoryPickup(
            input.inventoryPickup,
            `${path}.inventoryPickup`,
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
        : readIntegerInRange(input.layer, `${path}.layer`, -1001, 1000, issues),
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
    ...(input.jumpVisualHeight === undefined
      ? {}
      : {
          jumpVisualHeight: readNumberInRange(
            input.jumpVisualHeight,
            `${path}.jumpVisualHeight`,
            0,
            160,
            issues,
          ),
        }),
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

  return {
    ...(input.targetSceneId === undefined
      ? {}
      : {
          targetSceneId: readId(
            input.targetSceneId,
            `${path}.targetSceneId`,
            issues,
          ),
        }),
    ...(input.targetSpawnId === undefined
      ? {}
      : {
          targetSpawnId: readId(
            input.targetSpawnId,
            `${path}.targetSpawnId`,
            issues,
          ),
        }),
    ...(input.requiredItemId === undefined
      ? {}
      : {
          requiredItemId: readId(
            input.requiredItemId,
            `${path}.requiredItemId`,
            issues,
          ),
        }),
    ...(input.lockedPrompt === undefined
      ? {}
      : {
          lockedPrompt: readNonEmptyString(
            input.lockedPrompt,
            `${path}.lockedPrompt`,
            issues,
          ),
        }),
    ...(input.successPrompt === undefined
      ? {}
      : {
          successPrompt: readNonEmptyString(
            input.successPrompt,
            `${path}.successPrompt`,
            issues,
          ),
        }),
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

  const effect =
    input.effect === "restart" || input.effect === "lose-life"
      ? input.effect
      : "restart";
  if (input.effect !== "restart" && input.effect !== "lose-life") {
    addIssue(
      issues,
      `${path}.effect`,
      "invalid_value",
      "Hazard effect must be restart or lose-life.",
    );
  }

  return {
    effect,
  };
};

const normalizeArcadeObject = (
  input: unknown,
  path: string,
  issues: GameDocumentIssue[],
): EntityComponents["arcadeObject"] => {
  if (!isRecord(input)) {
    addIssue(issues, path, "invalid_type", "Arcade object must be an object.");
    return {
      role: "catch",
      scoreDelta: 0,
      lifeDelta: 0,
      resetOnContact: false,
    };
  }

  const role =
    input.role === "catch" || input.role === "avoid" ? input.role : "catch";
  if (input.role !== "catch" && input.role !== "avoid") {
    addIssue(
      issues,
      `${path}.role`,
      "invalid_value",
      "Arcade object role must be catch or avoid.",
    );
  }

  return {
    role,
    scoreDelta: readIntegerInRange(
      input.scoreDelta,
      `${path}.scoreDelta`,
      -999,
      999,
      issues,
    ),
    lifeDelta: readIntegerInRange(
      input.lifeDelta,
      `${path}.lifeDelta`,
      -9,
      9,
      issues,
    ),
    resetOnContact: readBoolean(
      input.resetOnContact,
      `${path}.resetOnContact`,
      issues,
    ),
  };
};

const normalizeFallingMotion = (
  input: unknown,
  path: string,
  issues: GameDocumentIssue[],
): EntityComponents["fallingMotion"] => {
  if (!isRecord(input)) {
    addIssue(issues, path, "invalid_type", "Falling motion must be an object.");
    return {
      speedY: 0,
      resetY: 0,
      bottomY: 0,
      laneX: 0,
    };
  }

  return {
    speedY: readNumberInRange(input.speedY, `${path}.speedY`, 30, 500, issues),
    resetY: readNumberInRange(
      input.resetY,
      `${path}.resetY`,
      -1000,
      10000,
      issues,
    ),
    bottomY: readNumberInRange(
      input.bottomY,
      `${path}.bottomY`,
      1,
      10000,
      issues,
    ),
    laneX: readNumberInRange(
      input.laneX,
      `${path}.laneX`,
      -1000,
      10000,
      issues,
    ),
  };
};

const normalizeSpawner = (
  input: unknown,
  path: string,
  issues: GameDocumentIssue[],
): EntityComponents["spawner"] => {
  if (!isRecord(input)) {
    addIssue(issues, path, "invalid_type", "Spawner must be an object.");
    return {
      seed: "",
      intervalMs: ARCADE_SPAWNER_MIN_INTERVAL_MS,
      maxActive: 1,
      lanes: [0],
      objectRole: "catch",
      allowedEntries: ["top"],
      motionProfiles: ["straight"],
      weaveAmplitude: 32,
      weaveFrequency: 0.5,
    };
  }

  const allowedEntries = normalizeHazardEntryEdges(
    input.allowedEntries,
    `${path}.allowedEntries`,
    issues,
  );
  const motionProfiles = normalizeHazardMotionProfiles(
    input.motionProfiles,
    `${path}.motionProfiles`,
    issues,
  );
  if (
    allowedEntries.some(
      (entry) =>
        !motionProfiles.some((profile) =>
          isHazardMotionProfileCompatible(entry, profile),
        ),
    )
  ) {
    addIssue(
      issues,
      `${path}.motionProfiles`,
      "invalid_value",
      "Every entry edge must have at least one motion profile that enters and leaves the world.",
    );
  }
  if (
    motionProfiles.some(
      (profile) =>
        !allowedEntries.some((entry) =>
          isHazardMotionProfileCompatible(entry, profile),
        ),
    )
  ) {
    addIssue(
      issues,
      `${path}.motionProfiles`,
      "invalid_value",
      "Every motion profile must support at least one configured entry edge.",
    );
  }

  return {
    seed: readNonEmptyString(input.seed, `${path}.seed`, issues),
    intervalMs: readIntegerInRange(
      input.intervalMs,
      `${path}.intervalMs`,
      ARCADE_SPAWNER_MIN_INTERVAL_MS,
      ARCADE_SPAWNER_MAX_INTERVAL_MS,
      issues,
    ),
    maxActive: readIntegerInRange(
      input.maxActive,
      `${path}.maxActive`,
      1,
      30,
      issues,
    ),
    lanes: normalizeSpawnerLanes(input.lanes, `${path}.lanes`, issues),
    objectRole: readSpawnerObjectRole(
      input.objectRole,
      `${path}.objectRole`,
      issues,
    ),
    allowedEntries,
    motionProfiles,
    weaveAmplitude:
      input.weaveAmplitude === undefined
        ? 32
        : readNumberInRange(
            input.weaveAmplitude,
            `${path}.weaveAmplitude`,
            16,
            96,
            issues,
          ),
    weaveFrequency:
      input.weaveFrequency === undefined
        ? 0.5
        : readNumberInRange(
            input.weaveFrequency,
            `${path}.weaveFrequency`,
            0.2,
            1.5,
            issues,
          ),
  };
};

const normalizeHazardEntryEdges = (
  input: unknown,
  path: string,
  issues: GameDocumentIssue[],
): HazardEntryEdge[] => {
  if (input === undefined) {
    return ["top"];
  }
  if (!Array.isArray(input) || input.length === 0 || input.length > 3) {
    addIssue(
      issues,
      path,
      "invalid_value",
      "Allowed entries must contain one through three supported edges.",
    );
    return ["top"];
  }

  const entries = input.map((value, index): HazardEntryEdge => {
    if (value === "top" || value === "left" || value === "right") {
      return value;
    }
    addIssue(
      issues,
      `${path}[${index}]`,
      "invalid_value",
      "Hazard entry edge must be top, left, or right.",
    );
    return "top";
  });
  if (new Set(entries).size !== entries.length) {
    addIssue(
      issues,
      path,
      "invalid_value",
      "Hazard entry edges must be unique.",
    );
  }
  return entries;
};

const normalizeHazardMotionProfiles = (
  input: unknown,
  path: string,
  issues: GameDocumentIssue[],
): HazardMotionProfile[] => {
  if (input === undefined) {
    return ["straight"];
  }
  if (!Array.isArray(input) || input.length === 0 || input.length > 4) {
    addIssue(
      issues,
      path,
      "invalid_value",
      "Motion profiles must contain one through four supported values.",
    );
    return ["straight"];
  }

  const profiles = input.map((value, index): HazardMotionProfile => {
    if (
      value === "straight" ||
      value === "diagonal" ||
      value === "weave" ||
      value === "horizontal-sweep"
    ) {
      return value;
    }
    addIssue(
      issues,
      `${path}[${index}]`,
      "invalid_value",
      "Hazard motion profile is not supported.",
    );
    return "straight";
  });
  if (new Set(profiles).size !== profiles.length) {
    addIssue(issues, path, "invalid_value", "Motion profiles must be unique.");
  }
  return profiles;
};

const isHazardMotionProfileCompatible = (
  entry: HazardEntryEdge,
  profile: HazardMotionProfile,
): boolean =>
  entry === "top"
    ? profile === "straight" || profile === "diagonal" || profile === "weave"
    : profile === "straight" ||
      profile === "diagonal" ||
      profile === "horizontal-sweep";

const normalizeSpawnerLanes = (
  input: unknown,
  path: string,
  issues: GameDocumentIssue[],
): number[] => {
  if (!Array.isArray(input) || input.length === 0) {
    addIssue(
      issues,
      path,
      "invalid_type",
      "Spawner lanes must be a non-empty array.",
    );
    return [0];
  }

  if (input.length > 12) {
    addIssue(
      issues,
      path,
      "invalid_range",
      "Spawner lanes must include no more than 12 lanes.",
    );
  }

  return input.map((lane, index) =>
    readNumberInRange(lane, `${path}[${index}]`, -1000, 10000, issues),
  );
};

const readSpawnerObjectRole = (
  input: unknown,
  path: string,
  issues: GameDocumentIssue[],
): "catch" | "avoid" => {
  if (input !== "catch" && input !== "avoid") {
    addIssue(
      issues,
      path,
      "invalid_value",
      "Spawner objectRole must be catch or avoid.",
    );
    return "catch";
  }

  return input;
};

const normalizeProjectileMotion = (
  input: unknown,
  path: string,
  issues: GameDocumentIssue[],
): EntityComponents["projectileMotion"] => {
  if (!isRecord(input)) {
    addIssue(
      issues,
      path,
      "invalid_type",
      "Projectile motion must be an object.",
    );
    return {
      speedY: ARCADE_PROJECTILE_MAX_SPEED_Y,
      cooldownMs: ARCADE_PROJECTILE_MIN_COOLDOWN_MS,
      spawnOffset: { x: 0, y: 0 },
      maxActive: 1,
      targetRole: "avoid",
    };
  }

  return {
    speedY: readNumberInRange(
      input.speedY,
      `${path}.speedY`,
      ARCADE_PROJECTILE_MIN_SPEED_Y,
      ARCADE_PROJECTILE_MAX_SPEED_Y,
      issues,
    ),
    cooldownMs: readIntegerInRange(
      input.cooldownMs,
      `${path}.cooldownMs`,
      ARCADE_PROJECTILE_MIN_COOLDOWN_MS,
      ARCADE_PROJECTILE_MAX_COOLDOWN_MS,
      issues,
    ),
    spawnOffset: normalizeProjectileSpawnOffset(
      input.spawnOffset,
      `${path}.spawnOffset`,
      issues,
    ),
    maxActive: readIntegerInRange(
      input.maxActive,
      `${path}.maxActive`,
      1,
      5,
      issues,
    ),
    targetRole: readProjectileTargetRole(
      input.targetRole,
      `${path}.targetRole`,
      issues,
    ),
  };
};

const normalizeProjectileSpawnOffset = (
  input: unknown,
  path: string,
  issues: GameDocumentIssue[],
): Vector2 => {
  if (!isRecord(input)) {
    addIssue(
      issues,
      path,
      "invalid_type",
      "Projectile offset must be an object.",
    );
    return { x: 0, y: 0 };
  }

  return {
    x: readNumberInRange(input.x, `${path}.x`, -256, 256, issues),
    y: readNumberInRange(input.y, `${path}.y`, -256, 256, issues),
  };
};

const readProjectileTargetRole = (
  input: unknown,
  path: string,
  issues: GameDocumentIssue[],
): "catch" | "avoid" => {
  if (input !== "catch" && input !== "avoid") {
    addIssue(
      issues,
      path,
      "invalid_value",
      "Projectile targetRole must be catch or avoid.",
    );
    return "avoid";
  }

  return input;
};

const normalizePatrolMotion = (
  input: unknown,
  path: string,
  issues: GameDocumentIssue[],
): EntityComponents["patrolMotion"] => {
  if (!isRecord(input)) {
    addIssue(issues, path, "invalid_type", "Patrol motion must be an object.");
    return {
      axis: "horizontal",
      speed: ARCADE_PATROL_MIN_SPEED,
      min: 0,
      max: 1,
    };
  }

  const min = readNumberInRange(
    input.min,
    `${path}.min`,
    -10000,
    10000,
    issues,
  );
  const max = readNumberInRange(
    input.max,
    `${path}.max`,
    -10000,
    10000,
    issues,
  );
  if (min >= max) {
    addIssue(
      issues,
      `${path}.max`,
      "invalid_range",
      "Patrol motion max must be greater than min.",
    );
  }

  return {
    axis: readPatrolAxis(input.axis, `${path}.axis`, issues),
    speed: readNumberInRange(
      input.speed,
      `${path}.speed`,
      ARCADE_PATROL_MIN_SPEED,
      ARCADE_PATROL_MAX_SPEED,
      issues,
    ),
    min,
    max,
  };
};

const readPatrolAxis = (
  input: unknown,
  path: string,
  issues: GameDocumentIssue[],
): "horizontal" | "vertical" => {
  if (input !== "horizontal" && input !== "vertical") {
    addIssue(
      issues,
      path,
      "invalid_value",
      "Patrol axis must be horizontal or vertical.",
    );
    return "horizontal";
  }

  return input;
};

const normalizeCheckpoint = (
  input: unknown,
  path: string,
  issues: GameDocumentIssue[],
): EntityComponents["checkpoint"] => {
  if (!isRecord(input)) {
    addIssue(issues, path, "invalid_type", "Checkpoint must be an object.");
    return {
      checkpointId: "",
      spawnId: "",
    };
  }

  return {
    checkpointId: readId(input.checkpointId, `${path}.checkpointId`, issues),
    spawnId: readId(input.spawnId, `${path}.spawnId`, issues),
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
    action: readInteractionAction(input.action, `${path}.action`, issues),
  };
};

const normalizeContainer = (
  input: unknown,
  path: string,
  issues: GameDocumentIssue[],
): EntityComponents["container"] => {
  if (!isRecord(input)) {
    addIssue(issues, path, "invalid_type", "Container must be an object.");
    return {
      closedAssetId: "",
      openAssetId: "",
      rewardItemIds: [],
    };
  }

  return {
    closedAssetId: readId(input.closedAssetId, `${path}.closedAssetId`, issues),
    openAssetId: readId(input.openAssetId, `${path}.openAssetId`, issues),
    rewardItemIds: readIdArray(
      input.rewardItemIds,
      `${path}.rewardItemIds`,
      issues,
    ),
  };
};

const normalizeInventoryPickup = (
  input: unknown,
  path: string,
  issues: GameDocumentIssue[],
): EntityComponents["inventoryPickup"] => {
  if (!isRecord(input)) {
    addIssue(
      issues,
      path,
      "invalid_type",
      "Inventory pickup must be an object.",
    );
    return {
      itemId: "",
    };
  }

  return {
    itemId: readId(input.itemId, `${path}.itemId`, issues),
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

      if (systemInput.id === "arcade-loop") {
        return normalizeArcadeLoopSystem(systemInput, systemPath, issues);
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

const normalizeArcadeLoopSystem = (
  input: Record<string, unknown>,
  path: string,
  issues: GameDocumentIssue[],
): GameDocument["systems"][number] => {
  const score = normalizeArcadeScore(input.score, `${path}.score`, issues);
  const lives = normalizeArcadeLives(input.lives, `${path}.lives`, issues);
  validateArcadeBounds(score, `${path}.score`, issues);
  validateArcadeBounds(lives, `${path}.lives`, issues);

  return {
    id: "arcade-loop",
    enabled: readBoolean(input.enabled, `${path}.enabled`, issues),
    mode: readArcadeLoopMode(input.mode, `${path}.mode`, issues),
    score,
    lives,
    retry: normalizeArcadeRetry(input.retry, `${path}.retry`, issues),
    ...(input.timer === undefined
      ? {}
      : { timer: normalizeArcadeTimer(input.timer, `${path}.timer`, issues) }),
    ...(input.difficulty === undefined
      ? {}
      : {
          difficulty: normalizeArcadeDifficulty(
            input.difficulty,
            `${path}.difficulty`,
            issues,
          ),
        }),
    ...(input.checkpoints === undefined
      ? {}
      : {
          checkpoints: normalizeArcadeCheckpoints(
            input.checkpoints,
            `${path}.checkpoints`,
            issues,
          ),
        }),
    ...(input.hazards === undefined
      ? {}
      : {
          hazards: normalizeArcadeHazardConfiguration(
            input.hazards,
            `${path}.hazards`,
            issues,
          ),
        }),
    ...(input.presentation === undefined
      ? {}
      : {
          presentation: normalizeArcadePresentation(
            input.presentation,
            `${path}.presentation`,
            issues,
          ),
        }),
  };
};

const normalizeArcadeHazardConfiguration = (
  input: unknown,
  path: string,
  issues: GameDocumentIssue[],
): ArcadeHazardConfiguration => {
  if (!isRecord(input)) {
    addIssue(
      issues,
      path,
      "invalid_type",
      "Arcade hazard configuration must be an object.",
    );
    return {
      seed: "",
      poolCapacity: 1,
      types: [],
      pool: [],
    };
  }

  const types = Array.isArray(input.types)
    ? input.types.map((typeInput, index) =>
        normalizeArcadeHazardType(typeInput, `${path}.types[${index}]`, issues),
      )
    : (addIssue(
        issues,
        `${path}.types`,
        "invalid_type",
        "Arcade hazard types must be an array.",
      ),
      []);
  const pool = Array.isArray(input.pool)
    ? input.pool.map((memberInput, index) =>
        normalizeArcadeHazardPoolMember(
          memberInput,
          `${path}.pool[${index}]`,
          issues,
        ),
      )
    : (addIssue(
        issues,
        `${path}.pool`,
        "invalid_type",
        "Arcade hazard pool must be an array.",
      ),
      []);
  if (types.length < 1 || types.length > 3) {
    addIssue(
      issues,
      `${path}.types`,
      "invalid_value",
      "Arcade hazard configuration must contain one through three types.",
    );
  }
  if (pool.length < 1 || pool.length > 5) {
    addIssue(
      issues,
      `${path}.pool`,
      "invalid_value",
      "Arcade hazard pool must contain one through five members.",
    );
  }

  return {
    seed: readNonEmptyString(input.seed, `${path}.seed`, issues),
    poolCapacity: readIntegerInRange(
      input.poolCapacity,
      `${path}.poolCapacity`,
      1,
      5,
      issues,
    ),
    types,
    pool,
    ...(input.tuning === undefined
      ? {}
      : {
          tuning: normalizeArcadeHazardTuning(
            input.tuning,
            `${path}.tuning`,
            new Map(types.map((type) => [type.id, type.motionProfiles])),
            issues,
          ),
        }),
  };
};

const normalizeArcadeHazardTuning = (
  input: unknown,
  path: string,
  hazardTypeProfiles: Map<string, HazardMotionProfile[]>,
  issues: GameDocumentIssue[],
): NonNullable<ArcadeHazardConfiguration["tuning"]> => {
  if (!isRecord(input)) {
    addIssue(
      issues,
      path,
      "invalid_type",
      "Arcade hazard tuning must be an object.",
    );
    return {};
  }

  const frequencyMultiplier =
    input.frequencyMultiplier === undefined
      ? undefined
      : readNumberInRange(
          input.frequencyMultiplier,
          `${path}.frequencyMultiplier`,
          0.5,
          2,
          issues,
        );
  if (
    frequencyMultiplier !== undefined &&
    Math.abs(frequencyMultiplier * 10 - Math.round(frequencyMultiplier * 10)) >=
      Number.EPSILON * 16
  ) {
    addIssue(
      issues,
      `${path}.frequencyMultiplier`,
      "invalid_precision",
      "Arcade hazard frequency multiplier must use one-decimal increments.",
    );
  }

  const globalSpeedMultiplier =
    input.globalSpeedMultiplier === undefined
      ? undefined
      : readOneDecimalHazardMultiplier(
          input.globalSpeedMultiplier,
          `${path}.globalSpeedMultiplier`,
          "Arcade hazard global speed multiplier",
          issues,
        );
  const typeTuning =
    input.types === undefined
      ? undefined
      : normalizeArcadeHazardTypeTuning(
          input.types,
          `${path}.types`,
          hazardTypeProfiles,
          issues,
        );

  const movementVariety =
    input.movementVariety === undefined
      ? undefined
      : readArcadeHazardMovementVariety(
          input.movementVariety,
          `${path}.movementVariety`,
          issues,
        );

  return {
    ...(input.maxConcurrent === undefined
      ? {}
      : {
          maxConcurrent: readIntegerInRange(
            input.maxConcurrent,
            `${path}.maxConcurrent`,
            1,
            5,
            issues,
          ),
        }),
    ...(frequencyMultiplier === undefined ? {} : { frequencyMultiplier }),
    ...(globalSpeedMultiplier === undefined ? {} : { globalSpeedMultiplier }),
    ...(movementVariety === undefined ? {} : { movementVariety }),
    ...(typeTuning === undefined ? {} : { types: typeTuning }),
  };
};

const normalizeArcadeHazardTypeTuning = (
  input: unknown,
  path: string,
  hazardTypeProfiles: Map<string, HazardMotionProfile[]>,
  issues: GameDocumentIssue[],
): NonNullable<NonNullable<ArcadeHazardConfiguration["tuning"]>["types"]> => {
  if (!isRecord(input)) {
    addIssue(
      issues,
      path,
      "invalid_type",
      "Arcade hazard type tuning must be an object.",
    );
    return {};
  }

  return Object.fromEntries(
    Object.entries(input).map(([hazardTypeId, value]) => {
      const entryPath = `${path}.${hazardTypeId}`;
      const configuredProfiles = hazardTypeProfiles.get(hazardTypeId);
      if (!configuredProfiles) {
        addIssue(
          issues,
          entryPath,
          "invalid_value",
          "Arcade hazard tuning must reference an existing hazard type.",
        );
      }
      if (!isRecord(value)) {
        addIssue(
          issues,
          entryPath,
          "invalid_type",
          "Arcade hazard type tuning entry must be an object.",
        );
        return [hazardTypeId, {}];
      }
      const motionProfiles =
        value.motionProfiles === undefined
          ? undefined
          : readArcadeHazardMotionProfileSubset(
              value.motionProfiles,
              `${entryPath}.motionProfiles`,
              configuredProfiles ?? [],
              issues,
            );
      return [
        hazardTypeId,
        {
          ...(value.spawnWeight === undefined
            ? {}
            : {
                spawnWeight: readIntegerInRange(
                  value.spawnWeight,
                  `${entryPath}.spawnWeight`,
                  1,
                  5,
                  issues,
                ),
              }),
          ...(value.speedMultiplier === undefined
            ? {}
            : {
                speedMultiplier: readOneDecimalHazardMultiplier(
                  value.speedMultiplier,
                  `${entryPath}.speedMultiplier`,
                  "Arcade hazard type speed multiplier",
                  issues,
                ),
              }),
          ...(motionProfiles === undefined ? {} : { motionProfiles }),
        },
      ];
    }),
  );
};

const readArcadeHazardMovementVariety = (
  input: unknown,
  path: string,
  issues: GameDocumentIssue[],
): "straight-only" | "mixed" | "varied" => {
  if (input === "straight-only" || input === "mixed" || input === "varied") {
    return input;
  }
  addIssue(
    issues,
    path,
    "invalid_value",
    "Arcade hazard movement variety must be straight-only, mixed, or varied.",
  );
  return "straight-only";
};

const readArcadeHazardMotionProfileSubset = (
  input: unknown,
  path: string,
  configuredProfiles: HazardMotionProfile[],
  issues: GameDocumentIssue[],
): HazardMotionProfile[] => {
  if (!Array.isArray(input) || input.length === 0) {
    addIssue(
      issues,
      path,
      "invalid_value",
      "Arcade hazard motion profiles must be a non-empty array.",
    );
    return [];
  }
  const profiles = input.map((profile, index) => {
    if (
      typeof profile !== "string" ||
      !configuredProfiles.includes(profile as HazardMotionProfile)
    ) {
      addIssue(
        issues,
        `${path}[${index}]`,
        "invalid_value",
        "Arcade hazard motion profile must be configured for its hazard type.",
      );
      return "straight";
    }
    return profile as HazardMotionProfile;
  });
  if (new Set(profiles).size !== profiles.length) {
    addIssue(
      issues,
      path,
      "invalid_value",
      "Arcade hazard motion profiles must be unique.",
    );
  }
  return profiles;
};

const readOneDecimalHazardMultiplier = (
  input: unknown,
  path: string,
  label: string,
  issues: GameDocumentIssue[],
): number => {
  const value = readNumberInRange(input, path, 0.5, 2, issues);
  if (Math.abs(value * 10 - Math.round(value * 10)) >= Number.EPSILON * 16) {
    addIssue(
      issues,
      path,
      "invalid_precision",
      `${label} must use one-decimal increments.`,
    );
  }
  return value;
};

const normalizeArcadeHazardType = (
  input: unknown,
  path: string,
  issues: GameDocumentIssue[],
): ArcadeHazardConfiguration["types"][number] => {
  if (!isRecord(input)) {
    addIssue(
      issues,
      path,
      "invalid_type",
      "Arcade hazard type must be an object.",
    );
    return {
      id: "",
      label: "",
      baseSpeed: ARCADE_HAZARD_MIN_SPEED,
      speedVariation: 0,
      spawnWeight: 1,
      allowedEntries: ["top"],
      motionProfiles: ["straight"],
    };
  }
  if (input.allowedEntries === undefined) {
    addIssue(
      issues,
      `${path}.allowedEntries`,
      "invalid_type",
      "Arcade hazard type allowedEntries is required.",
    );
  }
  if (input.motionProfiles === undefined) {
    addIssue(
      issues,
      `${path}.motionProfiles`,
      "invalid_type",
      "Arcade hazard type motionProfiles is required.",
    );
  }

  return {
    id: readId(input.id, `${path}.id`, issues),
    label: readNonEmptyString(input.label, `${path}.label`, issues),
    baseSpeed: readNumberInRange(
      input.baseSpeed,
      `${path}.baseSpeed`,
      ARCADE_HAZARD_MIN_SPEED,
      ARCADE_HAZARD_MAX_SPEED,
      issues,
    ),
    speedVariation: readNumberInRange(
      input.speedVariation,
      `${path}.speedVariation`,
      0,
      0.25,
      issues,
    ),
    spawnWeight: readIntegerInRange(
      input.spawnWeight,
      `${path}.spawnWeight`,
      1,
      5,
      issues,
    ),
    allowedEntries: normalizeHazardEntryEdges(
      input.allowedEntries,
      `${path}.allowedEntries`,
      issues,
    ),
    motionProfiles: normalizeHazardMotionProfiles(
      input.motionProfiles,
      `${path}.motionProfiles`,
      issues,
    ),
  };
};

const normalizeArcadeHazardPoolMember = (
  input: unknown,
  path: string,
  issues: GameDocumentIssue[],
): ArcadeHazardConfiguration["pool"][number] => {
  if (!isRecord(input)) {
    addIssue(
      issues,
      path,
      "invalid_type",
      "Arcade hazard pool member must be an object.",
    );
    return { entityId: "", hazardTypeId: "" };
  }
  return {
    entityId: readId(input.entityId, `${path}.entityId`, issues),
    hazardTypeId: readId(input.hazardTypeId, `${path}.hazardTypeId`, issues),
  };
};

const normalizeArcadePresentation = (
  input: unknown,
  path: string,
  issues: GameDocumentIssue[],
): NonNullable<
  Extract<
    GameDocument["systems"][number],
    { id: "arcade-loop" }
  >["presentation"]
> => {
  if (!isRecord(input)) {
    addIssue(
      issues,
      path,
      "invalid_type",
      "Arcade presentation must be an object.",
    );
    return {};
  }

  return {
    ...normalizeOptionalAssetId(input, "catchEffectAssetId", path, issues),
    ...normalizeOptionalAssetId(input, "hazardWarningAssetId", path, issues),
    ...normalizeOptionalAssetId(input, "scoreIconAssetId", path, issues),
    ...normalizeOptionalAssetId(input, "livesIconAssetId", path, issues),
    ...normalizeOptionalAssetId(input, "timerIconAssetId", path, issues),
  };
};

const normalizeOptionalAssetId = <
  Key extends keyof NonNullable<
    Extract<
      GameDocument["systems"][number],
      { id: "arcade-loop" }
    >["presentation"]
  >,
>(
  input: Record<string, unknown>,
  key: Key,
  path: string,
  issues: GameDocumentIssue[],
): Partial<Record<Key, string>> =>
  input[key] === undefined
    ? {}
    : ({ [key]: readId(input[key], `${path}.${key}`, issues) } as Partial<
        Record<Key, string>
      >);

const readArcadeLoopMode = (
  value: unknown,
  path: string,
  issues: GameDocumentIssue[],
): "catch-avoid" | "dodge-collect" | "soft-shooter" | "maze-dot" => {
  if (
    value === "catch-avoid" ||
    value === "dodge-collect" ||
    value === "soft-shooter" ||
    value === "maze-dot"
  ) {
    return value;
  }

  addIssue(
    issues,
    path,
    "invalid_value",
    "Arcade mode must be catch-avoid, dodge-collect, soft-shooter, or maze-dot.",
  );
  return "catch-avoid";
};

const normalizeArcadeScore = (
  input: unknown,
  path: string,
  issues: GameDocumentIssue[],
) => {
  if (input === undefined) {
    return {
      start: 0,
      min: 0,
      max: 9999,
    };
  }

  if (!isRecord(input)) {
    addIssue(issues, path, "invalid_type", "Arcade score must be an object.");
    return {
      start: 0,
      min: 0,
      max: 9999,
    };
  }

  return {
    start: readIntegerInRange(input.start, `${path}.start`, 0, 9999, issues),
    min: readIntegerInRange(input.min, `${path}.min`, 0, 9999, issues),
    max: readIntegerInRange(input.max, `${path}.max`, 0, 9999, issues),
    ...(input.winScore === undefined
      ? {}
      : {
          winScore: readIntegerInRange(
            input.winScore,
            `${path}.winScore`,
            1,
            9999,
            issues,
          ),
        }),
  };
};

const normalizeArcadeLives = (
  input: unknown,
  path: string,
  issues: GameDocumentIssue[],
) => {
  if (input === undefined) {
    return {
      start: 3,
      min: 0,
      max: 3,
    };
  }

  if (!isRecord(input)) {
    addIssue(issues, path, "invalid_type", "Arcade lives must be an object.");
    return {
      start: 3,
      min: 0,
      max: 3,
    };
  }

  const min = readIntegerInRange(input.min, `${path}.min`, 0, 9, issues);
  if (min !== 0) {
    addIssue(
      issues,
      `${path}.min`,
      "invalid_value",
      "Arcade lives minimum must be zero.",
    );
  }

  return {
    start: readIntegerInRange(input.start, `${path}.start`, 1, 9, issues),
    min,
    max: readIntegerInRange(input.max, `${path}.max`, 1, 9, issues),
  };
};

const normalizeArcadeRetry = (
  input: unknown,
  path: string,
  issues: GameDocumentIssue[],
) => {
  if (input === undefined) {
    return {
      enabled: true as const,
    };
  }

  if (!isRecord(input)) {
    addIssue(issues, path, "invalid_type", "Arcade retry must be an object.");
    return {
      enabled: true as const,
    };
  }

  if (input.enabled !== true) {
    addIssue(
      issues,
      `${path}.enabled`,
      "invalid_value",
      "Arcade retry must be enabled.",
    );
  }

  return {
    enabled: true as const,
  };
};

const normalizeArcadeTimer = (
  input: unknown,
  path: string,
  issues: GameDocumentIssue[],
) => {
  if (!isRecord(input)) {
    addIssue(issues, path, "invalid_type", "Arcade timer must be an object.");
    return {
      durationMs: ARCADE_TIMER_MIN_DURATION_MS,
      endBehavior: "game-over" as const,
    };
  }

  const durationMs = readIntegerInRange(
    input.durationMs,
    `${path}.durationMs`,
    ARCADE_TIMER_MIN_DURATION_MS,
    ARCADE_TIMER_MAX_DURATION_MS,
    issues,
  );
  const warningMs =
    input.warningMs === undefined
      ? undefined
      : readIntegerInRange(
          input.warningMs,
          `${path}.warningMs`,
          0,
          durationMs,
          issues,
        );

  return {
    durationMs,
    endBehavior: readArcadeTimerEndBehavior(
      input.endBehavior,
      `${path}.endBehavior`,
      issues,
    ),
    ...(warningMs === undefined ? {} : { warningMs }),
  };
};

const readArcadeTimerEndBehavior = (
  input: unknown,
  path: string,
  issues: GameDocumentIssue[],
): "complete" | "game-over" => {
  if (input !== "complete" && input !== "game-over") {
    addIssue(
      issues,
      path,
      "invalid_value",
      "Arcade timer endBehavior must be complete or game-over.",
    );
    return "game-over";
  }

  return input;
};

const normalizeArcadeDifficulty = (
  input: unknown,
  path: string,
  issues: GameDocumentIssue[],
) => {
  if (!isRecord(input)) {
    addIssue(
      issues,
      path,
      "invalid_type",
      "Arcade difficulty must be an object.",
    );
    return {
      preset: "normal" as const,
      speedMultiplier: 1,
      spawnRateMultiplier: 1,
    };
  }

  return {
    preset: readArcadeDifficultyPreset(input.preset, `${path}.preset`, issues),
    speedMultiplier: readNumberInRange(
      input.speedMultiplier,
      `${path}.speedMultiplier`,
      0.5,
      2,
      issues,
    ),
    spawnRateMultiplier: readNumberInRange(
      input.spawnRateMultiplier,
      `${path}.spawnRateMultiplier`,
      0.5,
      2,
      issues,
    ),
  };
};

const readArcadeDifficultyPreset = (
  input: unknown,
  path: string,
  issues: GameDocumentIssue[],
): "very-easy" | "easy" | "normal" | "hard" | "very-hard" => {
  if (
    input !== "very-easy" &&
    input !== "easy" &&
    input !== "normal" &&
    input !== "hard" &&
    input !== "very-hard"
  ) {
    addIssue(
      issues,
      path,
      "invalid_value",
      "Arcade difficulty preset must be very-easy, easy, normal, hard, or very-hard.",
    );
    return "normal";
  }

  return input;
};

const normalizeArcadeCheckpoints = (
  input: unknown,
  path: string,
  issues: GameDocumentIssue[],
) => {
  if (!isRecord(input)) {
    addIssue(
      issues,
      path,
      "invalid_type",
      "Arcade checkpoints must be an object.",
    );
    return {
      enabled: false,
    };
  }

  return {
    enabled: readBoolean(input.enabled, `${path}.enabled`, issues),
  };
};

const validateArcadeBounds = (
  bounds: {
    start: number;
    min: number;
    max: number;
    winScore?: number;
  },
  path: string,
  issues: GameDocumentIssue[],
) => {
  if (bounds.max <= bounds.min) {
    addIssue(
      issues,
      `${path}.max`,
      "invalid_range",
      "Arcade max must be greater than min.",
    );
  }
  if (bounds.start < bounds.min || bounds.start > bounds.max) {
    addIssue(
      issues,
      `${path}.start`,
      "invalid_range",
      "Arcade start must be within min and max.",
    );
  }
  if (
    bounds.winScore !== undefined &&
    (bounds.winScore < bounds.min || bounds.winScore > bounds.max)
  ) {
    addIssue(
      issues,
      `${path}.winScore`,
      "invalid_range",
      "Arcade winScore must be within min and max.",
    );
  }
};

const validateDocumentReferences = (
  document: GameDocument,
  issues: GameDocumentIssue[],
) => {
  const sceneIds = new Set(document.scenes.map((scene) => scene.id));
  const spawnIdsBySceneId = new Map(
    document.scenes.map((scene) => [
      scene.id,
      new Set(scene.spawns.map((spawn) => spawn.id)),
    ]),
  );
  if (!sceneIds.has(document.startSceneId)) {
    addIssue(
      issues,
      "startSceneId",
      "missing_reference",
      "startSceneId must reference an existing scene.",
    );
  }
  const startScene = document.scenes.find(
    (scene) => scene.id === document.startSceneId,
  );
  const startSceneIndex = document.scenes.findIndex(
    (scene) => scene.id === document.startSceneId,
  );
  const startScenePlayers =
    startScene?.entities.filter((entity) => entity.kind === "player") ?? [];
  if (startScene && startScenePlayers.length !== 1) {
    addIssue(
      issues,
      `scenes[${startSceneIndex}].entities`,
      "invalid_value",
      "Start scene must contain exactly one player entity.",
    );
  }

  const assetIds = new Set(document.assets.map((asset) => asset.id));
  const assetAnimations = new Map(
    document.assets.map((asset) => [
      asset.id,
      new Set(asset.animations.map((animation) => animation.name)),
    ]),
  );
  const enabledArcadeLoop = document.systems.find(
    (
      system,
    ): system is Extract<
      GameDocument["systems"][number],
      { id: "arcade-loop" }
    > => system.id === "arcade-loop" && system.enabled,
  );
  const hasEnabledArcadeLoop = Boolean(enabledArcadeLoop);
  const hasEnabledArcadeCheckpoints = document.systems.some(
    (system) =>
      system.id === "arcade-loop" &&
      system.enabled &&
      system.checkpoints?.enabled === true,
  );
  validateArcadePresentationReferences(document, assetIds, issues);
  const inventoryItemIds = new Set(
    document.inventory.items.map((item) => item.id),
  );
  const seenEntityIds = new Set<string>();

  document.scenes.forEach((scene, sceneIndex) => {
    validateTerrainReferences(scene, sceneIndex, assetIds, issues);

    scene.exits.forEach((exit, exitIndex) => {
      const exitPath = `scenes[${sceneIndex}].exits[${exitIndex}]`;
      if (exit.targetSceneId && !sceneIds.has(exit.targetSceneId)) {
        addIssue(
          issues,
          `${exitPath}.targetSceneId`,
          "missing_reference",
          "Exit targetSceneId must reference an existing scene.",
        );
      }

      if (
        exit.targetSceneId &&
        exit.targetSpawnId &&
        !spawnIdsBySceneId.get(exit.targetSceneId)?.has(exit.targetSpawnId)
      ) {
        addIssue(
          issues,
          `${exitPath}.targetSpawnId`,
          "missing_reference",
          "Exit targetSpawnId must reference a spawn in the target scene.",
        );
      }
    });

    scene.entities.forEach((entity, entityIndex) => {
      const entityPath = `scenes[${sceneIndex}].entities[${entityIndex}]`;
      checkDuplicate(entity.id, seenEntityIds, `${entityPath}.id`, issues);
      validateEntityReferences(
        scene,
        entity,
        entityPath,
        sceneIds,
        spawnIdsBySceneId,
        assetIds,
        assetAnimations,
        inventoryItemIds,
        hasEnabledArcadeLoop,
        enabledArcadeLoop?.mode,
        hasEnabledArcadeCheckpoints,
        issues,
      );
    });
  });

  validateArcadeHazardReferences(document, issues);

  document.inventory.items.forEach((item, itemIndex) => {
    if (!assetIds.has(item.assetId)) {
      addIssue(
        issues,
        `inventory.items[${itemIndex}].assetId`,
        "missing_reference",
        "Inventory item assetId must reference an asset in the manifest.",
      );
    }
  });
};

const validateArcadeHazardReferences = (
  document: GameDocument,
  issues: GameDocumentIssue[],
) => {
  const entitiesById = new Map(
    document.scenes.flatMap((scene, sceneIndex) =>
      scene.entities.map(
        (entity, entityIndex) =>
          [entity.id, { entity, sceneIndex, entityIndex }] as const,
      ),
    ),
  );

  document.systems.forEach((system, systemIndex) => {
    if (system.id !== "arcade-loop" || !system.hazards) {
      return;
    }
    const path = `systems[${systemIndex}].hazards`;
    const { hazards } = system;
    if (hazards.pool.length !== hazards.poolCapacity) {
      addIssue(
        issues,
        `${path}.pool`,
        "invalid_value",
        "Arcade hazard pool length must match pool capacity.",
      );
    }

    const seenTypeIds = new Set<string>();
    hazards.types.forEach((type, typeIndex) => {
      checkDuplicate(
        type.id,
        seenTypeIds,
        `${path}.types[${typeIndex}].id`,
        issues,
      );
      if (!type.motionProfiles.includes("straight")) {
        addIssue(
          issues,
          `${path}.types[${typeIndex}].motionProfiles`,
          "invalid_value",
          "Every arcade hazard type must allow straight motion.",
        );
      }
      if (
        type.motionProfiles.some(
          (profile) =>
            !type.allowedEntries.some((entry) =>
              isHazardMotionProfileCompatible(entry, profile),
            ),
        )
      ) {
        addIssue(
          issues,
          `${path}.types[${typeIndex}].motionProfiles`,
          "invalid_value",
          "Every hazard motion profile must support a configured entry edge.",
        );
      }
    });

    const typeIds = new Set(hazards.types.map((type) => type.id));
    const allocatedTypeIds = new Set<string>();
    const seenEntityIds = new Set<string>();
    const seenSpawnerSeeds = new Set<string>();
    hazards.pool.forEach((member, memberIndex) => {
      const memberPath = `${path}.pool[${memberIndex}]`;
      checkDuplicate(
        member.entityId,
        seenEntityIds,
        `${memberPath}.entityId`,
        issues,
      );
      if (!typeIds.has(member.hazardTypeId)) {
        addIssue(
          issues,
          `${memberPath}.hazardTypeId`,
          "missing_reference",
          "Pool member hazardTypeId must reference a configured hazard type.",
        );
      } else {
        allocatedTypeIds.add(member.hazardTypeId);
      }

      const referenced = entitiesById.get(member.entityId);
      if (!referenced) {
        addIssue(
          issues,
          `${memberPath}.entityId`,
          "missing_reference",
          "Pool member entityId must reference an existing entity.",
        );
        return;
      }
      const { entity } = referenced;
      if (
        entity.components.arcadeObject?.role !== "avoid" ||
        !entity.components.spawner ||
        !entity.components.fallingMotion ||
        !entity.components.visual
      ) {
        addIssue(
          issues,
          `${memberPath}.entityId`,
          "invalid_value",
          "Pool members must reference spawned visual avoid entities.",
        );
        return;
      }
      checkDuplicate(
        entity.components.spawner.seed,
        seenSpawnerSeeds,
        `${memberPath}.entityId`,
        issues,
      );
    });

    hazards.types.forEach((type) => {
      const namedProfiles = hazards.tuning?.types?.[type.id]?.motionProfiles;
      const movementVariety = hazards.tuning?.movementVariety;
      if (namedProfiles === undefined && movementVariety === undefined) {
        return;
      }
      const effectiveProfiles = effectiveArcadeHazardMotionProfiles(
        type.motionProfiles,
        movementVariety,
        namedProfiles,
      );
      const supportedProfiles = new Set(
        hazards.pool.flatMap((member) => {
          if (member.hazardTypeId !== type.id) {
            return [];
          }
          const spawner = entitiesById.get(member.entityId)?.entity.components
            .spawner;
          return spawner
            ? effectiveArcadeHazardMotionProfilesForSpawner(
                type.motionProfiles,
                movementVariety,
                namedProfiles,
                spawner.motionProfiles ?? ["straight"],
                spawner.allowedEntries ?? ["top"],
              )
            : [];
        }),
      );
      if (
        effectiveProfiles.some((profile) => !supportedProfiles.has(profile))
      ) {
        addIssue(
          issues,
          namedProfiles === undefined
            ? `${path}.tuning.movementVariety`
            : `${path}.tuning.types.${type.id}.motionProfiles`,
          "invalid_value",
          "Arcade hazard motion tuning must leave every effective profile supported by a compatible pool member.",
        );
      }
    });

    const hasUnpooledAvoidSpawner = [...entitiesById.values()].some(
      ({ entity }) =>
        entity.components.arcadeObject?.role === "avoid" &&
        entity.components.spawner?.objectRole === "avoid" &&
        entity.components.fallingMotion !== undefined &&
        !seenEntityIds.has(entity.id),
    );
    if (hasUnpooledAvoidSpawner) {
      addIssue(
        issues,
        path,
        "invalid_value",
        "Every spawned avoid entity must belong to the arcade hazard pool.",
      );
    }

    hazards.types.forEach((type, typeIndex) => {
      if (!allocatedTypeIds.has(type.id)) {
        addIssue(
          issues,
          `${path}.types[${typeIndex}].id`,
          "missing_reference",
          "Every arcade hazard type must have at least one pool member.",
        );
      }
    });
  });
};

const validateArcadePresentationReferences = (
  document: GameDocument,
  assetIds: Set<string>,
  issues: GameDocumentIssue[],
) => {
  document.systems.forEach((system, systemIndex) => {
    if (system.id !== "arcade-loop" || !system.presentation) {
      return;
    }

    const roleByField = {
      catchEffectAssetId: "effect",
      hazardWarningAssetId: "effect",
      scoreIconAssetId: "ui-icon",
      livesIconAssetId: "ui-icon",
      timerIconAssetId: "ui-icon",
    } as const;

    for (const [field, expectedRole] of Object.entries(roleByField) as Array<
      [keyof typeof roleByField, (typeof roleByField)[keyof typeof roleByField]]
    >) {
      const assetId = system.presentation[field];
      if (!assetId) {
        continue;
      }

      const path = `systems[${systemIndex}].presentation.${field}`;
      if (!assetIds.has(assetId)) {
        addIssue(
          issues,
          path,
          "missing_reference",
          "Arcade presentation asset must reference an existing asset.",
        );
        continue;
      }

      const role = document.assets.find((asset) => asset.id === assetId)?.source
        ?.role;
      if (role !== undefined && role !== expectedRole) {
        addIssue(
          issues,
          path,
          "invalid_value",
          `Arcade presentation asset role must be ${expectedRole}.`,
        );
      }
    }
  });
};

const validateTerrainReferences = (
  scene: GameScene,
  sceneIndex: number,
  assetIds: Set<string>,
  issues: GameDocumentIssue[],
) => {
  if (!scene.terrain) {
    return;
  }

  const terrainPath = `scenes[${sceneIndex}].terrain`;
  scene.terrain.rows.forEach((row, rowIndex) => {
    for (const symbol of Array.from(row)) {
      if (!scene.terrain!.palette[symbol]) {
        addIssue(
          issues,
          `${terrainPath}.rows[${rowIndex}]`,
          "missing_reference",
          "Terrain row symbols must reference a palette entry.",
        );
      }
    }
  });

  Object.entries(scene.terrain.palette).forEach(([symbol, paletteEntry]) => {
    const palettePath = `${terrainPath}.palette.${symbol}`;
    paletteEntry.baseAssetIds.forEach((assetId, assetIndex) => {
      if (!assetIds.has(assetId)) {
        addIssue(
          issues,
          `${palettePath}.baseAssetIds[${assetIndex}]`,
          "missing_reference",
          "Terrain baseAssetIds must reference assets in the manifest.",
        );
      }
    });

    paletteEntry.overlayAssetIds?.forEach((assetId, assetIndex) => {
      if (!assetIds.has(assetId)) {
        addIssue(
          issues,
          `${palettePath}.overlayAssetIds[${assetIndex}]`,
          "missing_reference",
          "Terrain overlayAssetIds must reference assets in the manifest.",
        );
      }
    });
  });
};

const validateEntityReferences = (
  scene: GameScene,
  entity: GameEntity,
  path: string,
  sceneIds: Set<string>,
  spawnIdsBySceneId: Map<string, Set<string>>,
  assetIds: Set<string>,
  assetAnimations: Map<string, Set<string>>,
  inventoryItemIds: Set<string>,
  hasEnabledArcadeLoop: boolean,
  arcadeLoopMode:
    | "catch-avoid"
    | "dodge-collect"
    | "soft-shooter"
    | "maze-dot"
    | undefined,
  hasEnabledArcadeCheckpoints: boolean,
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

  if (
    entity.components.interaction?.action === "openContainer" &&
    !entity.components.container
  ) {
    addIssue(
      issues,
      `${path}.components.container`,
      "missing_component",
      "Entities with openContainer interactions must include container data.",
    );
  }

  if (
    entity.components.interaction?.action === "collectItem" &&
    !entity.components.inventoryPickup
  ) {
    addIssue(
      issues,
      `${path}.components.inventoryPickup`,
      "missing_component",
      "Entities with collectItem interactions must include inventory pickup data.",
    );
  }

  if (entity.components.inventoryPickup && !entity.components.interaction) {
    addIssue(
      issues,
      `${path}.components.interaction`,
      "missing_component",
      "Inventory pickups must include an interaction.",
    );
  }

  if (
    entity.components.inventoryPickup &&
    entity.components.interaction?.action !== "collectItem"
  ) {
    addIssue(
      issues,
      `${path}.components.interaction.action`,
      "invalid_value",
      "Inventory pickups must use collectItem interactions.",
    );
  }

  if (entity.components.inventoryPickup && !entity.components.collider) {
    addIssue(
      issues,
      `${path}.components.collider`,
      "missing_component",
      "Inventory pickups must include a trigger collider.",
    );
  }

  if (
    entity.components.inventoryPickup &&
    entity.components.collider?.isTrigger !== true
  ) {
    addIssue(
      issues,
      `${path}.components.collider.isTrigger`,
      "invalid_value",
      "Inventory pickup colliders must be triggers.",
    );
  }

  if (
    entity.components.hazard?.effect === "lose-life" &&
    !entity.components.arcadeObject
  ) {
    addIssue(
      issues,
      `${path}.components.arcadeObject`,
      "missing_component",
      "Lose-life hazards must include arcade contact data.",
    );
  }

  if (
    entity.components.hazard?.effect === "restart" &&
    entity.components.arcadeObject
  ) {
    addIssue(
      issues,
      `${path}.components.arcadeObject`,
      "invalid_value",
      "Restart hazards must not include arcade contact data.",
    );
  }

  if (
    entity.components.hazard?.effect === "lose-life" &&
    entity.components.arcadeObject &&
    (entity.components.arcadeObject.role !== "avoid" ||
      entity.components.arcadeObject.lifeDelta >= 0)
  ) {
    addIssue(
      issues,
      `${path}.components.arcadeObject.lifeDelta`,
      "invalid_value",
      "Lose-life hazards must reduce lives.",
    );
  }

  const arcadeObject = entity.components.arcadeObject;
  if (arcadeObject && !entity.components.collider) {
    addIssue(
      issues,
      `${path}.components.collider`,
      "missing_component",
      "Arcade contact data requires a trigger collider.",
    );
  }

  if (arcadeObject && entity.components.collider?.isTrigger !== true) {
    addIssue(
      issues,
      `${path}.components.collider.isTrigger`,
      "invalid_value",
      "Arcade contact collider must be a trigger.",
    );
  }

  if (
    arcadeObject?.role === "catch" &&
    (arcadeObject.scoreDelta <= 0 || arcadeObject.lifeDelta !== 0)
  ) {
    addIssue(
      issues,
      `${path}.components.arcadeObject.${arcadeObject.scoreDelta <= 0 ? "scoreDelta" : "lifeDelta"}`,
      "invalid_value",
      "Catch arcade objects must award score without changing lives.",
    );
  }

  if (
    arcadeObject?.role === "avoid" &&
    ((arcadeLoopMode !== "soft-shooter" && arcadeObject.scoreDelta !== 0) ||
      arcadeObject.lifeDelta >= 0)
  ) {
    addIssue(
      issues,
      `${path}.components.arcadeObject.${
        arcadeLoopMode !== "soft-shooter" && arcadeObject.scoreDelta !== 0
          ? "scoreDelta"
          : "lifeDelta"
      }`,
      "invalid_value",
      arcadeLoopMode === "soft-shooter"
        ? "Soft-shooter targets must reduce lives on player contact."
        : "Avoid arcade objects must reduce lives without awarding score.",
    );
  }

  if (entity.components.arcadeObject && !hasEnabledArcadeLoop) {
    addIssue(
      issues,
      `${path}.components.arcadeObject`,
      "missing_system",
      "Arcade contact data requires an enabled arcade loop system.",
    );
  }

  if (entity.components.fallingMotion && !hasEnabledArcadeLoop) {
    addIssue(
      issues,
      `${path}.components.fallingMotion`,
      "missing_system",
      "Falling motion requires an enabled arcade loop system.",
    );
  }

  const spawner = entity.components.spawner;
  if (spawner && !hasEnabledArcadeLoop) {
    addIssue(
      issues,
      `${path}.components.spawner`,
      "missing_system",
      "Spawner data requires an enabled arcade loop system.",
    );
  }

  if (spawner && !entity.components.fallingMotion) {
    addIssue(
      issues,
      `${path}.components.fallingMotion`,
      "missing_component",
      "Spawner data requires falling motion.",
    );
  }

  if (spawner && !entity.components.arcadeObject) {
    addIssue(
      issues,
      `${path}.components.arcadeObject`,
      "missing_component",
      "Spawner data requires arcade contact data.",
    );
  }

  if (spawner && arcadeObject && spawner.objectRole !== arcadeObject.role) {
    addIssue(
      issues,
      `${path}.components.spawner.objectRole`,
      "invalid_value",
      "Spawner objectRole must match the arcade object role.",
    );
  }

  const projectileMotion = entity.components.projectileMotion;
  if (projectileMotion && !hasEnabledArcadeLoop) {
    addIssue(
      issues,
      `${path}.components.projectileMotion`,
      "missing_system",
      "Projectile motion requires an enabled arcade loop system.",
    );
  }

  if (projectileMotion && arcadeLoopMode !== "soft-shooter") {
    addIssue(
      issues,
      `${path}.components.projectileMotion`,
      "invalid_value",
      "Projectile motion requires a soft-shooter arcade loop.",
    );
  }

  if (projectileMotion && !entity.components.collider) {
    addIssue(
      issues,
      `${path}.components.collider`,
      "missing_component",
      "Projectile motion requires a trigger collider.",
    );
  }

  if (projectileMotion && entity.components.collider?.isTrigger !== true) {
    addIssue(
      issues,
      `${path}.components.collider.isTrigger`,
      "invalid_value",
      "Projectile motion collider must be a trigger.",
    );
  }

  const patrolMotion = entity.components.patrolMotion;
  if (patrolMotion && !hasEnabledArcadeLoop) {
    addIssue(
      issues,
      `${path}.components.patrolMotion`,
      "missing_system",
      "Patrol motion requires an enabled arcade loop system.",
    );
  }

  if (patrolMotion && arcadeLoopMode !== "maze-dot") {
    addIssue(
      issues,
      `${path}.components.patrolMotion`,
      "invalid_value",
      "Patrol motion requires a maze-dot arcade loop.",
    );
  }

  if (patrolMotion && !entity.components.arcadeObject) {
    addIssue(
      issues,
      `${path}.components.arcadeObject`,
      "missing_component",
      "Patrol motion requires arcade contact data.",
    );
  }

  if (patrolMotion && !entity.components.collider) {
    addIssue(
      issues,
      `${path}.components.collider`,
      "missing_component",
      "Patrol motion requires a trigger collider.",
    );
  }

  if (patrolMotion && entity.components.collider?.isTrigger !== true) {
    addIssue(
      issues,
      `${path}.components.collider.isTrigger`,
      "invalid_value",
      "Patrol motion collider must be a trigger.",
    );
  }

  const fallingMotion = entity.components.fallingMotion;
  if (fallingMotion && fallingMotion.resetY >= fallingMotion.bottomY) {
    addIssue(
      issues,
      `${path}.components.fallingMotion.resetY`,
      "invalid_range",
      "Falling motion resetY must be less than bottomY.",
    );
  }
  if (fallingMotion && entity.components.transform) {
    const { width } = entity.components.transform.size;
    if (
      fallingMotion.laneX + width <= 0 ||
      fallingMotion.laneX >= scene.world.size.width
    ) {
      addIssue(
        issues,
        `${path}.components.fallingMotion.laneX`,
        "invalid_range",
        "Falling motion laneX must cross the scene width.",
      );
    }
    if (
      fallingMotion.bottomY <= 0 ||
      fallingMotion.resetY >= scene.world.size.height
    ) {
      addIssue(
        issues,
        `${path}.components.fallingMotion.resetY`,
        "invalid_range",
        "Falling motion vertical path must cross the scene height.",
      );
    }
  }
  if (spawner && entity.components.transform) {
    const { width, height } = entity.components.transform.size;
    const allowedEntries = spawner.allowedEntries ?? ["top"];
    const motionProfiles = spawner.motionProfiles ?? ["straight"];
    if (
      motionProfiles.some(
        (profile) => profile === "weave" || profile === "horizontal-sweep",
      )
    ) {
      const peakOscillationSpeed =
        (spawner.weaveAmplitude ?? 32) *
        (spawner.weaveFrequency ?? 0.5) *
        Math.PI *
        2;
      const maximumOscillationSpeed = Math.sqrt(
        ARCADE_HAZARD_MAX_SPEED ** 2 - ARCADE_HAZARD_MIN_SPEED ** 2,
      );
      if (peakOscillationSpeed > maximumOscillationSpeed) {
        addIssue(
          issues,
          `${path}.components.spawner.weaveAmplitude`,
          "invalid_range",
          "Oscillation amplitude and frequency must leave room for bounded inward progress.",
        );
      }
    }
    spawner.lanes.forEach((lane, laneIndex) => {
      const missesTopPath =
        allowedEntries.includes("top") &&
        (lane + width <= 0 || lane >= scene.world.size.width);
      const missesSidePath =
        (allowedEntries.includes("left") || allowedEntries.includes("right")) &&
        (lane + height <= 0 || lane >= scene.world.size.height);
      if (missesTopPath || missesSidePath) {
        addIssue(
          issues,
          `${path}.components.spawner.lanes[${laneIndex}]`,
          "invalid_range",
          "Spawner lanes must cross every configured entry edge.",
        );
      }
    });
  }

  const checkpoint = entity.components.checkpoint;
  if (checkpoint && !hasEnabledArcadeCheckpoints) {
    addIssue(
      issues,
      `${path}.components.checkpoint`,
      "missing_system",
      "Checkpoint data requires enabled arcade checkpoints.",
    );
  }

  if (checkpoint && !entity.components.collider) {
    addIssue(
      issues,
      `${path}.components.collider`,
      "missing_component",
      "Checkpoint data requires a trigger collider.",
    );
  }

  if (checkpoint && entity.components.collider?.isTrigger !== true) {
    addIssue(
      issues,
      `${path}.components.collider.isTrigger`,
      "invalid_value",
      "Checkpoint collider must be a trigger.",
    );
  }

  if (checkpoint && !spawnIdsBySceneId.get(scene.id)?.has(checkpoint.spawnId)) {
    addIssue(
      issues,
      `${path}.components.checkpoint.spawnId`,
      "missing_reference",
      "Checkpoint spawnId must reference a spawn in the same scene.",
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
  if (
    goal?.targetSceneId &&
    goal.targetSpawnId &&
    !spawnIdsBySceneId.get(goal.targetSceneId)?.has(goal.targetSpawnId)
  ) {
    addIssue(
      issues,
      `${path}.components.goal.targetSpawnId`,
      "missing_reference",
      "Goal targetSpawnId must reference a spawn in the target scene.",
    );
  }
  if (goal?.requiredItemId && !inventoryItemIds.has(goal.requiredItemId)) {
    addIssue(
      issues,
      `${path}.components.goal.requiredItemId`,
      "missing_reference",
      "Goal requiredItemId must reference an inventory item.",
    );
  }
  if (
    goal?.requiredItemId &&
    inventoryItemIds.has(goal.requiredItemId) &&
    !hasInventoryItemSourceInScene(scene, goal.requiredItemId)
  ) {
    addIssue(
      issues,
      `${path}.components.goal.requiredItemId`,
      "missing_required_item_source",
      "Locked goals must have a pickup or container reward for the required item in the same scene.",
    );
  }

  const inventoryPickup = entity.components.inventoryPickup;
  if (inventoryPickup && !inventoryItemIds.has(inventoryPickup.itemId)) {
    addIssue(
      issues,
      `${path}.components.inventoryPickup.itemId`,
      "missing_reference",
      "Inventory pickup itemId must reference an inventory item.",
    );
  }

  const container = entity.components.container;
  if (container) {
    if (!assetIds.has(container.closedAssetId)) {
      addIssue(
        issues,
        `${path}.components.container.closedAssetId`,
        "missing_reference",
        "Container closedAssetId must reference an asset in the manifest.",
      );
    }

    if (!assetIds.has(container.openAssetId)) {
      addIssue(
        issues,
        `${path}.components.container.openAssetId`,
        "missing_reference",
        "Container openAssetId must reference an asset in the manifest.",
      );
    }

    container.rewardItemIds.forEach((rewardItemId, rewardIndex) => {
      if (!inventoryItemIds.has(rewardItemId)) {
        addIssue(
          issues,
          `${path}.components.container.rewardItemIds[${rewardIndex}]`,
          "missing_reference",
          "Container rewardItemIds must reference inventory items.",
        );
      }
    });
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

const hasInventoryItemSourceInScene = (
  scene: GameScene,
  itemId: string,
): boolean =>
  scene.entities.some(
    (candidate) =>
      candidate.components.inventoryPickup?.itemId === itemId ||
      candidate.components.container?.rewardItemIds.includes(itemId),
  );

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
    input === "container" ||
    input === "item" ||
    input === "npc"
  ) {
    return input;
  }

  addIssue(issues, path, "invalid_value", "Entity kind is not supported.");
  return "decoration";
};

const readAssetSourceType = (
  input: unknown,
  path: string,
  issues: GameDocumentIssue[],
): GameAssetSource["type"] => {
  if (
    input === "bundled" ||
    input === "shared-warehouse" ||
    input === "project-generated"
  ) {
    return input;
  }

  addIssue(
    issues,
    path,
    "invalid_value",
    "Asset source type is not supported.",
  );
  return "bundled";
};

const readGameAssetStorageBucket = (
  input: unknown,
  path: string,
  issues: GameDocumentIssue[],
): NonNullable<GameAssetSource["storageBucket"]> => {
  if (input === "game-assets") {
    return input;
  }

  addIssue(
    issues,
    path,
    "invalid_value",
    "Asset storage bucket must be game-assets.",
  );
  return "game-assets";
};

const readAssetStyleContract = (
  input: unknown,
  path: string,
  issues: GameDocumentIssue[],
): NonNullable<GameAssetSource["styleContract"]> => {
  if (
    input === "pixi-top-down-adventure-v1" ||
    input === "pixi-overhead-arcade-v1"
  ) {
    return input;
  }

  addIssue(
    issues,
    path,
    "invalid_value",
    "Asset style contract is not supported.",
  );
  return "pixi-top-down-adventure-v1";
};

const readAssetSourceRole = (
  input: unknown,
  path: string,
  issues: GameDocumentIssue[],
): NonNullable<GameAssetSource["role"]> => {
  if (
    input === "player-character" ||
    input === "arcade-player-object" ||
    input === "npc" ||
    input === "prop" ||
    input === "container" ||
    input === "item" ||
    input === "collectible" ||
    input === "hazard" ||
    input === "terrain-tile" ||
    input === "tileset" ||
    input === "background" ||
    input === "projectile" ||
    input === "effect" ||
    input === "ui-icon" ||
    input === "ui-panel"
  ) {
    return input;
  }

  addIssue(
    issues,
    path,
    "invalid_value",
    "Asset source role is not supported.",
  );
  return "prop";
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

const readIdArray = (
  input: unknown,
  path: string,
  issues: GameDocumentIssue[],
): string[] => {
  if (!Array.isArray(input)) {
    addIssue(issues, path, "invalid_type", "Value must be an array of IDs.");
    return [];
  }

  return input.map((value, index) =>
    readId(value, `${path}[${index}]`, issues),
  );
};

const readDirection = (
  input: unknown,
  path: string,
  issues: GameDocumentIssue[],
): Direction => {
  if (
    input === "up" ||
    input === "down" ||
    input === "left" ||
    input === "right" ||
    input === "up-left" ||
    input === "up-right" ||
    input === "down-left" ||
    input === "down-right"
  ) {
    return input;
  }

  addIssue(issues, path, "invalid_value", "Direction is not supported.");
  return "down";
};

const readTerrainKind = (
  input: unknown,
  path: string,
  issues: GameDocumentIssue[],
): TerrainKind => {
  if (
    input === "grass" ||
    input === "path" ||
    input === "forestFloor" ||
    input === "water" ||
    input === "bridge" ||
    input === "blocked"
  ) {
    return input;
  }

  addIssue(issues, path, "invalid_value", "Terrain kind is not supported.");
  return "blocked";
};

const readTerrainKindArray = (
  input: unknown,
  path: string,
  issues: GameDocumentIssue[],
): TerrainKind[] => {
  if (!Array.isArray(input)) {
    addIssue(
      issues,
      path,
      "invalid_type",
      "Value must be an array of terrain kinds.",
    );
    return [];
  }

  return input.map((value, index) =>
    readTerrainKind(value, `${path}[${index}]`, issues),
  );
};

const readInteractionAction = (
  input: unknown,
  path: string,
  issues: GameDocumentIssue[],
): NonNullable<EntityComponents["interaction"]>["action"] => {
  if (
    input === "showDialogue" ||
    input === "openContainer" ||
    input === "collectItem"
  ) {
    return input;
  }

  addIssue(
    issues,
    path,
    "invalid_value",
    "Interaction action is not supported.",
  );
  return "showDialogue";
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
  themeId: "",
  world: {
    size: { width: 0, height: 0 },
    backgroundColor: "",
  },
  entities: [],
  spawns: [],
  exits: [],
});

const emptyEntity = (): GameEntity => ({
  id: "",
  name: "",
  kind: "decoration",
  components: {},
});
