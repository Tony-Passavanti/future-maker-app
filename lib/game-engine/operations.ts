import {
  ARCADE_BACKGROUND_ENTITY_ID,
  upsertArcadeBackgroundEntity,
} from "./arcadeVisualTargets";
import {
  copySharedCatalogAssetToManifest,
  resolveSharedAssetCatalogEntry,
} from "./assets";
import {
  collectReferencedGameAssetIds,
  normalizeGameDocument,
} from "./document";
import { effectiveArcadeHazardMotionProfilesForSpawner } from "./hazardMotion";
import { calculateArcadeHazardSpeedBounds } from "./runtime";
import { parseSupportTextLines } from "./supportText";
import type {
  AssetVisualComponent,
  ArcadeDifficultyPreset,
  ArcadeHazardMovementVariety,
  GameDocument,
  GameDocumentIssue,
  GameDocumentOperation,
  GameDocumentOperationEnvelope,
  GameDocumentResult,
  GameEntity,
  GameScene,
  GameSystem,
  HazardMotionProfile,
  PrimitiveVisualComponent,
} from "./types";

const HEX_COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;
const ARCADE_TIMER_MIN_SECONDS = 1;
const ARCADE_TIMER_MAX_SECONDS = 300;
const ARCADE_DIFFICULTY_PRESETS = {
  "very-easy": {
    preset: "very-easy",
    speedMultiplier: 0.7,
    spawnRateMultiplier: 0.65,
  },
  easy: {
    preset: "easy",
    speedMultiplier: 0.85,
    spawnRateMultiplier: 0.8,
  },
  normal: {
    preset: "normal",
    speedMultiplier: 1,
    spawnRateMultiplier: 1,
  },
  hard: {
    preset: "hard",
    speedMultiplier: 1.25,
    spawnRateMultiplier: 1.25,
  },
  "very-hard": {
    preset: "very-hard",
    speedMultiplier: 1.5,
    spawnRateMultiplier: 1.5,
  },
} as const;
const ARCADE_DIFFICULTY_ORDER = [
  "very-easy",
  "easy",
  "normal",
  "hard",
  "very-hard",
] as const satisfies readonly ArcadeDifficultyPreset[];
const ARCADE_HAZARD_CONCURRENCY_BY_DIFFICULTY = {
  "very-easy": 1,
  easy: 1,
  normal: 2,
  hard: 3,
  "very-hard": 5,
} as const;
const ARCADE_HAZARD_FREQUENCY_MIN = 0.5;
const ARCADE_HAZARD_FREQUENCY_MAX = 2;
const ARCADE_HAZARD_FREQUENCY_STEP = 0.1;
const ARCADE_HAZARD_SPEED_MIN = 0.5;
const ARCADE_HAZARD_SPEED_MAX = 2;
const ARCADE_HAZARD_SPEED_STEP = 0.1;

export const applyGameDocumentOperation = (
  source: GameDocument,
  operation: GameDocumentOperation,
): GameDocumentResult => {
  const normalizedSource = normalizeGameDocument(source);
  if (!normalizedSource.ok && !isRepairMissingKeyForGoalOperation(operation)) {
    return normalizedSource;
  }

  const sourceDocument = normalizedSource.ok
    ? normalizedSource.document
    : source;
  const issues = validateOperation(sourceDocument, operation);
  if (issues.length > 0) {
    return {
      ok: false,
      issues,
    };
  }

  const document = cloneGameDocument(sourceDocument);
  const changesDocument = operationChangesDocument(sourceDocument, operation);
  applyValidatedOperation(document, operation);
  const normalized = normalizeGameDocument(document);

  if (!normalized.ok) {
    return normalized;
  }

  return {
    ok: true,
    document: normalized.document,
    summary: [summarizeOperation(operation, sourceDocument)],
    ...(operationHasAuthoritativeSummary(operation, sourceDocument)
      ? { authoritativeSummary: true as const }
      : {}),
    ...(changesDocument ? {} : { changed: false as const }),
  };
};

export const applyGameDocumentOperations = (
  source: GameDocument,
  envelope: GameDocumentOperationEnvelope,
): GameDocumentResult => {
  if (envelope.schemaVersion !== 1) {
    return {
      ok: false,
      issues: [
        {
          path: "schemaVersion",
          code: "invalid_value",
          message: "Operation envelope schemaVersion must be 1.",
        },
      ],
    };
  }

  const normalizedSource = normalizeGameDocument(source);
  if (!normalizedSource.ok && !isSingleRepairEnvelope(envelope)) {
    return normalizedSource;
  }

  const initialDocument = normalizedSource.ok
    ? normalizedSource.document
    : source;
  let document = initialDocument;
  const summary: string[] = [];
  let changed = false;
  const operationChanges: boolean[] = [];

  for (const [index, operation] of envelope.operations.entries()) {
    const issues = validateOperation(document, operation).map((issue) => ({
      ...issue,
      path: `operations[${index}].${issue.path}`,
    }));

    if (issues.length > 0) {
      return {
        ok: false,
        issues,
      };
    }

    const nextDocument = cloneGameDocument(document);
    const changesDocument = operationChangesDocument(document, operation);
    applyValidatedOperation(nextDocument, operation);
    const normalized = normalizeGameDocument(nextDocument);
    if (!normalized.ok) {
      return {
        ok: false,
        issues: normalized.issues.map((issue) => ({
          ...issue,
          path: `operations[${index}].document.${issue.path}`,
        })),
      };
    }

    summary.push(summarizeOperation(operation, document));
    changed ||= changesDocument;
    operationChanges.push(changesDocument);
    document = normalized.document;
  }

  const finalClampGuidance = arcadeHazardFinalSpeedClampGuidance(
    initialDocument,
    document,
    envelope.operations,
  );
  const finalSummary = summary.map((item) =>
    item.replace(
      / Final hazard speed is limited to the safe (?:maximum|minimum)\./g,
      "",
    ),
  );
  if (finalClampGuidance) {
    let guidanceIndex = -1;
    for (let index = envelope.operations.length - 1; index >= 0; index -= 1) {
      if (isArcadeHazardSpeedOperation(envelope.operations[index])) {
        guidanceIndex = index;
        break;
      }
    }
    if (guidanceIndex < 0) {
      guidanceIndex = envelope.operations.findLastIndex(
        (operation) =>
          operation.type === "set-arcade-difficulty" ||
          operation.type === "change-arcade-difficulty",
      );
    }
    if (guidanceIndex >= 0) {
      finalSummary[guidanceIndex] += finalClampGuidance;
    }
  }

  return {
    ok: true,
    document,
    summary: finalSummary,
    ...(changed ? {} : { changed: false as const }),
    ...(operationChanges.every(Boolean) ? {} : { operationChanges }),
    ...(finalClampGuidance ? { authoritativeSummary: true as const } : {}),
  };
};

const operationChangesDocument = (
  document: GameDocument,
  operation: GameDocumentOperation,
): boolean => {
  if (operation.type === "set-arcade-difficulty") {
    const current =
      findArcadeLoopSystem(document).difficulty ??
      ARCADE_DIFFICULTY_PRESETS.normal;
    const requested = ARCADE_DIFFICULTY_PRESETS[operation.preset];
    return (
      current.preset !== requested.preset ||
      current.speedMultiplier !== requested.speedMultiplier ||
      current.spawnRateMultiplier !== requested.spawnRateMultiplier
    );
  }
  if (operation.type === "change-arcade-difficulty") {
    const preset =
      findArcadeLoopSystem(document).difficulty?.preset ?? "normal";
    const index = ARCADE_DIFFICULTY_ORDER.indexOf(preset);
    return operation.direction === "harder"
      ? index < ARCADE_DIFFICULTY_ORDER.length - 1
      : index > 0;
  }
  if (operation.type === "set-arcade-hazard-concurrency") {
    const hazards = findArcadeLoopSystem(document).hazards!;
    return (
      operation.maxConcurrent <= hazards.poolCapacity &&
      operation.maxConcurrent !== hazards.tuning?.maxConcurrent
    );
  }
  if (operation.type === "change-arcade-hazard-concurrency") {
    const arcadeSystem = findArcadeLoopSystem(document);
    const current = effectiveArcadeHazardConcurrency(arcadeSystem);
    return operation.direction === "increase"
      ? current < arcadeSystem.hazards!.poolCapacity
      : current > 1;
  }
  if (operation.type === "set-arcade-hazard-frequency") {
    return (
      effectiveArcadeHazardFrequency(findArcadeLoopSystem(document)) !==
      operation.frequencyMultiplier
    );
  }
  if (operation.type === "change-arcade-hazard-frequency") {
    const current = effectiveArcadeHazardFrequency(
      findArcadeLoopSystem(document),
    );
    return operation.direction === "increase"
      ? current < ARCADE_HAZARD_FREQUENCY_MAX
      : current > ARCADE_HAZARD_FREQUENCY_MIN;
  }
  if (operation.type === "set-arcade-hazard-global-speed") {
    return (
      effectiveArcadeHazardGlobalSpeed(findArcadeLoopSystem(document)) !==
      operation.speedMultiplier
    );
  }
  if (operation.type === "change-arcade-hazard-global-speed") {
    const current = effectiveArcadeHazardGlobalSpeed(
      findArcadeLoopSystem(document),
    );
    return operation.direction === "increase"
      ? current < ARCADE_HAZARD_SPEED_MAX
      : current > ARCADE_HAZARD_SPEED_MIN;
  }
  if (operation.type === "set-arcade-hazard-type-speed") {
    return (
      findArcadeLoopSystem(document).hazards!.tuning?.types?.[
        operation.hazardTypeId
      ]?.speedMultiplier !== operation.speedMultiplier
    );
  }
  if (operation.type === "change-arcade-hazard-type-speed") {
    const current = effectiveArcadeHazardTypeSpeed(
      findArcadeLoopSystem(document),
      operation.hazardTypeId,
    );
    return operation.direction === "increase"
      ? current < ARCADE_HAZARD_SPEED_MAX
      : current > ARCADE_HAZARD_SPEED_MIN;
  }
  if (operation.type === "set-arcade-hazard-movement-variety") {
    return (
      findArcadeLoopSystem(document).hazards!.tuning?.movementVariety !==
      operation.movementVariety
    );
  }
  if (operation.type === "set-arcade-hazard-type-motion") {
    const current =
      findArcadeLoopSystem(document).hazards!.tuning?.types?.[
        operation.hazardTypeId
      ]?.motionProfiles;
    return (
      !current ||
      current.length !== operation.motionProfiles.length ||
      current.some((profile, index) => profile !== operation.motionProfiles[index])
    );
  }
  if (operation.type === "increase-arcade-hazard-type-abundance") {
    const arcadeSystem = findArcadeLoopSystem(document);
    const hazards = arcadeSystem.hazards!;
    if (hazards.types.length === 1) {
      return (
        effectiveArcadeHazardConcurrency(arcadeSystem) < hazards.poolCapacity
      );
    }
    const hazardType = hazards.types.find(
      (type) => type.id === operation.hazardTypeId,
    )!;
    const current =
      hazards.tuning?.types?.[operation.hazardTypeId]?.spawnWeight ??
      hazardType.spawnWeight;
    return current < 5;
  }
  return true;
};

const isSingleRepairEnvelope = (
  envelope: GameDocumentOperationEnvelope,
): boolean =>
  envelope.operations.length === 1 &&
  isRepairMissingKeyForGoalOperation(envelope.operations[0]);

const isRepairMissingKeyForGoalOperation = (
  operation: GameDocumentOperation,
): operation is Extract<
  GameDocumentOperation,
  { type: "repair-missing-key-for-goal" }
> => operation.type === "repair-missing-key-for-goal";

const applyValidatedOperation = (
  document: GameDocument,
  operation: GameDocumentOperation,
) => {
  switch (operation.type) {
    case "set-player-move-speed":
      for (const entity of matchingPlayerEntities(
        document,
        findPlayerControlEntity(document, operation.entityId),
      )) {
        entity.components.playerControl!.speed = operation.speed;
      }
      return;
    case "set-player-jump-height":
      for (const entity of matchingPlayerEntities(
        document,
        findPlayerControlEntity(document, operation.entityId),
      )) {
        entity.components.playerControl!.jumpVisualHeight =
          operation.jumpVisualHeight;
      }
      return;
    case "set-arcade-lives": {
      const arcadeSystem = findArcadeLoopSystem(document);
      arcadeSystem.lives = {
        ...arcadeSystem.lives,
        start: operation.lives,
        max: operation.lives,
      };
      return;
    }
    case "set-arcade-presentation": {
      const arcadeSystem = findArcadeLoopSystem(document);
      arcadeSystem.presentation = { ...operation.presentation };
      pruneUnreferencedSharedAssets(document);
      return;
    }
    case "set-arcade-timer": {
      const arcadeSystem = findArcadeLoopSystem(document);
      arcadeSystem.timer = {
        durationMs: operation.durationSeconds * 1000,
        endBehavior: operation.endBehavior,
      };
      return;
    }
    case "set-arcade-difficulty": {
      const arcadeSystem = findArcadeLoopSystem(document);
      arcadeSystem.difficulty = {
        ...ARCADE_DIFFICULTY_PRESETS[operation.preset],
      };
      return;
    }
    case "change-arcade-difficulty": {
      const arcadeSystem = findArcadeLoopSystem(document);
      const currentPreset = arcadeSystem.difficulty?.preset ?? "normal";
      const currentIndex = ARCADE_DIFFICULTY_ORDER.indexOf(currentPreset);
      const offset = operation.direction === "harder" ? 1 : -1;
      const nextPreset = ARCADE_DIFFICULTY_ORDER[currentIndex + offset];
      if (nextPreset) {
        arcadeSystem.difficulty = { ...ARCADE_DIFFICULTY_PRESETS[nextPreset] };
      }
      return;
    }
    case "set-arcade-hazard-concurrency": {
      const arcadeSystem = findArcadeLoopSystem(document);
      const hazards = arcadeSystem.hazards!;
      if (operation.maxConcurrent <= hazards.poolCapacity) {
        hazards.tuning = {
          ...hazards.tuning,
          maxConcurrent: operation.maxConcurrent,
        };
      }
      return;
    }
    case "change-arcade-hazard-concurrency": {
      const arcadeSystem = findArcadeLoopSystem(document);
      const hazards = arcadeSystem.hazards!;
      const current = effectiveArcadeHazardConcurrency(arcadeSystem);
      const offset = operation.direction === "increase" ? 1 : -1;
      const next = Math.max(
        1,
        Math.min(hazards.poolCapacity, current + offset),
      );
      if (next !== current) {
        hazards.tuning = { ...hazards.tuning, maxConcurrent: next };
      }
      return;
    }
    case "set-arcade-hazard-frequency": {
      const arcadeSystem = findArcadeLoopSystem(document);
      if (
        effectiveArcadeHazardFrequency(arcadeSystem) ===
        operation.frequencyMultiplier
      ) {
        return;
      }
      const hazards = arcadeSystem.hazards!;
      hazards.tuning = {
        ...hazards.tuning,
        frequencyMultiplier: operation.frequencyMultiplier,
      };
      return;
    }
    case "change-arcade-hazard-frequency": {
      const arcadeSystem = findArcadeLoopSystem(document);
      const hazards = arcadeSystem.hazards!;
      const current = effectiveArcadeHazardFrequency(arcadeSystem);
      const offset =
        operation.direction === "increase"
          ? ARCADE_HAZARD_FREQUENCY_STEP
          : -ARCADE_HAZARD_FREQUENCY_STEP;
      const next = roundToOneDecimal(
        Math.max(
          ARCADE_HAZARD_FREQUENCY_MIN,
          Math.min(ARCADE_HAZARD_FREQUENCY_MAX, current + offset),
        ),
      );
      if (next !== current) {
        hazards.tuning = { ...hazards.tuning, frequencyMultiplier: next };
      }
      return;
    }
    case "set-arcade-hazard-global-speed": {
      const arcadeSystem = findArcadeLoopSystem(document);
      if (
        effectiveArcadeHazardGlobalSpeed(arcadeSystem) ===
        operation.speedMultiplier
      ) {
        return;
      }
      const hazards = arcadeSystem.hazards!;
      hazards.tuning = {
        ...hazards.tuning,
        globalSpeedMultiplier: operation.speedMultiplier,
      };
      return;
    }
    case "change-arcade-hazard-global-speed": {
      const arcadeSystem = findArcadeLoopSystem(document);
      const hazards = arcadeSystem.hazards!;
      const current = effectiveArcadeHazardGlobalSpeed(arcadeSystem);
      const next = steppedArcadeHazardSpeed(current, operation.direction);
      if (next !== current) {
        hazards.tuning = { ...hazards.tuning, globalSpeedMultiplier: next };
      }
      return;
    }
    case "set-arcade-hazard-type-speed": {
      const hazards = findArcadeLoopSystem(document).hazards!;
      hazards.tuning = {
        ...hazards.tuning,
        types: {
          ...hazards.tuning?.types,
          [operation.hazardTypeId]: {
            ...hazards.tuning?.types?.[operation.hazardTypeId],
            speedMultiplier: operation.speedMultiplier,
          },
        },
      };
      return;
    }
    case "change-arcade-hazard-type-speed": {
      const arcadeSystem = findArcadeLoopSystem(document);
      const hazards = arcadeSystem.hazards!;
      const current = effectiveArcadeHazardTypeSpeed(
        arcadeSystem,
        operation.hazardTypeId,
      );
      const next = steppedArcadeHazardSpeed(current, operation.direction);
      if (next !== current) {
        hazards.tuning = {
          ...hazards.tuning,
          types: {
            ...hazards.tuning?.types,
            [operation.hazardTypeId]: {
              ...hazards.tuning?.types?.[operation.hazardTypeId],
              speedMultiplier: next,
            },
          },
        };
      }
      return;
    }
    case "set-arcade-hazard-movement-variety": {
      const hazards = findArcadeLoopSystem(document).hazards!;
      hazards.tuning = {
        ...hazards.tuning,
        movementVariety: operation.movementVariety,
      };
      return;
    }
    case "set-arcade-hazard-type-motion": {
      const hazards = findArcadeLoopSystem(document).hazards!;
      hazards.tuning = {
        ...hazards.tuning,
        types: {
          ...hazards.tuning?.types,
          [operation.hazardTypeId]: {
            ...hazards.tuning?.types?.[operation.hazardTypeId],
            motionProfiles: [...operation.motionProfiles],
          },
        },
      };
      return;
    }
    case "increase-arcade-hazard-type-abundance": {
      const arcadeSystem = findArcadeLoopSystem(document);
      const hazards = arcadeSystem.hazards!;
      if (hazards.types.length === 1) {
        const current = effectiveArcadeHazardConcurrency(arcadeSystem);
        const next = Math.min(hazards.poolCapacity, 5, current + 1);
        if (next !== current) {
          hazards.tuning = { ...hazards.tuning, maxConcurrent: next };
        }
        return;
      }
      const hazardType = hazards.types.find(
        (type) => type.id === operation.hazardTypeId,
      )!;
      const current =
        hazards.tuning?.types?.[operation.hazardTypeId]?.spawnWeight ??
        hazardType.spawnWeight;
      const next = Math.min(5, current + 1);
      if (next !== current) {
        hazards.tuning = {
          ...hazards.tuning,
          types: {
            ...hazards.tuning?.types,
            [operation.hazardTypeId]: {
              ...hazards.tuning?.types?.[operation.hazardTypeId],
              spawnWeight: next,
            },
          },
        };
      }
      return;
    }
    case "set-arcade-spawn-rate": {
      const arcadeSystem = findArcadeLoopSystem(document);
      arcadeSystem.difficulty = {
        ...(arcadeSystem.difficulty ?? ARCADE_DIFFICULTY_PRESETS.normal),
        spawnRateMultiplier: operation.spawnRateMultiplier,
      };
      return;
    }
    case "add-arcade-checkpoint": {
      const arcadeSystem = findArcadeLoopSystem(document);
      arcadeSystem.checkpoints = { enabled: true };
      const scene = findScene(document, operation.sceneId);
      scene.spawns.push({
        id: operation.spawnId,
        position: { ...operation.position },
        facing: "up",
      });
      scene.entities.push({
        id: operation.checkpointId,
        name: operation.checkpointId
          .split("-")
          .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
          .join(" "),
        kind: "decoration",
        components: {
          transform: {
            position: { ...operation.position },
            size: { ...operation.size },
            layer: 7,
          },
          visual: {
            mode: "primitive",
            shape: "circle",
            color: "#22c55e",
            opacity: 1,
          },
          collider: {
            shape: "rectangle",
            offset: { x: 0, y: 0 },
            isTrigger: true,
          },
          checkpoint: {
            checkpointId: operation.checkpointId,
            spawnId: operation.spawnId,
          },
        },
      });
      return;
    }
    case "add-inventory-item":
      document.inventory.items.push({
        id: operation.itemId,
        name: operation.name,
        assetId: operation.assetId,
        ...(operation.description === undefined
          ? {}
          : { description: operation.description }),
      });
      return;
    case "add-container":
      findScene(document, operation.sceneId).entities.push({
        id: operation.entityId,
        name: operation.entityId
          .split("-")
          .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
          .join(" "),
        kind: "container",
        components: {
          transform: {
            position: { ...operation.position },
            size: { width: 56, height: 40 },
            layer: 10,
          },
          visual: {
            mode: "asset",
            assetId: operation.closedAssetId,
            opacity: 1,
          },
          collider: {
            shape: "rectangle",
            offset: { x: 0, y: 0 },
            isTrigger: true,
          },
          interaction: {
            prompt: operation.prompt,
            action: "openContainer",
          },
          container: {
            closedAssetId: operation.closedAssetId,
            openAssetId: operation.openAssetId,
            rewardItemIds: [...operation.rewardItemIds],
          },
        },
      });
      return;
    case "add-inventory-pickup": {
      const item = findInventoryItem(document, operation.itemId);
      findScene(document, operation.sceneId).entities.push({
        id: operation.entityId,
        name: item.name,
        kind: "item",
        components: {
          transform: {
            position: { ...operation.position },
            size: { width: 32, height: 32 },
            layer: 10,
          },
          visual: {
            mode: "asset",
            assetId: item.assetId,
            opacity: 1,
          },
          collider: {
            shape: "rectangle",
            offset: { x: 0, y: 0 },
            isTrigger: true,
          },
          interaction: {
            prompt: operation.prompt,
            action: "collectItem",
          },
          inventoryPickup: {
            itemId: operation.itemId,
          },
        },
      });
      return;
    }
    case "copy-shared-catalog-asset":
      document.assets = copySharedCatalogAssetToManifest(
        document.assets,
        operation.catalogEntryId,
      );
      return;
    case "add-asset-decoration": {
      const scene = findScene(document, operation.sceneId);
      if (operation.entityId === ARCADE_BACKGROUND_ENTITY_ID) {
        scene.entities = upsertArcadeBackgroundEntity(
          scene,
          operation.assetId,
          operation.name,
        ).entities;
        return;
      }
      scene.entities.push({
        id: operation.entityId,
        name: operation.name,
        kind: "decoration",
        components: {
          transform: {
            position: { ...operation.position },
            size: { ...operation.size },
            layer: 8,
          },
          visual: {
            mode: "asset",
            assetId: operation.assetId,
            opacity: 1,
          },
        },
      });
      return;
    }
    case "set-goal-required-item": {
      const goal = findEntityInScene(
        document,
        operation.sceneId,
        operation.entityId,
      );
      if (operation.visualAssetId) {
        goal.components.visual = {
          mode: "asset",
          assetId: operation.visualAssetId,
          opacity: goal.components.visual?.opacity ?? 1,
        };
      }
      goal.components.goal = {
        ...goal.components.goal,
        requiredItemId: operation.requiredItemId,
        lockedPrompt: operation.lockedPrompt,
        ...(operation.successPrompt === undefined
          ? {}
          : { successPrompt: operation.successPrompt }),
      };
      return;
    }
    case "repair-missing-key-for-goal": {
      const goal = findEntityInScene(
        document,
        operation.sceneId,
        operation.entityId,
      );
      const requiredItemId =
        operation.requiredItemId ?? goal.components.goal?.requiredItemId;
      if (!requiredItemId) {
        throw new Error("Goal required item was validated but not found.");
      }
      const scene = findScene(document, operation.sceneId);
      if (operation.requiredItemId) {
        goal.components.goal = {
          ...goal.components.goal,
          requiredItemId: operation.requiredItemId,
          lockedPrompt: operation.lockedPrompt,
          ...(operation.successPrompt === undefined
            ? {}
            : { successPrompt: operation.successPrompt }),
        };
        if (operation.visualAssetId) {
          goal.components.visual = {
            mode: "asset",
            assetId: operation.visualAssetId,
            opacity: goal.components.visual?.opacity ?? 1,
          };
        }
      }
      if (
        !document.inventory.items.some((item) => item.id === requiredItemId)
      ) {
        if (!operation.itemName || !operation.assetId) {
          throw new Error("Repair item details were validated but not found.");
        }

        document.inventory.items.push({
          id: requiredItemId,
          name: operation.itemName,
          assetId: operation.assetId,
        });
      }
      const item = findInventoryItem(document, requiredItemId);
      if (hasInventoryItemSourceInScene(scene, requiredItemId)) {
        return;
      }
      if (
        !operation.pickupEntityId ||
        !operation.position ||
        !operation.prompt
      ) {
        throw new Error("Repair pickup details were validated but not found.");
      }
      scene.entities.push({
        id: operation.pickupEntityId,
        name: item.name,
        kind: "item",
        components: {
          transform: {
            position: { ...operation.position },
            size: { width: 32, height: 32 },
            layer: 10,
          },
          visual: {
            mode: "asset",
            assetId: item.assetId,
            opacity: 1,
          },
          collider: {
            shape: "rectangle",
            offset: { x: 0, y: 0 },
            isTrigger: true,
          },
          interaction: {
            prompt: operation.prompt,
            action: "collectItem",
          },
          inventoryPickup: {
            itemId: requiredItemId,
          },
        },
      });
      return;
    }
    case "set-dialogue-lines": {
      const entity = findEntityInScene(
        document,
        operation.sceneId,
        operation.entityId,
      );
      const parsedLines = parseSupportTextLines(operation.lines);
      if (!parsedLines.ok) {
        throw new Error("Dialogue lines were validated but not found.");
      }
      entity.components.dialogue = {
        lines: parsedLines.lines,
      };
      return;
    }
    case "add-scene-from-template":
      document.scenes.push(createSceneFromTemplate(document, operation));
      return;
    case "connect-scenes":
      connectScenes(document, operation);
      return;
    case "set-scene-theme":
      findScene(document, operation.sceneId).themeId = operation.themeId;
      return;
    case "move-entity":
      findEntityInScene(
        document,
        operation.sceneId,
        operation.entityId,
      ).components.transform!.position = { ...operation.position };
      return;
    case "renameGame":
      document.title = operation.title;
      return;
    case "renameScene":
      findScene(document, operation.sceneId).name = operation.name;
      return;
    case "renameEntity":
      for (const entity of matchingPlayerEntities(
        document,
        findEntity(document, operation.entityId),
      )) {
        entity.name = operation.name;
      }
      synchronizeHazardTypeNames(document, operation.entityId, operation.name);
      return;
    case "moveEntity":
      findEntity(document, operation.entityId).components.transform!.position =
        { ...operation.position };
      return;
    case "changeEntityColor":
      for (const entity of matchingPlayerEntities(
        document,
        findEntity(document, operation.entityId),
      )) {
        changeEntityColor(entity, operation.color);
      }
      return;
    case "changeEntityAsset":
      for (const entity of matchingPlayerEntities(
        document,
        findEntity(document, operation.entityId),
      )) {
        changeEntityAsset(document, entity, operation);
      }
      return;
    case "changePlayerSpeed":
      for (const entity of matchingPlayerEntities(
        document,
        findPlayerControlEntity(document, operation.entityId),
      )) {
        entity.components.playerControl!.speed = operation.speed;
      }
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
    if (!isRepairMissingKeyForGoalOperation(operation)) {
      return normalized.issues;
    }

    const blockingIssues = normalized.issues.filter(
      (issue) => !isRepairableMissingKeyGoalIssue(document, operation, issue),
    );
    if (blockingIssues.length > 0) {
      return normalized.issues;
    }
  }

  switch (operation.type) {
    case "set-player-move-speed":
      return [
        ...validatePlayerControlEntity(document, operation.entityId),
        ...validatePositiveNumber(operation.speed, "speed"),
      ];
    case "set-player-jump-height":
      return [
        ...validatePlayerControlEntity(document, operation.entityId),
        ...validateNumberInRange(
          operation.jumpVisualHeight,
          "jumpVisualHeight",
          0,
          160,
        ),
      ];
    case "set-arcade-lives":
      return [
        ...validateArcadeLoopSystem(document),
        ...validateIntegerInRange(operation.lives, "lives", 1, 9),
      ];
    case "set-arcade-presentation":
      return validateArcadeLoopSystem(document);
    case "set-arcade-timer":
      return [
        ...validateArcadeLoopSystem(document),
        ...validateIntegerInRange(
          operation.durationSeconds,
          "durationSeconds",
          ARCADE_TIMER_MIN_SECONDS,
          ARCADE_TIMER_MAX_SECONDS,
        ),
        ...validateArcadeTimerEndBehavior(operation.endBehavior, "endBehavior"),
      ];
    case "set-arcade-difficulty":
      return [
        ...validateArcadeLoopSystem(document),
        ...validateArcadeDifficultyPreset(operation.preset, "preset"),
      ];
    case "change-arcade-difficulty":
      return [
        ...validateArcadeLoopSystem(document),
        ...validateArcadeDifficultyDirection(operation.direction, "direction"),
      ];
    case "set-arcade-hazard-concurrency":
      return [
        ...validateArcadeHazardConfiguration(document),
        ...validateIntegerInRange(
          operation.maxConcurrent,
          "maxConcurrent",
          1,
          5,
        ),
      ];
    case "change-arcade-hazard-concurrency":
      return [
        ...validateArcadeHazardConfiguration(document),
        ...validateArcadeHazardConcurrencyDirection(
          operation.direction,
          "direction",
        ),
      ];
    case "set-arcade-hazard-frequency":
      return [
        ...validateArcadeHazardConfiguration(document),
        ...validateNumberInRange(
          operation.frequencyMultiplier,
          "frequencyMultiplier",
          ARCADE_HAZARD_FREQUENCY_MIN,
          ARCADE_HAZARD_FREQUENCY_MAX,
        ),
        ...validateOneDecimalGrid(
          operation.frequencyMultiplier,
          "frequencyMultiplier",
        ),
      ];
    case "change-arcade-hazard-frequency":
      return [
        ...validateArcadeHazardConfiguration(document),
        ...validateArcadeHazardFrequencyDirection(
          operation.direction,
          "direction",
        ),
      ];
    case "set-arcade-hazard-global-speed":
      return [
        ...validateArcadeHazardConfiguration(document),
        ...validateArcadeHazardSpeedMultiplier(
          operation.speedMultiplier,
          "speedMultiplier",
        ),
      ];
    case "change-arcade-hazard-global-speed":
      return [
        ...validateArcadeHazardConfiguration(document),
        ...validateArcadeHazardSpeedDirection(operation.direction, "direction"),
      ];
    case "set-arcade-hazard-type-speed":
      return [
        ...validateArcadeHazardConfiguration(document),
        ...validateArcadeHazardTypeId(document, operation.hazardTypeId),
        ...validateArcadeHazardSpeedMultiplier(
          operation.speedMultiplier,
          "speedMultiplier",
        ),
      ];
    case "change-arcade-hazard-type-speed":
      return [
        ...validateArcadeHazardConfiguration(document),
        ...validateArcadeHazardTypeId(document, operation.hazardTypeId),
        ...validateArcadeHazardSpeedDirection(operation.direction, "direction"),
      ];
    case "set-arcade-hazard-movement-variety":
      return [
        ...validateArcadeHazardConfiguration(document),
        ...validateArcadeHazardMovementVariety(
          operation.movementVariety,
          "movementVariety",
        ),
      ];
    case "set-arcade-hazard-type-motion":
      return [
        ...validateArcadeHazardConfiguration(document),
        ...validateArcadeHazardTypeId(document, operation.hazardTypeId),
        ...validateArcadeHazardMotionProfiles(
          document,
          operation.hazardTypeId,
          operation.motionProfiles,
          "motionProfiles",
        ),
      ];
    case "increase-arcade-hazard-type-abundance":
      return [
        ...validateArcadeHazardConfiguration(document),
        ...validateArcadeHazardTypeId(document, operation.hazardTypeId),
      ];
    case "set-arcade-spawn-rate":
      return [
        ...validateArcadeLoopSystem(document),
        ...validateNumberInRange(
          operation.spawnRateMultiplier,
          "spawnRateMultiplier",
          0.5,
          2,
        ),
      ];
    case "add-arcade-checkpoint":
      return [
        ...validateArcadeLoopSystem(document),
        ...validateSceneId(document, operation.sceneId),
        ...validateUniqueEntityId(
          document,
          operation.checkpointId,
          "checkpointId",
        ),
        ...validateId(operation.checkpointId, "checkpointId"),
        ...validateUniqueSpawnId(
          document,
          operation.sceneId,
          operation.spawnId,
        ),
        ...validateId(operation.spawnId, "spawnId"),
        ...validatePosition(operation.position, "position"),
        ...validateSize(operation.size, "size"),
      ];
    case "add-inventory-item":
      return [
        ...validateUniqueInventoryItemId(document, operation.itemId),
        ...validateId(operation.itemId, "itemId"),
        ...validateNonEmptyString(operation.name, "name"),
        ...validateAssetId(document, operation.assetId, "assetId"),
        ...(operation.description === undefined
          ? []
          : validateNonEmptyString(operation.description, "description")),
      ];
    case "add-container":
      return [
        ...validateSceneId(document, operation.sceneId),
        ...validateUniqueEntityId(document, operation.entityId),
        ...validateId(operation.entityId, "entityId"),
        ...validateAssetId(document, operation.closedAssetId, "closedAssetId"),
        ...validateAssetId(document, operation.openAssetId, "openAssetId"),
        ...validatePosition(operation.position, "position"),
        ...validateNonEmptyString(operation.prompt, "prompt"),
        ...validateRewardItemIds(document, operation.rewardItemIds),
      ];
    case "add-inventory-pickup":
      return [
        ...validateSceneId(document, operation.sceneId),
        ...validateUniqueEntityId(document, operation.entityId),
        ...validateId(operation.entityId, "entityId"),
        ...validateInventoryItemId(document, operation.itemId),
        ...validatePosition(operation.position, "position"),
        ...validateNonEmptyString(operation.prompt, "prompt"),
      ];
    case "copy-shared-catalog-asset":
      return validateSharedCatalogEntryId(operation.catalogEntryId);
    case "add-asset-decoration":
      return [
        ...validateSceneId(document, operation.sceneId),
        ...validateUniqueEntityId(document, operation.entityId),
        ...validateId(operation.entityId, "entityId"),
        ...validateAssetId(document, operation.assetId, "assetId"),
        ...validateNonEmptyString(operation.name, "name"),
        ...validatePosition(operation.position, "position"),
        ...validateSize(operation.size, "size"),
      ];
    case "set-goal-required-item":
      return [
        ...validateSceneId(document, operation.sceneId),
        ...validateEntityIdInScene(
          document,
          operation.sceneId,
          operation.entityId,
        ),
        ...validateGoalEntityInScene(
          document,
          operation.sceneId,
          operation.entityId,
        ),
        ...validateInventoryItemId(
          document,
          operation.requiredItemId,
          "requiredItemId",
        ),
        ...validateNonEmptyString(operation.lockedPrompt, "lockedPrompt"),
        ...(operation.successPrompt === undefined
          ? []
          : validateNonEmptyString(operation.successPrompt, "successPrompt")),
        ...(operation.visualAssetId === undefined
          ? []
          : validateAssetId(
              document,
              operation.visualAssetId,
              "visualAssetId",
            )),
      ];
    case "repair-missing-key-for-goal":
      return [
        ...validateSceneId(document, operation.sceneId),
        ...validateEntityIdInScene(
          document,
          operation.sceneId,
          operation.entityId,
        ),
        ...validateGoalEntityInScene(
          document,
          operation.sceneId,
          operation.entityId,
        ),
        ...validateRepairGoalRequiredItem(
          document,
          operation.sceneId,
          operation.entityId,
          operation,
        ),
      ];
    case "set-dialogue-lines": {
      const parsedLines = parseSupportTextLines(operation.lines);
      return [
        ...validateSceneId(document, operation.sceneId),
        ...validateEntityIdInScene(
          document,
          operation.sceneId,
          operation.entityId,
        ),
        ...validateDialogueEntityInScene(
          document,
          operation.sceneId,
          operation.entityId,
        ),
        ...(parsedLines.ok ? [] : parsedLines.issues),
      ];
    }
    case "add-scene-from-template":
      return [
        ...validateUniqueSceneId(document, operation.sceneId),
        ...validateId(operation.sceneId, "sceneId"),
        ...validateNonEmptyString(operation.name, "name"),
        ...validateId(operation.themeId, "themeId"),
        ...(operation.sourceSceneId === undefined
          ? []
          : validateSceneId(document, operation.sourceSceneId)),
      ];
    case "connect-scenes":
      return [
        ...validateSceneId(document, operation.fromSceneId),
        ...validateSceneId(document, operation.toSceneId),
        ...validateExitId(document, operation.fromSceneId, operation.exitId),
        ...validateSpawnId(
          document,
          operation.toSceneId,
          operation.targetSpawnId,
        ),
      ];
    case "set-scene-theme":
      return [
        ...validateSceneId(document, operation.sceneId),
        ...validateId(operation.themeId, "themeId"),
      ];
    case "move-entity":
      return [
        ...validateSceneId(document, operation.sceneId),
        ...validateEntityIdInScene(
          document,
          operation.sceneId,
          operation.entityId,
        ),
        ...validatePosition(operation.position, "position"),
      ];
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
    default:
      return [
        {
          path: "type",
          code: "invalid_value",
          message: "Operation type is not supported.",
        },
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

const validateUniqueSceneId = (
  document: GameDocument,
  sceneId: string,
): GameDocumentIssue[] =>
  document.scenes.some((scene) => scene.id === sceneId)
    ? [
        {
          path: "sceneId",
          code: "duplicate_id",
          message: "Operation sceneId must be unique.",
        },
      ]
    : [];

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

const validateEntityIdInScene = (
  document: GameDocument,
  sceneId: string,
  entityId: string,
): GameDocumentIssue[] => {
  const scene = document.scenes.find((candidate) => candidate.id === sceneId);
  if (!scene) {
    return [];
  }

  return scene.entities.some((entity) => entity.id === entityId)
    ? []
    : [
        {
          path: "entityId",
          code: "missing_reference",
          message: "Operation entityId must reference an entity in the scene.",
        },
      ];
};

const validateUniqueEntityId = (
  document: GameDocument,
  entityId: string,
  path = "entityId",
): GameDocumentIssue[] =>
  document.scenes.some((scene) =>
    scene.entities.some((entity) => entity.id === entityId),
  )
    ? [
        {
          path,
          code: "duplicate_id",
          message: `Operation ${path} must be unique.`,
        },
      ]
    : [];

const validateUniqueSpawnId = (
  document: GameDocument,
  sceneId: string,
  spawnId: string,
): GameDocumentIssue[] => {
  const scene = document.scenes.find((candidate) => candidate.id === sceneId);
  if (!scene) {
    return [];
  }

  return scene.spawns.some((spawn) => spawn.id === spawnId)
    ? [
        {
          path: "spawnId",
          code: "duplicate_id",
          message: "Operation spawnId must be unique in the scene.",
        },
      ]
    : [];
};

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

const validateAssetId = (
  document: GameDocument,
  assetId: string,
  path: string,
): GameDocumentIssue[] => {
  const idIssues = validateId(assetId, path);
  if (idIssues.length > 0) {
    return idIssues;
  }

  return document.assets.some((asset) => asset.id === assetId)
    ? []
    : [
        {
          path,
          code: "missing_reference",
          message:
            "Operation asset id must reference an asset in the manifest.",
        },
      ];
};

const validateSharedCatalogEntryId = (
  catalogEntryId: string,
): GameDocumentIssue[] => {
  const idIssues = validateId(catalogEntryId, "catalogEntryId");
  if (idIssues.length > 0) {
    return idIssues;
  }

  try {
    resolveSharedAssetCatalogEntry(catalogEntryId);
    return [];
  } catch {
    return [
      {
        path: "catalogEntryId",
        code: "missing_reference",
        message: "Operation catalogEntryId must reference a shared asset.",
      },
    ];
  }
};

const validateUniqueInventoryItemId = (
  document: GameDocument,
  itemId: string,
): GameDocumentIssue[] =>
  document.inventory.items.some((item) => item.id === itemId)
    ? [
        {
          path: "itemId",
          code: "duplicate_id",
          message: "Operation itemId must be unique.",
        },
      ]
    : [];

const validateInventoryItemId = (
  document: GameDocument,
  itemId: string,
  path = "itemId",
): GameDocumentIssue[] => {
  const idIssues = validateId(itemId, path);
  if (idIssues.length > 0) {
    return idIssues;
  }

  return document.inventory.items.some((item) => item.id === itemId)
    ? []
    : [
        {
          path,
          code: "missing_reference",
          message: "Operation item id must reference an inventory item.",
        },
      ];
};

const validateGoalEntityInScene = (
  document: GameDocument,
  sceneId: string,
  entityId: string,
): GameDocumentIssue[] => {
  const scene = document.scenes.find((candidate) => candidate.id === sceneId);
  const entity = scene?.entities.find((candidate) => candidate.id === entityId);
  if (!scene || !entity) {
    return [];
  }

  return entity.components.goal
    ? []
    : [
        {
          path: "entityId",
          code: "missing_component",
          message: "Operation entity must include a goal component.",
        },
      ];
};

const validateDialogueEntityInScene = (
  document: GameDocument,
  sceneId: string,
  entityId: string,
): GameDocumentIssue[] => {
  const scene = document.scenes.find((candidate) => candidate.id === sceneId);
  const entity = scene?.entities.find((candidate) => candidate.id === entityId);
  if (!scene || !entity) {
    return [];
  }

  return entity.components.dialogue &&
    entity.components.interaction?.action === "showDialogue"
    ? []
    : [
        {
          path: "entityId",
          code: "missing_component",
          message:
            "Operation entity must include showDialogue interaction and dialogue.",
        },
      ];
};

const validateRepairGoalRequiredItem = (
  document: GameDocument,
  sceneId: string,
  entityId: string,
  operation: Extract<
    GameDocumentOperation,
    { type: "repair-missing-key-for-goal" }
  >,
): GameDocumentIssue[] => {
  const scene = document.scenes.find((candidate) => candidate.id === sceneId);
  const entity = scene?.entities.find((candidate) => candidate.id === entityId);
  const existingRequiredItemId = entity?.components.goal?.requiredItemId;
  const requiredItemId = operation.requiredItemId ?? existingRequiredItemId;
  if (!scene || !entity || !entity.components.goal) {
    return [];
  }

  if (!requiredItemId) {
    return [
      {
        path: "entityId",
        code: "missing_component",
        message: "Repair goal must include an inventory item.",
      },
    ];
  }

  const issues: GameDocumentIssue[] = [];
  if (
    existingRequiredItemId &&
    operation.requiredItemId &&
    operation.requiredItemId !== existingRequiredItemId
  ) {
    issues.push({
      path: "requiredItemId",
      code: "invalid_value",
      message: "Repair requiredItemId must match the existing goal item.",
    });
  }
  if (operation.requiredItemId) {
    issues.push(
      ...validateId(operation.requiredItemId, "requiredItemId"),
      ...(operation.lockedPrompt === undefined
        ? [
            {
              path: "lockedPrompt",
              code: "missing_value",
              message:
                "Repair lockedPrompt is required when setting a goal key.",
            } satisfies GameDocumentIssue,
          ]
        : validateNonEmptyString(operation.lockedPrompt, "lockedPrompt")),
      ...(operation.successPrompt === undefined
        ? []
        : validateNonEmptyString(operation.successPrompt, "successPrompt")),
      ...(operation.visualAssetId === undefined
        ? []
        : validateAssetId(document, operation.visualAssetId, "visualAssetId")),
    );
  }

  const itemExists = document.inventory.items.some(
    (item) => item.id === requiredItemId,
  );
  const hasSameSceneSource = hasInventoryItemSourceInScene(
    scene,
    requiredItemId,
  );

  if (!existingRequiredItemId && operation.requiredItemId && itemExists) {
    if (hasSameSceneSource) {
      issues.push({
        path: "requiredItemId",
        code: "invalid_value",
        message: "Repair proposal item must be unavailable in the goal scene.",
      });
    }
  }

  if (existingRequiredItemId && itemExists && hasSameSceneSource) {
    return [
      {
        path: "entityId",
        code: "invalid_value",
        message: "Repair goal already has a same-scene item source.",
      },
    ];
  }

  if (!itemExists) {
    issues.push(
      ...(operation.itemName === undefined
        ? [
            {
              path: "itemName",
              code: "missing_value",
              message:
                "Repair itemName is required when the key item is missing.",
            } satisfies GameDocumentIssue,
          ]
        : validateNonEmptyString(operation.itemName, "itemName")),
      ...(operation.assetId === undefined
        ? [
            {
              path: "assetId",
              code: "missing_value",
              message:
                "Repair assetId is required when the key item is missing.",
            } satisfies GameDocumentIssue,
          ]
        : validateAssetId(document, operation.assetId, "assetId")),
    );
  }

  if (!hasSameSceneSource) {
    issues.push(
      ...(operation.pickupEntityId === undefined
        ? [
            {
              path: "pickupEntityId",
              code: "missing_value",
              message:
                "Repair pickupEntityId is required when the key is not placed.",
            } satisfies GameDocumentIssue,
          ]
        : [
            ...validateUniqueEntityId(
              document,
              operation.pickupEntityId,
              "pickupEntityId",
            ),
            ...validateId(operation.pickupEntityId, "pickupEntityId"),
          ]),
      ...(operation.position === undefined
        ? [
            {
              path: "position",
              code: "missing_value",
              message:
                "Repair position is required when the key is not placed.",
            } satisfies GameDocumentIssue,
          ]
        : validatePosition(operation.position, "position")),
      ...(operation.prompt === undefined
        ? [
            {
              path: "prompt",
              code: "missing_value",
              message: "Repair prompt is required when the key is not placed.",
            } satisfies GameDocumentIssue,
          ]
        : validateNonEmptyString(operation.prompt, "prompt")),
    );
  }

  return issues;
};

const validateRewardItemIds = (
  document: GameDocument,
  rewardItemIds: string[],
): GameDocumentIssue[] => {
  if (!Array.isArray(rewardItemIds) || rewardItemIds.length === 0) {
    return [
      {
        path: "rewardItemIds",
        code: "invalid_type",
        message: "Operation rewardItemIds must be a non-empty array.",
      },
    ];
  }

  const itemIds = new Set(document.inventory.items.map((item) => item.id));
  return rewardItemIds.flatMap((itemId, index) => [
    ...validateId(itemId, `rewardItemIds[${index}]`),
    ...(itemIds.has(itemId)
      ? []
      : [
          {
            path: `rewardItemIds[${index}]`,
            code: "missing_reference",
            message: "Operation reward item must reference an inventory item.",
          },
        ]),
  ]);
};

const validateExitId = (
  document: GameDocument,
  sceneId: string,
  exitId: string,
): GameDocumentIssue[] => {
  const scene = document.scenes.find((candidate) => candidate.id === sceneId);
  if (!scene) {
    return [];
  }

  return scene.exits.some((exit) => exit.id === exitId) ||
    scene.entities.some(
      (entity) => entity.id === exitId && entity.kind === "goal",
    )
    ? []
    : [
        {
          path: "exitId",
          code: "missing_reference",
          message: "Operation exitId must reference an exit in the scene.",
        },
      ];
};

const validateSpawnId = (
  document: GameDocument,
  sceneId: string,
  spawnId: string,
): GameDocumentIssue[] => {
  const scene = document.scenes.find((candidate) => candidate.id === sceneId);
  if (!scene) {
    return [];
  }

  return scene.spawns.some((spawn) => spawn.id === spawnId)
    ? []
    : [
        {
          path: "targetSpawnId",
          code: "missing_reference",
          message: "Operation targetSpawnId must reference a target spawn.",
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

const validateArcadeLoopSystem = (
  document: GameDocument,
): GameDocumentIssue[] =>
  document.systems.some(
    (system) => system.id === "arcade-loop" && system.enabled,
  )
    ? []
    : [
        {
          path: "type",
          code: "missing_reference",
          message: "Operation requires an enabled arcade loop system.",
        },
      ];

const validateArcadeHazardConfiguration = (
  document: GameDocument,
): GameDocumentIssue[] => {
  const loopIssues = validateArcadeLoopSystem(document);
  if (loopIssues.length > 0) {
    return loopIssues;
  }
  return findArcadeLoopSystem(document).hazards
    ? []
    : [
        {
          path: "type",
          code: "missing_reference",
          message: "Operation requires a configured arcade hazard pool.",
        },
      ];
};

const validateArcadeHazardConcurrencyDirection = (
  value: string,
  path: string,
): GameDocumentIssue[] =>
  value === "increase" || value === "decrease"
    ? []
    : [
        {
          path,
          code: "invalid_value",
          message:
            "Operation hazard concurrency direction must be increase or decrease.",
        },
      ];

const validateArcadeHazardFrequencyDirection = (
  value: string,
  path: string,
): GameDocumentIssue[] =>
  value === "increase" || value === "decrease"
    ? []
    : [
        {
          path,
          code: "invalid_value",
          message:
            "Operation hazard frequency direction must be increase or decrease.",
        },
      ];

const validateArcadeHazardSpeedDirection = (
  value: string,
  path: string,
): GameDocumentIssue[] =>
  value === "increase" || value === "decrease"
    ? []
    : [
        {
          path,
          code: "invalid_value",
          message:
            "Operation hazard speed direction must be increase or decrease.",
        },
      ];

const validateArcadeHazardSpeedMultiplier = (
  value: number,
  path: string,
): GameDocumentIssue[] => [
  ...validateNumberInRange(
    value,
    path,
    ARCADE_HAZARD_SPEED_MIN,
    ARCADE_HAZARD_SPEED_MAX,
  ),
  ...validateOneDecimalGrid(value, path),
];

const validateArcadeHazardTypeId = (
  document: GameDocument,
  hazardTypeId: string,
): GameDocumentIssue[] => {
  const arcadeSystem = document.systems.find(
    (system) => system.id === "arcade-loop" && system.enabled,
  );
  if (arcadeSystem?.id !== "arcade-loop" || !arcadeSystem.hazards) {
    return [];
  }

  return arcadeSystem.hazards.types.some((type) => type.id === hazardTypeId)
    ? []
    : [
        {
          path: "hazardTypeId",
          code: "invalid_value",
          message: "Operation must reference an existing hazard type.",
        },
      ];
};

const validateArcadeHazardMovementVariety = (
  value: ArcadeHazardMovementVariety,
  path: string,
): GameDocumentIssue[] =>
  value === "straight-only" || value === "mixed" || value === "varied"
    ? []
    : [
        {
          path,
          code: "invalid_value",
          message:
            "Operation hazard movement variety must be straight-only, mixed, or varied.",
        },
      ];

const validateArcadeHazardMotionProfiles = (
  document: GameDocument,
  hazardTypeId: string,
  profiles: HazardMotionProfile[],
  path: string,
): GameDocumentIssue[] => {
  if (!Array.isArray(profiles) || profiles.length === 0) {
    return [
      {
        path,
        code: "invalid_value",
        message: "Operation hazard motion profiles must be a non-empty array.",
      },
    ];
  }
  const arcadeSystem = document.systems.find(
    (system) => system.id === "arcade-loop" && system.enabled,
  );
  const configured =
    arcadeSystem?.id === "arcade-loop"
      ? arcadeSystem.hazards?.types.find((type) => type.id === hazardTypeId)
          ?.motionProfiles
      : undefined;
  const issues = profiles.flatMap((profile, index) =>
    configured?.includes(profile)
      ? []
      : [
          {
            path: `${path}[${index}]`,
            code: "invalid_value" as const,
            message:
              "Operation hazard motion profile must be configured for its hazard type.",
          },
        ],
  );
  if (new Set(profiles).size !== profiles.length) {
    issues.push({
      path,
      code: "invalid_value",
      message: "Operation hazard motion profiles must be unique.",
    });
  }
  return issues;
};

const validateArcadeTimerEndBehavior = (
  value: string,
  path: string,
): GameDocumentIssue[] =>
  value === "complete" || value === "game-over"
    ? []
    : [
        {
          path,
          code: "invalid_value",
          message: "Operation timer endBehavior must be complete or game-over.",
        },
      ];

const validateArcadeDifficultyPreset = (
  value: string,
  path: string,
): GameDocumentIssue[] =>
  value === "very-easy" ||
  value === "easy" ||
  value === "normal" ||
  value === "hard" ||
  value === "very-hard"
    ? []
    : [
        {
          path,
          code: "invalid_value",
          message:
            "Operation difficulty preset must be very-easy, easy, normal, hard, or very-hard.",
        },
      ];

const validateArcadeDifficultyDirection = (
  value: string,
  path: string,
): GameDocumentIssue[] =>
  value === "harder" || value === "easier"
    ? []
    : [
        {
          path,
          code: "invalid_value",
          message: "Operation difficulty direction must be harder or easier.",
        },
      ];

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

const validateId = (value: string, path: string): GameDocumentIssue[] => {
  const issues = validateNonEmptyString(value, path);
  if (issues.length > 0) {
    return issues;
  }

  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value)
    ? []
    : [
        {
          path,
          code: "invalid_id",
          message: "Operation id must use kebab-case.",
        },
      ];
};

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

const validateSize = (value: unknown, path: string): GameDocumentIssue[] => {
  if (
    typeof value === "object" &&
    value !== null &&
    "width" in value &&
    "height" in value &&
    typeof value.width === "number" &&
    Number.isFinite(value.width) &&
    value.width > 0 &&
    typeof value.height === "number" &&
    Number.isFinite(value.height) &&
    value.height > 0
  ) {
    return [];
  }

  return [
    {
      path,
      code: "invalid_type",
      message: "Operation size must include positive width and height numbers.",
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

const validateNumberInRange = (
  value: number,
  path: string,
  min: number,
  max: number,
): GameDocumentIssue[] =>
  typeof value === "number" &&
  Number.isFinite(value) &&
  value >= min &&
  value <= max
    ? []
    : [
        {
          path,
          code: "invalid_range",
          message: `Operation value must be between ${min} and ${max}.`,
        },
      ];

const validateOneDecimalGrid = (
  value: number,
  path: string,
): GameDocumentIssue[] =>
  typeof value === "number" &&
  Number.isFinite(value) &&
  Math.abs(value * 10 - Math.round(value * 10)) < Number.EPSILON * 16
    ? []
    : [
        {
          path,
          code: "invalid_precision",
          message: "Operation value must use one-decimal increments.",
        },
      ];

const validateIntegerInRange = (
  value: number,
  path: string,
  min: number,
  max: number,
): GameDocumentIssue[] =>
  typeof value === "number" &&
  Number.isInteger(value) &&
  value >= min &&
  value <= max
    ? []
    : [
        {
          path,
          code: "invalid_range",
          message: `Operation value must be an integer between ${min} and ${max}.`,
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

const matchingPlayerEntities = (
  document: GameDocument,
  targetEntity: GameEntity,
): GameEntity[] => {
  if (targetEntity.kind !== "player") {
    return [targetEntity];
  }

  return document.scenes
    .flatMap((scene) => scene.entities)
    .filter((entity) => entity.kind === "player");
};

const changeEntityAsset = (
  document: GameDocument,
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

  const manifestAsset = document.assets.find(
    (asset) => asset.id === operation.assetId,
  );
  const catalogEntryId =
    manifestAsset?.source?.type === "shared-warehouse"
      ? manifestAsset.source.catalogAssetId
      : undefined;
  const catalogEntry = catalogEntryId
    ? resolveSharedAssetCatalogEntry(catalogEntryId)
    : undefined;
  if (catalogEntry && entity.components.transform) {
    const containingScene =
      entity.id === ARCADE_BACKGROUND_ENTITY_ID
        ? document.scenes.find((scene) =>
            scene.entities.some((candidate) => candidate.id === entity.id),
          )
        : undefined;
    const nextSize = containingScene
      ? { ...containingScene.world.size }
      : { ...catalogEntry.defaultSize };
    entity.components.transform.size = nextSize;
    if (
      entity.components.collider?.shape === "rectangle" &&
      entity.components.collider.size
    ) {
      entity.components.collider.size = { ...nextSize };
    } else if (
      entity.components.collider?.shape === "circle" &&
      entity.components.collider.radius !== undefined
    ) {
      entity.components.collider.radius =
        Math.min(nextSize.width, nextSize.height) / 2;
    }
  }

  const itemId = entity.components.inventoryPickup?.itemId;
  const inventoryItem = itemId
    ? document.inventory.items.find((item) => item.id === itemId)
    : undefined;
  if (inventoryItem) {
    inventoryItem.assetId = operation.assetId;
  }
};

const createSceneFromTemplate = (
  document: GameDocument,
  operation: Extract<
    GameDocumentOperation,
    { type: "add-scene-from-template" }
  >,
): GameScene => {
  const sourceScene = operation.sourceSceneId
    ? findScene(document, operation.sourceSceneId)
    : findScene(document, document.startSceneId);

  return {
    id: operation.sceneId,
    name: operation.name,
    themeId: operation.themeId,
    world: {
      size: { ...sourceScene.world.size },
      backgroundColor:
        operation.themeId === "night-forest"
          ? "#26335f"
          : sourceScene.world.backgroundColor,
      ...(sourceScene.world.grid
        ? { grid: { ...sourceScene.world.grid } }
        : {}),
    },
    ...(sourceScene.terrain
      ? { terrain: cloneTerrain(sourceScene.terrain) }
      : {}),
    spawns: [
      {
        id: "player-start",
        position: { ...sourceScene.spawns[0].position },
        facing: sourceScene.spawns[0].facing,
      },
    ],
    exits: [],
    entities: createSceneTemplateEntities(document, sourceScene, operation),
  };
};

const createSceneTemplateEntities = (
  document: GameDocument,
  sourceScene: GameScene,
  operation: Extract<
    GameDocumentOperation,
    { type: "add-scene-from-template" }
  >,
): GameEntity[] => {
  const sourcePlayer = sourceScene.entities.find(
    (entity) => entity.kind === "player",
  );
  if (!sourcePlayer) {
    return [];
  }

  const player: GameEntity = {
    ...sourcePlayer,
    id: nextAvailableEntityId(document, `${operation.sceneId}-player`),
    components: cloneComponents(sourcePlayer.components),
  };

  if (player.components.transform) {
    player.components.transform.position = {
      ...sourceScene.spawns[0].position,
    };
  }

  return [player];
};

const connectScenes = (
  document: GameDocument,
  operation: Extract<GameDocumentOperation, { type: "connect-scenes" }>,
) => {
  const fromScene = findScene(document, operation.fromSceneId);
  const exit = fromScene.exits.find(
    (candidate) => candidate.id === operation.exitId,
  );

  if (exit) {
    exit.targetSceneId = operation.toSceneId;
    exit.targetSpawnId = operation.targetSpawnId;
  }

  const goal = fromScene.entities.find(
    (entity) => entity.id === operation.exitId && entity.kind === "goal",
  );
  if (goal?.components.goal) {
    goal.components.goal.targetSceneId = operation.toSceneId;
    goal.components.goal.targetSpawnId = operation.targetSpawnId;
  }
};

const nextAvailableEntityId = (document: GameDocument, baseId: string) => {
  const entityIds = new Set(
    document.scenes.flatMap((scene) =>
      scene.entities.map((entity) => entity.id),
    ),
  );
  if (!entityIds.has(baseId)) {
    return baseId;
  }

  for (let index = 2; index <= 999; index += 1) {
    const candidate = `${baseId}-${String(index).padStart(2, "0")}`;
    if (!entityIds.has(candidate)) {
      return candidate;
    }
  }

  return `${baseId}-overflow`;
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

const findEntityInScene = (
  document: GameDocument,
  sceneId: string,
  entityId: string,
): GameEntity => {
  const scene = findScene(document, sceneId);
  const entity = scene.entities.find((candidate) => candidate.id === entityId);
  if (!entity) {
    throw new Error(
      `Entity ${entityId} in scene ${sceneId} was validated but not found.`,
    );
  }

  return entity;
};

const findInventoryItem = (
  document: GameDocument,
  itemId: string,
): GameDocument["inventory"]["items"][number] => {
  const item = document.inventory.items.find(
    (candidate) => candidate.id === itemId,
  );
  if (!item) {
    throw new Error(`Inventory item ${itemId} was validated but not found.`);
  }

  return item;
};

const isRepairableMissingKeyGoalIssue = (
  document: GameDocument,
  operation: Extract<
    GameDocumentOperation,
    { type: "repair-missing-key-for-goal" }
  >,
  issue: GameDocumentIssue,
): boolean => {
  const requiredItemPath = goalRequiredItemPath(
    document,
    operation.sceneId,
    operation.entityId,
  );
  const requiredItemId = goalRequiredItemId(
    document,
    operation.sceneId,
    operation.entityId,
  );
  const sourceItemPaths = requiredItemId
    ? inventoryItemSourcePaths(document, operation.sceneId, requiredItemId)
    : [];

  return (
    (issue.path === requiredItemPath &&
      (issue.code === "missing_required_item_source" ||
        issue.code === "missing_reference")) ||
    (issue.code === "missing_reference" && sourceItemPaths.includes(issue.path))
  );
};

const goalRequiredItemId = (
  document: GameDocument,
  sceneId: string,
  entityId: string,
): string | null => {
  const scene = document.scenes.find((candidate) => candidate.id === sceneId);
  const entity = scene?.entities.find((candidate) => candidate.id === entityId);
  return entity?.components.goal?.requiredItemId ?? null;
};

const goalRequiredItemPath = (
  document: GameDocument,
  sceneId: string,
  entityId: string,
): string | null => {
  const sceneIndex = document.scenes.findIndex((scene) => scene.id === sceneId);
  const entityIndex =
    sceneIndex >= 0
      ? document.scenes[sceneIndex].entities.findIndex(
          (entity) => entity.id === entityId,
        )
      : -1;

  return sceneIndex >= 0 && entityIndex >= 0
    ? `scenes[${sceneIndex}].entities[${entityIndex}].components.goal.requiredItemId`
    : null;
};

const inventoryItemSourcePaths = (
  document: GameDocument,
  sceneId: string,
  itemId: string,
): string[] => {
  const sceneIndex = document.scenes.findIndex((scene) => scene.id === sceneId);
  if (sceneIndex < 0) {
    return [];
  }

  return document.scenes[sceneIndex].entities.flatMap((entity, entityIndex) => [
    ...(entity.components.inventoryPickup?.itemId === itemId
      ? [
          `scenes[${sceneIndex}].entities[${entityIndex}].components.inventoryPickup.itemId`,
        ]
      : []),
    ...(entity.components.container?.rewardItemIds.flatMap(
      (rewardItemId, rewardIndex) =>
        rewardItemId === itemId
          ? [
              `scenes[${sceneIndex}].entities[${entityIndex}].components.container.rewardItemIds[${rewardIndex}]`,
            ]
          : [],
    ) ?? []),
  ]);
};

const hasInventoryItemSourceInScene = (
  scene: GameScene,
  itemId: string,
): boolean =>
  scene.entities.some(
    (entity) =>
      entity.components.inventoryPickup?.itemId === itemId ||
      entity.components.container?.rewardItemIds.includes(itemId),
  );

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

const findArcadeLoopSystem = (
  document: GameDocument,
): Extract<GameSystem, { id: "arcade-loop" }> => {
  const system = document.systems.find(
    (candidate) => candidate.id === "arcade-loop" && candidate.enabled,
  );
  if (!system || system.id !== "arcade-loop") {
    throw new Error("Arcade loop system was validated but not found.");
  }

  return system;
};

const synchronizeHazardTypeNames = (
  document: GameDocument,
  entityId: string,
  label: string,
): void => {
  const arcadeSystem = document.systems.find(
    (candidate) => candidate.id === "arcade-loop" && candidate.enabled,
  );
  if (!arcadeSystem || arcadeSystem.id !== "arcade-loop") {
    return;
  }

  const hazardTypeId = arcadeSystem.hazards?.pool.find(
    (member) => member.entityId === entityId,
  )?.hazardTypeId;
  const hazardType = arcadeSystem.hazards?.types.find(
    (candidate) => candidate.id === hazardTypeId,
  );
  if (hazardType) {
    hazardType.label = label;
  }

  for (const member of arcadeSystem.hazards?.pool ?? []) {
    if (member.hazardTypeId === hazardTypeId) {
      const entity = maybeFindEntity(document, member.entityId);
      if (entity) {
        entity.name = label;
      }
    }
  }
};

const maybeFindEntity = (
  document: GameDocument,
  entityId: string,
): GameEntity | undefined =>
  document.scenes
    .flatMap((scene) => scene.entities)
    .find((entity) => entity.id === entityId);

const pruneUnreferencedSharedAssets = (document: GameDocument): void => {
  const referencedAssetIds = collectReferencedGameAssetIds(document);

  document.assets = document.assets.filter(
    (asset) =>
      asset.source?.type !== "shared-warehouse" ||
      referencedAssetIds.has(asset.id),
  );
};

const summarizeOperation = (
  operation: GameDocumentOperation,
  source?: GameDocument,
): string => {
  switch (operation.type) {
    case "set-player-move-speed":
      return `Set player move speed to ${operation.speed}.`;
    case "set-player-jump-height":
      return `Set player jump height to ${operation.jumpVisualHeight}.`;
    case "set-arcade-lives":
      return `Set arcade lives to ${operation.lives}.`;
    case "set-arcade-presentation":
      return "Set arcade presentation.";
    case "set-arcade-timer":
      return `Set arcade timer to ${operation.durationSeconds} seconds.`;
    case "set-arcade-difficulty": {
      const currentPreset = source
        ? (findArcadeLoopSystem(source).difficulty?.preset ?? "normal")
        : "normal";
      if (
        currentPreset === operation.preset &&
        (!source || !operationChangesDocument(source, operation))
      ) {
        if (currentPreset === "very-hard") {
          return "Arcade difficulty is already at maximum.";
        }
        if (currentPreset === "very-easy") {
          return "Arcade difficulty is already at minimum.";
        }
        return `Arcade difficulty is already ${currentPreset}.`;
      }
      return `Set arcade difficulty to ${operation.preset}.`;
    }
    case "change-arcade-difficulty": {
      const currentPreset = source
        ? (findArcadeLoopSystem(source).difficulty?.preset ?? "normal")
        : "normal";
      const index = ARCADE_DIFFICULTY_ORDER.indexOf(currentPreset);
      if (
        operation.direction === "harder" &&
        index === ARCADE_DIFFICULTY_ORDER.length - 1
      ) {
        return "Arcade difficulty is already at maximum.";
      }
      if (operation.direction === "easier" && index === 0) {
        return "Arcade difficulty is already at minimum.";
      }
      return `Made arcade difficulty ${operation.direction}.`;
    }
    case "set-arcade-hazard-concurrency": {
      const hazards = source ? findArcadeLoopSystem(source).hazards : undefined;
      if (hazards && operation.maxConcurrent > hazards.poolCapacity) {
        return "Arcade hazard concurrency is already at maximum for this game.";
      }
      if (hazards?.tuning?.maxConcurrent === operation.maxConcurrent) {
        return `Arcade hazard concurrency is already ${operation.maxConcurrent}.`;
      }
      return `Set arcade hazard concurrency to ${operation.maxConcurrent}.`;
    }
    case "change-arcade-hazard-concurrency": {
      const arcadeSystem = source ? findArcadeLoopSystem(source) : undefined;
      const current = arcadeSystem
        ? effectiveArcadeHazardConcurrency(arcadeSystem)
        : 2;
      if (operation.direction === "decrease" && current === 1) {
        return "Arcade hazard concurrency is already at minimum.";
      }
      if (
        operation.direction === "increase" &&
        arcadeSystem?.hazards &&
        current === arcadeSystem.hazards.poolCapacity
      ) {
        return "Arcade hazard concurrency is already at maximum for this game.";
      }
      return operation.direction === "increase"
        ? "Increased arcade hazard concurrency."
        : "Decreased arcade hazard concurrency.";
    }
    case "set-arcade-hazard-frequency":
      if (source && !operationChangesDocument(source, operation)) {
        return `Arcade hazard frequency is already set to ${operation.frequencyMultiplier}.`;
      }
      return `Set arcade hazard frequency to ${operation.frequencyMultiplier}.`;
    case "change-arcade-hazard-frequency": {
      const current = source
        ? effectiveArcadeHazardFrequency(findArcadeLoopSystem(source))
        : 1;
      if (
        operation.direction === "decrease" &&
        current === ARCADE_HAZARD_FREQUENCY_MIN
      ) {
        return "Arcade hazard frequency is already at minimum.";
      }
      if (
        operation.direction === "increase" &&
        current === ARCADE_HAZARD_FREQUENCY_MAX
      ) {
        return "Arcade hazard frequency is already at maximum.";
      }
      return operation.direction === "increase"
        ? "Increased arcade hazard frequency."
        : "Decreased arcade hazard frequency.";
    }
    case "set-arcade-hazard-global-speed":
      if (source && !operationChangesDocument(source, operation)) {
        return `Global arcade hazard speed is already set to ${operation.speedMultiplier}.${arcadeHazardSpeedClampGuidance(
          source,
          undefined,
          operation.speedMultiplier,
        )}`;
      }
      return `Set global arcade hazard speed to ${operation.speedMultiplier}.${arcadeHazardSpeedClampGuidance(
        source,
        undefined,
        operation.speedMultiplier,
      )}`;
    case "change-arcade-hazard-global-speed":
      return summarizeArcadeHazardSpeedChange(
        source,
        operation.direction,
        undefined,
      );
    case "set-arcade-hazard-type-speed":
      if (source && !operationChangesDocument(source, operation)) {
        return `${operation.hazardTypeId} hazard speed is already set to ${operation.speedMultiplier}.${arcadeHazardSpeedClampGuidance(
          source,
          operation.hazardTypeId,
          operation.speedMultiplier,
        )}`;
      }
      return `Set ${operation.hazardTypeId} hazard speed to ${operation.speedMultiplier}.${arcadeHazardSpeedClampGuidance(
        source,
        operation.hazardTypeId,
        operation.speedMultiplier,
      )}`;
    case "change-arcade-hazard-type-speed":
      return summarizeArcadeHazardSpeedChange(
        source,
        operation.direction,
        operation.hazardTypeId,
      );
    case "set-arcade-hazard-movement-variety":
      if (source && !operationChangesDocument(source, operation)) {
        return `Arcade hazard movement variety is already set to ${operation.movementVariety}.`;
      }
      return `Set arcade hazard movement variety to ${operation.movementVariety}.`;
    case "set-arcade-hazard-type-motion":
      if (source && !operationChangesDocument(source, operation)) {
        return `${operation.hazardTypeId} hazard motion profiles are already set.`;
      }
      return `Set ${operation.hazardTypeId} hazard motion profiles.`;
    case "increase-arcade-hazard-type-abundance": {
      const arcadeSystem = source ? findArcadeLoopSystem(source) : undefined;
      const hazards = arcadeSystem?.hazards;
      if (hazards?.types.length === 1) {
        return arcadeSystem &&
          effectiveArcadeHazardConcurrency(arcadeSystem) >= hazards.poolCapacity
          ? "Arcade hazard abundance is already at maximum for this game."
          : `Added another possible ${operation.hazardTypeId} hazard.`;
      }
      const hazardType = hazards?.types.find(
        (type) => type.id === operation.hazardTypeId,
      );
      const current = hazardType
        ? (hazards?.tuning?.types?.[operation.hazardTypeId]?.spawnWeight ??
          hazardType.spawnWeight)
        : 1;
      return current >= 5
        ? `${hazardType?.label ?? operation.hazardTypeId} are already at maximum abundance.`
        : `Increased ${operation.hazardTypeId} hazard abundance.`;
    }
    case "set-arcade-spawn-rate":
      return `Set arcade spawn rate to ${operation.spawnRateMultiplier}.`;
    case "add-arcade-checkpoint":
      return `Added arcade checkpoint ${operation.checkpointId}.`;
    case "add-inventory-item":
      return `Added inventory item ${operation.itemId}.`;
    case "add-container":
      return `Added container ${operation.entityId}.`;
    case "add-inventory-pickup":
      return `Added inventory pickup ${operation.entityId}.`;
    case "copy-shared-catalog-asset":
      return `Copied shared catalog asset ${operation.catalogEntryId}.`;
    case "add-asset-decoration":
      return `Added decoration ${operation.entityId}.`;
    case "set-goal-required-item":
      return `Set goal ${operation.entityId} required item.`;
    case "repair-missing-key-for-goal":
      return `Repaired key source for goal ${operation.entityId}.`;
    case "set-dialogue-lines":
      return `Set dialogue lines for ${operation.entityId}.`;
    case "add-scene-from-template":
      return `Added scene ${operation.sceneId}.`;
    case "connect-scenes":
      return `Connected ${operation.fromSceneId} to ${operation.toSceneId}.`;
    case "set-scene-theme":
      return `Set scene ${operation.sceneId} theme to ${operation.themeId}.`;
    case "move-entity":
      return `Moved entity ${operation.entityId}.`;
    case "renameGame":
      return "Renamed game.";
    case "renameScene":
      return `Renamed scene ${operation.sceneId}.`;
    case "renameEntity":
      return `Renamed entity ${operation.entityId}.`;
    case "moveEntity":
      return `Moved entity ${operation.entityId}.`;
    case "changeEntityColor":
      return `Changed entity ${operation.entityId} color.`;
    case "changeEntityAsset":
      return `Changed entity ${operation.entityId} asset.`;
    case "changePlayerSpeed":
      return "Changed player speed.";
    case "changeWorldBackground":
      return `Changed scene ${operation.sceneId} background.`;
  }
};

const cloneGameDocument = (document: GameDocument): GameDocument => ({
  ...document,
  metadata: { ...document.metadata },
  assets: document.assets.map((asset) => ({
    ...asset,
    ...(asset.source ? { source: { ...asset.source } } : {}),
    animations: asset.animations.map((animation) => ({
      ...animation,
      frames: [...animation.frames],
    })),
  })),
  systems: document.systems.map(cloneGameSystem),
  scenes: document.scenes.map((scene) => ({
    ...scene,
    world: {
      ...scene.world,
      size: { ...scene.world.size },
      ...(scene.world.grid ? { grid: { ...scene.world.grid } } : {}),
    },
    ...(scene.terrain ? { terrain: cloneTerrain(scene.terrain) } : {}),
    spawns: scene.spawns.map((spawn) => ({
      ...spawn,
      position: { ...spawn.position },
    })),
    exits: scene.exits.map((exit) => ({
      ...exit,
      position: { ...exit.position },
      size: { ...exit.size },
    })),
    entities: scene.entities.map((entity) => ({
      ...entity,
      components: cloneComponents(entity.components),
    })),
  })),
  inventory: {
    items: document.inventory.items.map((item) => ({ ...item })),
  },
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
  ...(components.arcadeObject
    ? { arcadeObject: { ...components.arcadeObject } }
    : {}),
  ...(components.fallingMotion
    ? { fallingMotion: { ...components.fallingMotion } }
    : {}),
  ...(components.projectileMotion
    ? {
        projectileMotion: {
          ...components.projectileMotion,
          spawnOffset: { ...components.projectileMotion.spawnOffset },
        },
      }
    : {}),
  ...(components.patrolMotion
    ? { patrolMotion: { ...components.patrolMotion } }
    : {}),
  ...(components.spawner
    ? {
        spawner: {
          ...components.spawner,
          lanes: [...components.spawner.lanes],
        },
      }
    : {}),
  ...(components.checkpoint
    ? { checkpoint: { ...components.checkpoint } }
    : {}),
  ...(components.interaction
    ? { interaction: { ...components.interaction } }
    : {}),
  ...(components.container
    ? {
        container: {
          ...components.container,
          rewardItemIds: [...components.container.rewardItemIds],
        },
      }
    : {}),
  ...(components.inventoryPickup
    ? { inventoryPickup: { ...components.inventoryPickup } }
    : {}),
  ...(components.dialogue
    ? { dialogue: { lines: [...components.dialogue.lines] } }
    : {}),
});

const cloneVisual = (
  visual: PrimitiveVisualComponent | AssetVisualComponent,
): PrimitiveVisualComponent | AssetVisualComponent => ({ ...visual });

const cloneGameSystem = (system: GameSystem): GameSystem => {
  if (system.id !== "arcade-loop") {
    return { ...system };
  }

  return {
    ...system,
    score: { ...system.score },
    lives: { ...system.lives },
    retry: { ...system.retry },
    ...(system.timer ? { timer: { ...system.timer } } : {}),
    ...(system.difficulty ? { difficulty: { ...system.difficulty } } : {}),
    ...(system.checkpoints ? { checkpoints: { ...system.checkpoints } } : {}),
    ...(system.hazards
      ? {
          hazards: {
            ...system.hazards,
            types: system.hazards.types.map((type) => ({
              ...type,
              allowedEntries: [...type.allowedEntries],
              motionProfiles: [...type.motionProfiles],
            })),
            pool: system.hazards.pool.map((member) => ({ ...member })),
            ...(system.hazards.tuning
              ? {
                  tuning: {
                    ...system.hazards.tuning,
                    ...(system.hazards.tuning.types
                      ? {
                          types: Object.fromEntries(
                            Object.entries(system.hazards.tuning.types).map(
                              ([id, tuning]) => [id, { ...tuning }],
                            ),
                          ),
                        }
                      : {}),
                  },
                }
              : {}),
          },
        }
      : {}),
  };
};

const effectiveArcadeHazardConcurrency = (
  arcadeSystem: Extract<GameSystem, { id: "arcade-loop" }>,
): number => {
  const hazards = arcadeSystem.hazards;
  if (!hazards) {
    return 1;
  }
  const baseline =
    ARCADE_HAZARD_CONCURRENCY_BY_DIFFICULTY[
      arcadeSystem.difficulty?.preset ?? "normal"
    ];
  return Math.min(
    hazards.poolCapacity,
    hazards.tuning?.maxConcurrent ?? baseline,
  );
};

const effectiveArcadeHazardFrequency = (
  arcadeSystem: Extract<GameSystem, { id: "arcade-loop" }>,
): number => arcadeSystem.hazards?.tuning?.frequencyMultiplier ?? 1;

const effectiveArcadeHazardGlobalSpeed = (
  arcadeSystem: Extract<GameSystem, { id: "arcade-loop" }>,
): number => arcadeSystem.hazards?.tuning?.globalSpeedMultiplier ?? 1;

const effectiveArcadeHazardTypeSpeed = (
  arcadeSystem: Extract<GameSystem, { id: "arcade-loop" }>,
  hazardTypeId: string,
): number =>
  arcadeSystem.hazards?.tuning?.types?.[hazardTypeId]?.speedMultiplier ??
  effectiveArcadeHazardGlobalSpeed(arcadeSystem);

const summarizeArcadeHazardSpeedChange = (
  source: GameDocument | undefined,
  direction: "increase" | "decrease",
  hazardTypeId: string | undefined,
): string => {
  const arcadeSystem = source ? findArcadeLoopSystem(source) : undefined;
  const current = arcadeSystem
    ? hazardTypeId
      ? effectiveArcadeHazardTypeSpeed(arcadeSystem, hazardTypeId)
      : effectiveArcadeHazardGlobalSpeed(arcadeSystem)
    : 1;
  if (direction === "decrease" && current === ARCADE_HAZARD_SPEED_MIN) {
    return hazardTypeId
      ? `${hazardTypeId} hazard speed is already at minimum.`
      : "Global arcade hazard speed is already at minimum.";
  }
  if (direction === "increase" && current === ARCADE_HAZARD_SPEED_MAX) {
    return hazardTypeId
      ? `${hazardTypeId} hazard speed is already at maximum.`
      : "Global arcade hazard speed is already at maximum.";
  }
  const next = steppedArcadeHazardSpeed(current, direction);
  const guidance = arcadeHazardSpeedClampGuidance(source, hazardTypeId, next);
  return hazardTypeId
    ? `${direction === "increase" ? "Increased" : "Decreased"} ${hazardTypeId} hazard speed.${guidance}`
    : `${direction === "increase" ? "Increased" : "Decreased"} global arcade hazard speed.${guidance}`;
};

const arcadeHazardSpeedClampGuidance = (
  source: GameDocument | undefined,
  hazardTypeId: string | undefined,
  explicitMultiplier: number,
): string => {
  if (!source) {
    return "";
  }
  const arcadeSystem = findArcadeLoopSystem(source);
  const hazards = arcadeSystem.hazards;
  if (!hazards) {
    return "";
  }
  const affectedTypes = hazards.types.filter((type) =>
    hazardTypeId
      ? type.id === hazardTypeId
      : hazards.tuning?.types?.[type.id]?.speedMultiplier === undefined,
  );
  const difficultyMultiplier = arcadeSystem.difficulty?.speedMultiplier ?? 1;
  const hazardTypeIdByEntityId = new Map(
    hazards.pool.map((member) => [member.entityId, member.hazardTypeId]),
  );
  const hazardTypesById = new Map(hazards.types.map((type) => [type.id, type]));
  const maximumLinearSpeedByTypeId = new Map<string, number>();
  for (const scene of source.scenes) {
    for (const entity of scene.entities) {
      const typeId = hazardTypeIdByEntityId.get(entity.id);
      const spawner = entity.components.spawner;
      if (!typeId || !spawner) {
        continue;
      }
      const hazardType = hazardTypesById.get(typeId);
      if (!hazardType) {
        continue;
      }
      const effectiveProfiles = effectiveArcadeHazardMotionProfilesForSpawner(
        hazardType.motionProfiles,
        hazards.tuning?.movementVariety,
        hazards.tuning?.types?.[typeId]?.motionProfiles,
        spawner.motionProfiles ?? ["straight"],
        spawner.allowedEntries ?? ["top"],
      );
      const maximumLinearSpeed = Math.min(
        ...effectiveProfiles.map(
          (profile) =>
            calculateArcadeHazardSpeedBounds(
              profile,
              spawner.weaveAmplitude,
              spawner.weaveFrequency,
            ).maximumLinearSpeed,
        ),
      );
      maximumLinearSpeedByTypeId.set(
        typeId,
        Math.min(
          maximumLinearSpeedByTypeId.get(typeId) ?? Number.POSITIVE_INFINITY,
          maximumLinearSpeed,
        ),
      );
    }
  }
  const guidance: string[] = [];
  if (
    affectedTypes.some(
      (type) =>
        type.baseSpeed *
          explicitMultiplier *
          (1 + type.speedVariation) *
          difficultyMultiplier >
        (maximumLinearSpeedByTypeId.get(type.id) ?? 500),
    )
  ) {
    guidance.push(" Final hazard speed is limited to the safe maximum.");
  }
  if (
    affectedTypes.some(
      (type) =>
        type.baseSpeed *
          explicitMultiplier *
          (1 - type.speedVariation) *
          difficultyMultiplier <
        30,
    )
  ) {
    guidance.push(" Final hazard speed is limited to the safe minimum.");
  }
  return guidance.join("");
};

const operationHasAuthoritativeSummary = (
  operation: GameDocumentOperation,
  source: GameDocument,
): boolean => {
  switch (operation.type) {
    case "set-arcade-hazard-global-speed":
      return Boolean(
        arcadeHazardSpeedClampGuidance(
          source,
          undefined,
          operation.speedMultiplier,
        ),
      );
    case "change-arcade-hazard-global-speed":
      return Boolean(
        arcadeHazardSpeedClampGuidance(
          source,
          undefined,
          steppedArcadeHazardSpeed(
            effectiveArcadeHazardGlobalSpeed(findArcadeLoopSystem(source)),
            operation.direction,
          ),
        ),
      );
    case "set-arcade-hazard-type-speed":
      return Boolean(
        arcadeHazardSpeedClampGuidance(
          source,
          operation.hazardTypeId,
          operation.speedMultiplier,
        ),
      );
    case "change-arcade-hazard-type-speed":
      return Boolean(
        arcadeHazardSpeedClampGuidance(
          source,
          operation.hazardTypeId,
          steppedArcadeHazardSpeed(
            effectiveArcadeHazardTypeSpeed(
              findArcadeLoopSystem(source),
              operation.hazardTypeId,
            ),
            operation.direction,
          ),
        ),
      );
    default:
      return false;
  }
};

const isArcadeHazardSpeedOperation = (
  operation: GameDocumentOperation | undefined,
): operation is Extract<
  GameDocumentOperation,
  {
    type:
      | "set-arcade-hazard-global-speed"
      | "change-arcade-hazard-global-speed"
      | "set-arcade-hazard-type-speed"
      | "change-arcade-hazard-type-speed";
  }
> =>
  operation?.type.includes("arcade-hazard") === true &&
  operation.type.includes("speed");

const arcadeHazardFinalSpeedClampGuidance = (
  sourceDocument: GameDocument,
  document: GameDocument,
  operations: GameDocumentOperation[],
): string => {
  const hasDifficultyOperation = operations.some(
    (operation) =>
      operation.type === "set-arcade-difficulty" ||
      operation.type === "change-arcade-difficulty",
  );
  if (
    !hasDifficultyOperation &&
    !operations.some(isArcadeHazardSpeedOperation)
  ) {
    return "";
  }
  const sourceArcadeSystem = sourceDocument.systems.find(
    (system) => system.id === "arcade-loop" && system.enabled,
  );
  const arcadeSystem = document.systems.find(
    (system) => system.id === "arcade-loop" && system.enabled,
  );
  if (
    sourceArcadeSystem?.id !== "arcade-loop" ||
    arcadeSystem?.id !== "arcade-loop" ||
    !arcadeSystem.hazards
  ) {
    return "";
  }
  const sourceDifficultySpeed =
    sourceArcadeSystem.difficulty?.speedMultiplier ??
    ARCADE_DIFFICULTY_PRESETS.normal.speedMultiplier;
  const finalDifficultySpeed =
    arcadeSystem.difficulty?.speedMultiplier ??
    ARCADE_DIFFICULTY_PRESETS.normal.speedMultiplier;
  const difficultySpeedChanged = sourceDifficultySpeed !== finalDifficultySpeed;
  const targets = new Set<string | undefined>();
  for (const operation of operations) {
    if (!isArcadeHazardSpeedOperation(operation)) {
      continue;
    }
    const hazardTypeId =
      operation.type === "set-arcade-hazard-type-speed" ||
      operation.type === "change-arcade-hazard-type-speed"
        ? operation.hazardTypeId
        : undefined;
    targets.add(hazardTypeId);
  }
  if (difficultySpeedChanged) {
    targets.add(undefined);
    for (const [hazardTypeId, tuning] of Object.entries(
      arcadeSystem.hazards?.tuning?.types ?? {},
    )) {
      if (tuning.speedMultiplier !== undefined) {
        targets.add(hazardTypeId);
      }
    }
  }
  if (targets.size === 0) {
    return "";
  }
  const guidance = new Set<string>();
  for (const hazardTypeId of targets) {
    const multiplier = hazardTypeId
      ? effectiveArcadeHazardTypeSpeed(arcadeSystem, hazardTypeId)
      : effectiveArcadeHazardGlobalSpeed(arcadeSystem);
    const item = arcadeHazardSpeedClampGuidance(
      document,
      hazardTypeId,
      multiplier,
    );
    if (item) {
      guidance.add(item);
    }
  }
  return [...guidance].join("");
};

const steppedArcadeHazardSpeed = (
  current: number,
  direction: "increase" | "decrease",
): number =>
  roundToOneDecimal(
    Math.max(
      ARCADE_HAZARD_SPEED_MIN,
      Math.min(
        ARCADE_HAZARD_SPEED_MAX,
        current +
          (direction === "increase"
            ? ARCADE_HAZARD_SPEED_STEP
            : -ARCADE_HAZARD_SPEED_STEP),
      ),
    ),
  );

const roundToOneDecimal = (value: number): number =>
  Math.round(value * 10) / 10;

const cloneTerrain = (
  terrain: NonNullable<GameScene["terrain"]>,
): NonNullable<GameScene["terrain"]> => ({
  ...terrain,
  rows: [...terrain.rows],
  palette: Object.fromEntries(
    Object.entries(terrain.palette).map(([symbol, entry]) => [
      symbol,
      {
        ...entry,
        baseAssetIds: [...entry.baseAssetIds],
        ...(entry.overlayAssetIds
          ? { overlayAssetIds: [...entry.overlayAssetIds] }
          : {}),
        ...(entry.connectsTo ? { connectsTo: [...entry.connectsTo] } : {}),
      },
    ]),
  ),
});
