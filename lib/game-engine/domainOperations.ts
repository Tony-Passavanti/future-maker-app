import { isArcadeGameplayOnlyText } from "./arcadeGameplayText";
import {
  ARCADE_BACKGROUND_ENTITY_ID,
  findArcadeVisualTargetEntities,
  STARTER_ARCADE_BACKGROUND_ENTITY_ID,
  type ArcadeVisualTargetRole,
} from "./arcadeVisualTargets";
import type {
  SharedAssetCatalogEntry,
  SharedAssetCatalogRole,
  SharedAssetStyleContract,
} from "./assetCatalog";
import {
  findSharedAssetCatalogEntries,
  resolveBundledCatalogAsset,
} from "./assets";
import { normalizeGameDocument } from "./document";
import { applyGameDocumentOperations } from "./operations";
import { selectSharedAssetSet } from "./sharedAssetSelection";
import { parseSupportTextLines } from "./supportText";
import type {
  ArcadeDifficultyPreset,
  ArcadeHazardMovementVariety,
  GameDocument,
  GameEntity,
  GameDocumentIssue,
  GameDocumentOperation,
  GameScene,
  HazardMotionProfile,
  Size2,
  Vector2,
} from "./types";

const GENERATED_CHEST_SIZE = { width: 56, height: 40 } as const;
const GENERATED_CHECKPOINT_SIZE = { width: 40, height: 40 } as const;
const GENERATED_KEY_PICKUP_SIZE = { width: 32, height: 32 } as const;
const TREASURE_CHEST_SCENE_PADDING = 48;
const ARCADE_TIMER_MIN_SECONDS = 1;
const ARCADE_TIMER_MAX_SECONDS = 300;
const ARCADE_SPAWN_RATE_MIN = 0.5;
const ARCADE_SPAWN_RATE_MAX = 2;
const ARCADE_HAZARD_FREQUENCY_MIN = 0.5;
const ARCADE_HAZARD_FREQUENCY_MAX = 2;
const ARCADE_OBJECT_LABEL_MAX_LENGTH = 40;
const DEFAULT_PLAYER_AVATAR_ANIMATION = "idle-down";
const SHARED_VISUAL_ROLES = [
  "arcade-player-object",
  "collectible",
  "hazard",
  "background",
  "player-character",
  "npc",
  "item",
  "prop",
] as const satisfies readonly SharedAssetCatalogRole[];
type SharedVisualRole = (typeof SHARED_VISUAL_ROLES)[number];
const FORBIDDEN_SHARED_VISUAL_TERMS = new Set([
  "catalog",
  "shared",
  "warehouse",
  "library",
  "pack",
  "reuse",
  "provenance",
]);
const TREASURE_CHEST_CANDIDATE_POSITIONS = [
  { x: 544, y: 992 },
  { x: 608, y: 992 },
  { x: 480, y: 896 },
  { x: 672, y: 896 },
  { x: 416, y: 864 },
  { x: 736, y: 832 },
] as const;
const KEY_PICKUP_CANDIDATE_POSITIONS = [
  { x: 320, y: 224 },
  { x: 256, y: 288 },
  { x: 384, y: 288 },
  { x: 224, y: 160 },
  { x: 448, y: 160 },
] as const;
const CATALOG_DECORATION_CANDIDATE_POSITIONS = [
  { x: 352, y: 896 },
  { x: 480, y: 896 },
  { x: 608, y: 896 },
  { x: 736, y: 896 },
  { x: 416, y: 768 },
  { x: 544, y: 768 },
  { x: 672, y: 768 },
] as const;

export type DomainOperationEnvelope = {
  schemaVersion: 1;
  operations: DomainOperation[];
};

export type DomainOperation =
  | {
      type: "make-player-move-faster";
    }
  | {
      type: "make-player-jump-higher";
    }
  | {
      type: "set-arcade-lives";
      lives: number;
    }
  | {
      type: "set-arcade-timer";
      durationSeconds: number;
      endBehavior?: "complete" | "game-over";
    }
  | {
      type: "set-arcade-difficulty";
      preset: ArcadeDifficultyPreset;
    }
  | {
      type: "change-arcade-difficulty";
      direction: "harder" | "easier";
    }
  | {
      type: "set-arcade-hazard-concurrency";
      maxConcurrent: number;
    }
  | {
      type: "change-arcade-hazard-concurrency";
      direction: "increase" | "decrease";
    }
  | {
      type: "set-arcade-hazard-frequency";
      frequencyMultiplier: number;
    }
  | {
      type: "change-arcade-hazard-frequency";
      direction: "increase" | "decrease";
    }
  | {
      type: "set-arcade-hazard-global-speed";
      speedMultiplier: number;
    }
  | {
      type: "change-arcade-hazard-global-speed";
      direction: "increase" | "decrease";
    }
  | {
      type: "set-arcade-hazard-type-speed";
      hazardTypeId: string;
      speedMultiplier: number;
    }
  | {
      type: "change-arcade-hazard-type-speed";
      hazardTypeId: string;
      direction: "increase" | "decrease";
    }
  | {
      type: "set-arcade-hazard-movement-variety";
      movementVariety: ArcadeHazardMovementVariety;
    }
  | {
      type: "set-arcade-hazard-type-motion";
      hazardTypeId: string;
      motionProfiles: HazardMotionProfile[];
    }
  | {
      type: "increase-arcade-hazard-type-abundance";
      hazardTypeId: string;
    }
  | {
      type: "add-arcade-hazard-type";
      descriptionTerms: string[];
    }
  | {
      type: "set-arcade-spawn-rate";
      spawnRateMultiplier: number;
    }
  | {
      type: "add-arcade-checkpoint";
      sceneId?: string;
    }
  | {
      type: "set-arcade-object-label";
      role: "catch" | "avoid";
      label: string;
    }
  | {
      type: "add-treasure-chest-containing-gem";
      sceneId?: string;
    }
  | {
      type: "add-night-forest-scene";
      fromSceneId?: string;
    }
  | {
      type: "add-key-door-quest";
    }
  | {
      type: "add-shared-catalog-decoration";
      sceneId?: string;
      tags?: string[];
      aliases?: string[];
    }
  | {
      type: "change-player-avatar-from-catalog";
      tags?: string[];
      aliases?: string[];
    }
  | {
      type: "replace-visual-from-shared-catalog";
      role: SharedVisualRole;
      terms: string[];
      entityId?: string;
    }
  | {
      type: "apply-shared-catalog-pack";
      terms: string[];
    }
  | {
      type: "set-goal-required-existing-item";
      sceneId?: string;
      goalEntityId?: string;
      itemId?: string;
    }
  | {
      type: "set-key-door-support-text";
      lines: string[];
    }
  | {
      type: "repair-missing-key-for-goal";
      sceneId?: string;
      goalEntityId?: string;
      requiredItemId?: string;
      lockedPrompt?: string;
      successPrompt?: string;
      visualAssetId?: string;
    };

export type DomainOperationResult =
  | {
      ok: true;
      operations: GameDocumentOperation[];
    }
  | {
      ok: false;
      issues: GameDocumentIssue[];
      operations?: GameDocumentOperation[];
    };

export const convertDomainOperationsToDocumentOperations = (
  document: GameDocument,
  envelope: unknown,
): DomainOperationResult => {
  const parsedEnvelope = parseDomainOperationEnvelope(envelope);
  if (!parsedEnvelope.ok) {
    return parsedEnvelope;
  }

  const normalized = normalizeGameDocument(document);
  if (
    !normalized.ok &&
    !isSingleExistingRepairDomainEnvelope(parsedEnvelope.envelope)
  ) {
    return normalized;
  }

  const operations: GameDocumentOperation[] = [];
  let validationDocument = normalized.ok ? normalized.document : document;

  for (const [
    index,
    operation,
  ] of parsedEnvelope.envelope.operations.entries()) {
    const converted = convertDomainOperation(validationDocument, operation);
    if (!converted.ok) {
      return prefixIssues(converted.issues, `operations[${index}]`);
    }

    const validation = applyGameDocumentOperations(validationDocument, {
      schemaVersion: 1,
      operations: converted.operations,
    });
    if (!validation.ok) {
      return prefixIssues(validation.issues, `operations[${index}]`, [
        ...operations,
        ...converted.operations,
      ]);
    }

    operations.push(...converted.operations);
    validationDocument = validation.document;
  }

  return {
    ok: true,
    operations,
  };
};

export const parseDomainOperationEnvelope = (
  envelope: unknown,
):
  | { ok: true; envelope: DomainOperationEnvelope }
  | { ok: false; issues: GameDocumentIssue[] } => {
  if (!isRecord(envelope) || envelope.schemaVersion !== 1) {
    return invalidOperation("schemaVersion", "Domain schemaVersion must be 1.");
  }

  if (!Array.isArray(envelope.operations) || envelope.operations.length === 0) {
    return invalidOperation(
      "operations",
      "Domain operations must include at least one operation.",
    );
  }

  const operations: DomainOperation[] = [];
  for (const [index, operation] of envelope.operations.entries()) {
    const parsed = parseDomainOperation(operation, `operations[${index}]`);
    if (!parsed.ok) {
      return parsed;
    }

    operations.push(parsed.operation);
  }

  return {
    ok: true,
    envelope: {
      schemaVersion: 1,
      operations,
    },
  };
};

const parseDomainOperation = (
  operation: unknown,
  path: string,
):
  | { ok: true; operation: DomainOperation }
  | { ok: false; issues: GameDocumentIssue[] } => {
  if (!isRecord(operation) || typeof operation.type !== "string") {
    return invalidOperation(
      path,
      "Domain operation must be an object with a type.",
    );
  }

  switch (operation.type) {
    case "make-player-move-faster":
    case "make-player-jump-higher":
      return {
        ok: true,
        operation: {
          type: operation.type,
        },
      };
    case "set-arcade-lives": {
      const livesValidation = validateIntegerInRange(
        operation.lives,
        `${path}.lives`,
        "lives",
        1,
        9,
      );
      if (!livesValidation.ok) {
        return livesValidation;
      }
      const lives = operation.lives as number;

      return {
        ok: true,
        operation: {
          type: operation.type,
          lives,
        },
      };
    }
    case "set-arcade-timer": {
      const durationValidation = validateIntegerInRange(
        operation.durationSeconds,
        `${path}.durationSeconds`,
        "durationSeconds",
        ARCADE_TIMER_MIN_SECONDS,
        ARCADE_TIMER_MAX_SECONDS,
      );
      if (!durationValidation.ok) {
        return durationValidation;
      }
      const endBehaviorValidation = validateOptionalArcadeTimerEndBehavior(
        operation.endBehavior,
        `${path}.endBehavior`,
      );
      if (!endBehaviorValidation.ok) {
        return endBehaviorValidation;
      }
      const endBehavior =
        operation.endBehavior === "complete" ||
        operation.endBehavior === "game-over"
          ? operation.endBehavior
          : undefined;

      return {
        ok: true,
        operation: {
          type: operation.type,
          durationSeconds: operation.durationSeconds as number,
          ...(endBehavior === undefined ? {} : { endBehavior }),
        },
      };
    }
    case "set-arcade-difficulty": {
      const presetValidation = validateArcadeDifficultyPreset(
        operation.preset,
        `${path}.preset`,
      );
      if (!presetValidation.ok) {
        return presetValidation;
      }
      const preset = operation.preset as ArcadeDifficultyPreset;

      return {
        ok: true,
        operation: {
          type: operation.type,
          preset,
        },
      };
    }
    case "change-arcade-difficulty": {
      if (
        operation.direction !== "harder" &&
        operation.direction !== "easier"
      ) {
        return invalidOperation(
          `${path}.direction`,
          "Domain operation difficulty direction must be harder or easier.",
        );
      }
      return {
        ok: true,
        operation: {
          type: operation.type,
          direction: operation.direction,
        },
      };
    }
    case "set-arcade-hazard-concurrency": {
      const validation = validateIntegerInRange(
        operation.maxConcurrent,
        `${path}.maxConcurrent`,
        "maxConcurrent",
        1,
        5,
      );
      if (!validation.ok) {
        return validation;
      }
      return {
        ok: true,
        operation: {
          type: operation.type,
          maxConcurrent: operation.maxConcurrent as number,
        },
      };
    }
    case "change-arcade-hazard-concurrency": {
      if (
        operation.direction !== "increase" &&
        operation.direction !== "decrease"
      ) {
        return invalidOperation(
          `${path}.direction`,
          "Domain operation hazard concurrency direction must be increase or decrease.",
        );
      }
      return {
        ok: true,
        operation: {
          type: operation.type,
          direction: operation.direction,
        },
      };
    }
    case "set-arcade-hazard-frequency": {
      const validation = validateNumberInRange(
        operation.frequencyMultiplier,
        `${path}.frequencyMultiplier`,
        "frequencyMultiplier",
        ARCADE_HAZARD_FREQUENCY_MIN,
        ARCADE_HAZARD_FREQUENCY_MAX,
      );
      if (!validation.ok) {
        return validation;
      }
      if (!isOneDecimalGrid(operation.frequencyMultiplier as number)) {
        return invalidOperation(
          `${path}.frequencyMultiplier`,
          "Domain operation frequencyMultiplier must use one-decimal increments.",
        );
      }
      return {
        ok: true,
        operation: {
          type: operation.type,
          frequencyMultiplier: operation.frequencyMultiplier as number,
        },
      };
    }
    case "change-arcade-hazard-frequency": {
      if (
        operation.direction !== "increase" &&
        operation.direction !== "decrease"
      ) {
        return invalidOperation(
          `${path}.direction`,
          "Domain operation hazard frequency direction must be increase or decrease.",
        );
      }
      return {
        ok: true,
        operation: { type: operation.type, direction: operation.direction },
      };
    }
    case "set-arcade-hazard-global-speed":
    case "set-arcade-hazard-type-speed": {
      const validation = validateNumberInRange(
        operation.speedMultiplier,
        `${path}.speedMultiplier`,
        "speedMultiplier",
        0.5,
        2,
      );
      if (!validation.ok) {
        return validation;
      }
      if (!isOneDecimalGrid(operation.speedMultiplier as number)) {
        return invalidOperation(
          `${path}.speedMultiplier`,
          "Domain operation speedMultiplier must use one-decimal increments.",
        );
      }
      if (
        operation.type === "set-arcade-hazard-type-speed" &&
        (typeof operation.hazardTypeId !== "string" ||
          operation.hazardTypeId.length === 0)
      ) {
        return invalidOperation(
          `${path}.hazardTypeId`,
          "Domain operation hazardTypeId must be a non-empty string.",
        );
      }
      return {
        ok: true,
        operation: {
          type: operation.type,
          ...(operation.type === "set-arcade-hazard-type-speed"
            ? { hazardTypeId: operation.hazardTypeId as string }
            : {}),
          speedMultiplier: operation.speedMultiplier as number,
        } as DomainOperation,
      };
    }
    case "change-arcade-hazard-global-speed":
    case "change-arcade-hazard-type-speed": {
      if (
        operation.direction !== "increase" &&
        operation.direction !== "decrease"
      ) {
        return invalidOperation(
          `${path}.direction`,
          "Domain operation hazard speed direction must be increase or decrease.",
        );
      }
      if (
        operation.type === "change-arcade-hazard-type-speed" &&
        (typeof operation.hazardTypeId !== "string" ||
          operation.hazardTypeId.length === 0)
      ) {
        return invalidOperation(
          `${path}.hazardTypeId`,
          "Domain operation hazardTypeId must be a non-empty string.",
        );
      }
      return {
        ok: true,
        operation: {
          type: operation.type,
          ...(operation.type === "change-arcade-hazard-type-speed"
            ? { hazardTypeId: operation.hazardTypeId as string }
            : {}),
          direction: operation.direction,
        } as DomainOperation,
      };
    }
    case "set-arcade-hazard-movement-variety": {
      if (
        operation.movementVariety !== "straight-only" &&
        operation.movementVariety !== "mixed" &&
        operation.movementVariety !== "varied"
      ) {
        return invalidOperation(
          `${path}.movementVariety`,
          "Domain operation movementVariety must be straight-only, mixed, or varied.",
        );
      }
      return {
        ok: true,
        operation: {
          type: operation.type,
          movementVariety: operation.movementVariety,
        },
      };
    }
    case "set-arcade-hazard-type-motion": {
      if (
        typeof operation.hazardTypeId !== "string" ||
        operation.hazardTypeId.length === 0
      ) {
        return invalidOperation(
          `${path}.hazardTypeId`,
          "Domain operation hazardTypeId must be a non-empty string.",
        );
      }
      if (
        !Array.isArray(operation.motionProfiles) ||
        operation.motionProfiles.length === 0
      ) {
        return invalidOperation(
          `${path}.motionProfiles`,
          "Domain operation motionProfiles must be a non-empty array.",
        );
      }
      const validProfiles = [
        "straight",
        "diagonal",
        "weave",
        "horizontal-sweep",
      ];
      if (
        operation.motionProfiles.some(
          (profile) => !validProfiles.includes(profile as string),
        )
      ) {
        return invalidOperation(
          `${path}.motionProfiles`,
          "Domain operation motionProfiles must contain configured motion profiles.",
        );
      }
      if (
        new Set(operation.motionProfiles).size !==
        operation.motionProfiles.length
      ) {
        return invalidOperation(
          `${path}.motionProfiles`,
          "Domain operation motionProfiles must be unique.",
        );
      }
      return {
        ok: true,
        operation: {
          type: operation.type,
          hazardTypeId: operation.hazardTypeId,
          motionProfiles: operation.motionProfiles as HazardMotionProfile[],
        },
      };
    }
    case "increase-arcade-hazard-type-abundance": {
      if (
        typeof operation.hazardTypeId !== "string" ||
        operation.hazardTypeId.length === 0
      ) {
        return invalidOperation(
          `${path}.hazardTypeId`,
          "Domain operation hazardTypeId must be a non-empty string.",
        );
      }
      return {
        ok: true,
        operation: {
          type: operation.type,
          hazardTypeId: operation.hazardTypeId,
        },
      };
    }
    case "add-arcade-hazard-type": {
      if (
        Object.keys(operation).some(
          (key) => key !== "type" && key !== "descriptionTerms",
        )
      ) {
        return invalidOperation(
          path,
          "Domain operation hazard type addition accepts only descriptive terms.",
        );
      }
      const termsValidation = validateSharedVisualTerms(
        operation.descriptionTerms,
        `${path}.descriptionTerms`,
      );
      if (!termsValidation.ok) {
        return termsValidation;
      }
      if (termsValidation.terms.length === 0) {
        return invalidOperation(
          `${path}.descriptionTerms`,
          "Domain operation hazard type addition requires one to three short descriptions.",
        );
      }
      return {
        ok: true,
        operation: {
          type: operation.type,
          descriptionTerms: termsValidation.terms,
        },
      };
    }
    case "set-arcade-spawn-rate": {
      const spawnRateValidation = validateNumberInRange(
        operation.spawnRateMultiplier,
        `${path}.spawnRateMultiplier`,
        "spawnRateMultiplier",
        ARCADE_SPAWN_RATE_MIN,
        ARCADE_SPAWN_RATE_MAX,
      );
      if (!spawnRateValidation.ok) {
        return spawnRateValidation;
      }

      return {
        ok: true,
        operation: {
          type: operation.type,
          spawnRateMultiplier: operation.spawnRateMultiplier as number,
        },
      };
    }
    case "add-arcade-checkpoint":
      if ("sceneId" in operation && operation.sceneId !== undefined) {
        const sceneIdValidation = validateOptionalSceneId(
          operation.sceneId,
          `${path}.sceneId`,
          "sceneId",
        );
        if (!sceneIdValidation.ok) {
          return sceneIdValidation;
        }
      }

      return {
        ok: true,
        operation: {
          type: operation.type,
          ...(typeof operation.sceneId === "string"
            ? { sceneId: operation.sceneId }
            : {}),
        },
      };
    case "set-arcade-object-label": {
      const roleValidation = validateArcadeObjectRole(
        operation.role,
        `${path}.role`,
      );
      if (!roleValidation.ok) {
        return roleValidation;
      }
      const labelValidation = validateLabel(
        operation.label,
        `${path}.label`,
        "label",
        ARCADE_OBJECT_LABEL_MAX_LENGTH,
      );
      if (!labelValidation.ok) {
        return labelValidation;
      }
      if (isArcadeObjectGameplayOnlyLabel(labelValidation.value)) {
        return invalidOperation(
          `${path}.label`,
          "Domain operation arcade object label must describe the object, not gameplay tuning.",
        );
      }

      return {
        ok: true,
        operation: {
          type: operation.type,
          role: roleValidation.role,
          label: labelValidation.value,
        },
      };
    }
    case "add-treasure-chest-containing-gem":
      if ("sceneId" in operation && operation.sceneId !== undefined) {
        const sceneIdValidation = validateOptionalSceneId(
          operation.sceneId,
          `${path}.sceneId`,
          "sceneId",
        );
        if (!sceneIdValidation.ok) {
          return sceneIdValidation;
        }
      }

      return {
        ok: true,
        operation: {
          type: operation.type,
          ...(typeof operation.sceneId === "string"
            ? { sceneId: operation.sceneId }
            : {}),
        },
      };
    case "add-night-forest-scene":
      if ("fromSceneId" in operation && operation.fromSceneId !== undefined) {
        const fromSceneIdValidation = validateOptionalSceneId(
          operation.fromSceneId,
          `${path}.fromSceneId`,
          "fromSceneId",
        );
        if (!fromSceneIdValidation.ok) {
          return fromSceneIdValidation;
        }
      }

      return {
        ok: true,
        operation: {
          type: operation.type,
          ...(typeof operation.fromSceneId === "string"
            ? { fromSceneId: operation.fromSceneId }
            : {}),
        },
      };
    case "add-key-door-quest":
      return {
        ok: true,
        operation: {
          type: operation.type,
        },
      };
    case "add-shared-catalog-decoration": {
      if ("sceneId" in operation && operation.sceneId !== undefined) {
        const sceneIdValidation = validateOptionalSceneId(
          operation.sceneId,
          `${path}.sceneId`,
          "sceneId",
        );
        if (!sceneIdValidation.ok) {
          return sceneIdValidation;
        }
      }

      const tagsValidation = validateOptionalTerms(
        operation.tags,
        `${path}.tags`,
        "tags",
      );
      if (!tagsValidation.ok) {
        return tagsValidation;
      }

      const aliasesValidation = validateOptionalTerms(
        operation.aliases,
        `${path}.aliases`,
        "aliases",
      );
      if (!aliasesValidation.ok) {
        return aliasesValidation;
      }

      if (
        tagsValidation.terms.length === 0 &&
        aliasesValidation.terms.length === 0
      ) {
        return invalidOperation(
          path,
          "Domain operation requires at least one decoration tag or alias.",
        );
      }

      return {
        ok: true,
        operation: {
          type: operation.type,
          ...(typeof operation.sceneId === "string"
            ? { sceneId: operation.sceneId }
            : {}),
          ...(tagsValidation.terms.length > 0
            ? { tags: tagsValidation.terms }
            : {}),
          ...(aliasesValidation.terms.length > 0
            ? { aliases: aliasesValidation.terms }
            : {}),
        },
      };
    }
    case "change-player-avatar-from-catalog": {
      const tagsValidation = validateOptionalTerms(
        operation.tags,
        `${path}.tags`,
        "tags",
      );
      if (!tagsValidation.ok) {
        return tagsValidation;
      }

      const aliasesValidation = validateOptionalTerms(
        operation.aliases,
        `${path}.aliases`,
        "aliases",
      );
      if (!aliasesValidation.ok) {
        return aliasesValidation;
      }

      if (
        tagsValidation.terms.length === 0 &&
        aliasesValidation.terms.length === 0
      ) {
        return invalidOperation(
          path,
          "Domain operation requires at least one player avatar tag or alias.",
        );
      }

      return {
        ok: true,
        operation: {
          type: operation.type,
          ...(tagsValidation.terms.length > 0
            ? { tags: tagsValidation.terms }
            : {}),
          ...(aliasesValidation.terms.length > 0
            ? { aliases: aliasesValidation.terms }
            : {}),
        },
      };
    }
    case "replace-visual-from-shared-catalog": {
      if (!SHARED_VISUAL_ROLES.includes(operation.role as SharedVisualRole)) {
        return invalidOperation(
          `${path}.role`,
          "Domain operation shared visual role is not supported.",
        );
      }
      const termsValidation = validateSharedVisualTerms(
        operation.terms,
        `${path}.terms`,
      );
      if (!termsValidation.ok) {
        return termsValidation;
      }
      if (termsValidation.terms.length === 0) {
        return invalidOperation(
          `${path}.terms`,
          "Domain operation requires at least one visual description term.",
        );
      }
      if ("entityId" in operation && operation.entityId !== undefined) {
        const entityIdValidation = validateOptionalSceneId(
          operation.entityId,
          `${path}.entityId`,
          "entityId",
        );
        if (!entityIdValidation.ok) {
          return entityIdValidation;
        }
      }

      return {
        ok: true,
        operation: {
          type: operation.type,
          role: operation.role as SharedVisualRole,
          terms: termsValidation.terms,
          ...(typeof operation.entityId === "string"
            ? { entityId: operation.entityId }
            : {}),
        },
      };
    }
    case "apply-shared-catalog-pack": {
      const termsValidation = validateSharedVisualTerms(
        operation.terms,
        `${path}.terms`,
      );
      if (!termsValidation.ok) {
        return termsValidation;
      }
      if (termsValidation.terms.length === 0) {
        return invalidOperation(
          `${path}.terms`,
          "Domain operation requires at least one visual theme term.",
        );
      }

      return {
        ok: true,
        operation: { type: operation.type, terms: termsValidation.terms },
      };
    }
    case "set-goal-required-existing-item": {
      if ("sceneId" in operation && operation.sceneId !== undefined) {
        const sceneIdValidation = validateOptionalSceneId(
          operation.sceneId,
          `${path}.sceneId`,
          "sceneId",
        );
        if (!sceneIdValidation.ok) {
          return sceneIdValidation;
        }
      }

      if ("goalEntityId" in operation && operation.goalEntityId !== undefined) {
        const goalEntityIdValidation = validateOptionalSceneId(
          operation.goalEntityId,
          `${path}.goalEntityId`,
          "goalEntityId",
        );
        if (!goalEntityIdValidation.ok) {
          return goalEntityIdValidation;
        }
      }

      if ("itemId" in operation && operation.itemId !== undefined) {
        const itemIdValidation = validateOptionalSceneId(
          operation.itemId,
          `${path}.itemId`,
          "itemId",
        );
        if (!itemIdValidation.ok) {
          return itemIdValidation;
        }
      }

      return {
        ok: true,
        operation: {
          type: operation.type,
          ...(typeof operation.sceneId === "string"
            ? { sceneId: operation.sceneId }
            : {}),
          ...(typeof operation.goalEntityId === "string"
            ? { goalEntityId: operation.goalEntityId }
            : {}),
          ...(typeof operation.itemId === "string"
            ? { itemId: operation.itemId }
            : {}),
        },
      };
    }
    case "set-key-door-support-text": {
      const parsedLines = parseSupportTextLines(
        operation.lines,
        `${path}.lines`,
      );
      if (!parsedLines.ok) {
        return { ok: false, issues: parsedLines.issues };
      }

      return {
        ok: true,
        operation: {
          type: operation.type,
          lines: parsedLines.lines,
        },
      };
    }
    case "repair-missing-key-for-goal":
      if ("sceneId" in operation && operation.sceneId !== undefined) {
        const sceneIdValidation = validateOptionalSceneId(
          operation.sceneId,
          `${path}.sceneId`,
          "sceneId",
        );
        if (!sceneIdValidation.ok) {
          return sceneIdValidation;
        }
      }

      if ("goalEntityId" in operation && operation.goalEntityId !== undefined) {
        const goalEntityIdValidation = validateOptionalSceneId(
          operation.goalEntityId,
          `${path}.goalEntityId`,
          "goalEntityId",
        );
        if (!goalEntityIdValidation.ok) {
          return goalEntityIdValidation;
        }
      }

      if (
        "requiredItemId" in operation &&
        operation.requiredItemId !== undefined
      ) {
        const requiredItemIdValidation = validateOptionalSceneId(
          operation.requiredItemId,
          `${path}.requiredItemId`,
          "requiredItemId",
        );
        if (!requiredItemIdValidation.ok) {
          return requiredItemIdValidation;
        }
      }

      for (const fieldName of [
        "lockedPrompt",
        "successPrompt",
        "visualAssetId",
      ] as const) {
        if (
          fieldName in operation &&
          operation[fieldName] !== undefined &&
          typeof operation[fieldName] !== "string"
        ) {
          return invalidOperation(
            `${path}.${fieldName}`,
            `Domain operation ${fieldName} must be a string when provided.`,
          );
        }
      }

      return {
        ok: true,
        operation: {
          type: operation.type,
          ...(typeof operation.sceneId === "string"
            ? { sceneId: operation.sceneId }
            : {}),
          ...(typeof operation.goalEntityId === "string"
            ? { goalEntityId: operation.goalEntityId }
            : {}),
          ...(typeof operation.requiredItemId === "string"
            ? { requiredItemId: operation.requiredItemId }
            : {}),
          ...(typeof operation.lockedPrompt === "string"
            ? { lockedPrompt: operation.lockedPrompt }
            : {}),
          ...(typeof operation.successPrompt === "string"
            ? { successPrompt: operation.successPrompt }
            : {}),
          ...(typeof operation.visualAssetId === "string"
            ? { visualAssetId: operation.visualAssetId }
            : {}),
        },
      };
    default:
      return invalidOperation(
        `${path}.type`,
        "Unsupported V1 domain operation type.",
      );
  }
};

const isSingleExistingRepairDomainEnvelope = (
  envelope: DomainOperationEnvelope,
): boolean =>
  envelope.operations.length === 1 &&
  envelope.operations[0].type === "repair-missing-key-for-goal" &&
  !envelope.operations[0].requiredItemId;

const validateOptionalSceneId = (
  value: unknown,
  path: string,
  fieldName: string,
): { ok: true } | { ok: false; issues: GameDocumentIssue[] } => {
  if (typeof value !== "string") {
    return invalidOperation(
      path,
      `Domain operation ${fieldName} must be a string when provided.`,
    );
  }

  if (value.trim().length === 0) {
    return invalidOperation(
      path,
      `Domain operation ${fieldName} must not be blank.`,
    );
  }

  return { ok: true };
};

const validateOptionalTerms = (
  value: unknown,
  path: string,
  fieldName: string,
):
  | { ok: true; terms: string[] }
  | { ok: false; issues: GameDocumentIssue[] } => {
  if (value === undefined) {
    return { ok: true, terms: [] };
  }

  if (!Array.isArray(value)) {
    return invalidOperation(
      path,
      `Domain operation ${fieldName} must be an array of strings when provided.`,
    );
  }

  const terms: string[] = [];
  for (const [index, term] of value.entries()) {
    if (typeof term !== "string" || term.trim().length === 0) {
      return invalidOperation(
        `${path}[${index}]`,
        `Domain operation ${fieldName} must contain non-blank strings.`,
      );
    }

    terms.push(term.trim());
  }

  return { ok: true, terms };
};

const validateSharedVisualTerms = (
  value: unknown,
  path: string,
):
  | { ok: true; terms: string[] }
  | { ok: false; issues: GameDocumentIssue[] } => {
  const validation = validateOptionalTerms(value, path, "terms");
  if (!validation.ok) {
    return validation;
  }
  if (
    validation.terms.length > 3 ||
    validation.terms.some(
      (term) =>
        term.length > 40 ||
        /https?:|[\\/]|\.png\b/i.test(term) ||
        isCatalogIdLikeVisualTerm(term) ||
        (term.toLowerCase().match(/[a-z0-9]+/g) ?? []).some((token) =>
          FORBIDDEN_SHARED_VISUAL_TERMS.has(token),
        ),
    )
  ) {
    return invalidOperation(
      path,
      "Domain operation visual terms must be one to three short descriptions without ids or URLs.",
    );
  }

  return validation;
};

const isCatalogIdLikeVisualTerm = (term: string): boolean => {
  const normalized = canonicalizeCatalogIdNumericSegments(
    term
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, ""),
  );

  const boundedNormalized = `-${normalized}-`;
  return findSharedAssetCatalogEntries({}).some((entry) =>
    boundedNormalized.includes(
      `-${canonicalizeCatalogIdNumericSegments(entry.id)}-`,
    ),
  );
};

const canonicalizeCatalogIdNumericSegments = (value: string): string =>
  value
    .split("-")
    .map((segment) =>
      /^\d+$/.test(segment) ? segment.replace(/^0+(?=\d)/, "") : segment,
    )
    .join("-");

const validateIntegerInRange = (
  value: unknown,
  path: string,
  fieldName: string,
  min: number,
  max: number,
): { ok: true } | { ok: false; issues: GameDocumentIssue[] } => {
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < min ||
    value > max
  ) {
    return invalidOperation(
      path,
      `Domain operation ${fieldName} must be an integer between ${min} and ${max}.`,
    );
  }

  return { ok: true };
};

const validateNumberInRange = (
  value: unknown,
  path: string,
  fieldName: string,
  min: number,
  max: number,
): { ok: true } | { ok: false; issues: GameDocumentIssue[] } => {
  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    value < min ||
    value > max
  ) {
    return invalidOperation(
      path,
      `Domain operation ${fieldName} must be a number between ${min} and ${max}.`,
    );
  }

  return { ok: true };
};

const validateLabel = (
  value: unknown,
  path: string,
  fieldName: string,
  maxLength: number,
): { ok: true; value: string } | { ok: false; issues: GameDocumentIssue[] } => {
  if (typeof value !== "string") {
    return invalidOperation(
      path,
      `Domain operation ${fieldName} must be a string.`,
    );
  }

  const trimmed = value.trim();
  if (trimmed.length === 0 || trimmed.length > maxLength) {
    return invalidOperation(
      path,
      `Domain operation ${fieldName} must be between 1 and ${maxLength} characters.`,
    );
  }

  return { ok: true, value: trimmed };
};

export const isArcadeObjectGameplayOnlyLabel = isArcadeGameplayOnlyText;

const validateOptionalArcadeTimerEndBehavior = (
  value: unknown,
  path: string,
): { ok: true } | { ok: false; issues: GameDocumentIssue[] } => {
  if (value === undefined || value === "complete" || value === "game-over") {
    return { ok: true };
  }

  return invalidOperation(
    path,
    "Domain operation timer endBehavior must be complete or game-over.",
  );
};

const validateArcadeDifficultyPreset = (
  value: unknown,
  path: string,
): { ok: true } | { ok: false; issues: GameDocumentIssue[] } => {
  if (
    value === "very-easy" ||
    value === "easy" ||
    value === "normal" ||
    value === "hard" ||
    value === "very-hard"
  ) {
    return { ok: true };
  }

  return invalidOperation(
    path,
    "Domain operation difficulty preset must be very-easy, easy, normal, hard, or very-hard.",
  );
};

const validateArcadeObjectRole = (
  value: unknown,
  path: string,
):
  | { ok: true; role: "catch" | "avoid" }
  | { ok: false; issues: GameDocumentIssue[] } => {
  if (value === "catch" || value === "avoid") {
    return { ok: true, role: value };
  }

  return invalidOperation(
    path,
    "Domain operation arcade object role must be catch or avoid.",
  );
};

const convertDomainOperation = (
  document: GameDocument,
  operation: DomainOperation,
): DomainOperationResult => {
  switch (operation.type) {
    case "make-player-move-faster":
      return convertPlayerSpeed(document);
    case "make-player-jump-higher":
      return convertPlayerJump(document);
    case "set-arcade-lives":
      return convertArcadeLives(document, operation.lives);
    case "set-arcade-timer":
      return convertArcadeTimer(
        document,
        operation.durationSeconds,
        operation.endBehavior,
      );
    case "set-arcade-difficulty":
      return convertArcadeDifficulty(document, operation.preset);
    case "change-arcade-difficulty":
      return convertArcadeDifficultyChange(document, operation.direction);
    case "set-arcade-hazard-concurrency":
      return convertArcadeHazardConcurrency(document, operation.maxConcurrent);
    case "change-arcade-hazard-concurrency":
      return convertArcadeHazardConcurrencyChange(
        document,
        operation.direction,
      );
    case "set-arcade-hazard-frequency":
      return convertArcadeHazardFrequency(
        document,
        operation.frequencyMultiplier,
      );
    case "change-arcade-hazard-frequency":
      return convertArcadeHazardFrequencyChange(document, operation.direction);
    case "set-arcade-hazard-global-speed":
      return convertArcadeHazardSpeed(document, {
        type: "set-arcade-hazard-global-speed",
        speedMultiplier: operation.speedMultiplier,
      });
    case "change-arcade-hazard-global-speed":
      return convertArcadeHazardSpeed(document, operation);
    case "set-arcade-hazard-type-speed":
    case "change-arcade-hazard-type-speed":
      return convertArcadeHazardSpeed(document, operation);
    case "set-arcade-hazard-movement-variety":
    case "set-arcade-hazard-type-motion":
      return convertArcadeHazardMotion(document, operation);
    case "increase-arcade-hazard-type-abundance":
      return convertArcadeHazardTypeAbundance(document, operation);
    case "add-arcade-hazard-type":
      return invalidOperation(
        "descriptionTerms",
        "Hazard type addition requires the server-owned semantic resolver.",
      );
    case "set-arcade-spawn-rate":
      return convertArcadeSpawnRate(document, operation.spawnRateMultiplier);
    case "add-arcade-checkpoint":
      return convertArcadeCheckpoint(document, operation.sceneId);
    case "set-arcade-object-label":
      return convertArcadeObjectLabel(
        document,
        operation.role,
        operation.label,
      );
    case "add-treasure-chest-containing-gem":
      return convertTreasureChest(document, operation.sceneId);
    case "add-night-forest-scene":
      return convertNightForest(document, operation.fromSceneId);
    case "add-key-door-quest":
      return convertKeyDoorQuest(document);
    case "add-shared-catalog-decoration":
      return convertSharedCatalogDecoration(
        document,
        operation.sceneId,
        operation.tags,
        operation.aliases,
      );
    case "change-player-avatar-from-catalog":
      return convertPlayerAvatarFromCatalog(
        document,
        operation.tags,
        operation.aliases,
      );
    case "replace-visual-from-shared-catalog":
      return convertSharedVisualReplacement(document, operation);
    case "apply-shared-catalog-pack":
      return convertSharedVisualPack(document, operation.terms);
    case "set-goal-required-existing-item":
      return convertSetGoalRequiredExistingItem(
        document,
        operation.sceneId,
        operation.goalEntityId,
        operation.itemId,
      );
    case "set-key-door-support-text":
      return convertKeyDoorSupportText(document, operation.lines);
    case "repair-missing-key-for-goal":
      return convertRepairMissingKeyForGoal(
        document,
        operation.sceneId,
        operation.goalEntityId,
        operation.requiredItemId,
        operation.lockedPrompt,
        operation.successPrompt,
        operation.visualAssetId,
      );
  }
};

const convertPlayerAvatarFromCatalog = (
  document: GameDocument,
  tags: string[] | undefined,
  aliases: string[] | undefined,
): DomainOperationResult => {
  const player = findStartScenePlayer(document);
  if (!player?.components.playerControl) {
    return invalidOperation("player", "Domain operation requires a player.");
  }

  if (player.components.visual?.mode !== "asset") {
    return invalidOperation(
      "player",
      "Domain operation requires an asset-backed player visual.",
    );
  }

  const animation =
    player.components.visual.animation ?? DEFAULT_PLAYER_AVATAR_ANIMATION;
  const entry = findSharedAssetCatalogEntries({
    role: "player-character",
    styleContract: "pixi-top-down-adventure-v1",
    tags,
    aliases,
  }).find((candidate) =>
    isCompatiblePlayerAvatarCatalogEntry(candidate, animation),
  );
  if (!entry) {
    return invalidOperation(
      "catalog",
      "Domain operation requires a matching compatible shared player-character asset.",
    );
  }

  const [assetId] = entry.assetIds;
  if (!assetId) {
    return invalidOperation(
      "assetId",
      "Domain operation requires a catalog asset id.",
    );
  }

  return {
    ok: true,
    operations: [
      {
        type: "copy-shared-catalog-asset",
        catalogEntryId: entry.id,
      },
      {
        type: "changeEntityAsset",
        entityId: player.id,
        assetId,
        animation,
      },
    ],
  };
};

const convertSharedVisualReplacement = (
  document: GameDocument,
  operation: Extract<
    DomainOperation,
    { type: "replace-visual-from-shared-catalog" }
  >,
): DomainOperationResult => {
  const styleContract = sharedVisualStyleContract(document);
  const descriptiveTerms = normalizeDescriptiveVisualTerms(operation.terms);
  const targets = sharedVisualTargets(
    document,
    operation.role,
    Boolean(operation.entityId),
  ).filter((entity) => !operation.entityId || entity.id === operation.entityId);
  const isExplicitStarterArcadeBackground =
    isArcadeDocument(document) &&
    operation.role === "background" &&
    operation.entityId === STARTER_ARCADE_BACKGROUND_ENTITY_ID &&
    document.scenes
      .find((scene) => scene.id === document.startSceneId)
      ?.entities.some(
        (entity) => entity.id === STARTER_ARCADE_BACKGROUND_ENTITY_ID,
      );
  if (
    operation.entityId &&
    targets.length === 0 &&
    !isExplicitStarterArcadeBackground
  ) {
    return invalidOperation(
      "entityId",
      "Domain operation entityId must identify a compatible existing visual target.",
    );
  }
  const canCreateArcadeBackground =
    isArcadeDocument(document) && operation.role === "background";
  if (targets.length === 0 && !canCreateArcadeBackground) {
    return invalidOperation(
      "target",
      "Domain operation requires a compatible existing visual target.",
    );
  }
  if (
    targets.length > 1 &&
    !operation.entityId &&
    !(
      isArcadeDocument(document) &&
      ["collectible", "hazard"].includes(operation.role)
    )
  ) {
    return invalidOperation(
      "entityId",
      "Domain operation requires an unambiguous existing visual target.",
    );
  }
  const animationRequirement = compatibleAnimationRequirement(
    targets[0],
    operation.role,
  );
  if (animationRequirement === null) {
    return invalidOperation(
      "animation",
      "Domain operation cannot establish a compatible player animation contract.",
    );
  }

  const selection = selectSharedAssetSet({
    styleContract,
    templateId: document.metadata.template,
    ageBand: "8-10",
    stableSeed: [document.id, operation.role, operation.entityId ?? "all"].join(
      ":",
    ),
    usageScope: "internal-prototype",
    intentTerms: descriptiveTerms,
    slots: [
      {
        id: "visual",
        role: operation.role,
        required: true,
        explicitIntentTerms: descriptiveTerms,
        ...animationRequirement,
      },
    ],
  });
  const entry = selection.selectedBySlot.visual;
  if (!entry || !matchesSharedVisualTerms(entry, descriptiveTerms)) {
    return invalidOperation(
      "visual",
      "Domain operation cannot safely apply that visual change yet.",
    );
  }

  return sharedVisualOperations(document, entry, targets, operation.role);
};

const convertSharedVisualPack = (
  document: GameDocument,
  terms: string[],
): DomainOperationResult => {
  const styleContract = sharedVisualStyleContract(document);
  const descriptiveTerms = normalizeDescriptiveVisualTerms(terms);
  const targetsByRole = SHARED_VISUAL_ROLES.map((role) => ({
    role,
    targets: sharedVisualTargets(document, role),
  })).filter(
    ({ role, targets }) =>
      targets.length > 0 ||
      (isArcadeDocument(document) && role === "background"),
  );
  if (targetsByRole.length === 0) {
    return invalidOperation(
      "target",
      "Domain operation requires compatible existing visual targets.",
    );
  }

  const selection = selectSharedAssetSet({
    styleContract,
    templateId: document.metadata.template,
    ageBand: "8-10",
    stableSeed: `${document.id}:theme`,
    usageScope: "internal-prototype",
    intentTerms: descriptiveTerms,
    slots: [
      ...targetsByRole.flatMap(({ role, targets }) => {
        const animationRequirement = compatibleAnimationRequirement(
          targets[0],
          role,
        );
        return animationRequirement === null
          ? []
          : [
              {
                id: role,
                role,
                required: false,
                ...animationRequirement,
              },
            ];
      }),
      ...(isArcadeDocument(document)
        ? [
            {
              id: "catchEffect",
              role: "effect" as const,
              required: false,
              requiredTags: ["catch"],
            },
            {
              id: "hazardWarning",
              role: "effect" as const,
              required: false,
              requiredAnyTags: ["warning-marker", "spawn"],
            },
            {
              id: "scoreIcon",
              role: "ui-icon" as const,
              required: false,
              requiredTags: ["score"],
            },
            {
              id: "livesIcon",
              role: "ui-icon" as const,
              required: false,
              requiredTags: ["life"],
            },
            {
              id: "timerIcon",
              role: "ui-icon" as const,
              required: false,
              requiredTags: ["timer"],
            },
          ]
        : []),
    ],
  });
  if (!selection.preferredPackId) {
    return invalidOperation(
      "visual",
      "Domain operation cannot safely apply that visual theme yet.",
    );
  }

  const packMatchesTheme = Object.values(selection.selectedBySlot).some(
    (entry) =>
      entry.packId === selection.preferredPackId &&
      matchesSharedVisualTerms(entry, descriptiveTerms),
  );
  if (!packMatchesTheme) {
    return invalidOperation(
      "visual",
      "Domain operation cannot safely apply that visual theme yet.",
    );
  }

  const selected = targetsByRole.flatMap(({ role, targets }) => {
    const entry = selection.selectedBySlot[role];
    return entry?.packId === selection.preferredPackId
      ? [{ entry, targets, role }]
      : [];
  });
  if (selected.length === 0) {
    return invalidOperation(
      "visual",
      "Domain operation cannot safely apply that visual theme yet.",
    );
  }

  const presentationFields = [
    ["catchEffect", "catchEffectAssetId"],
    ["hazardWarning", "hazardWarningAssetId"],
    ["scoreIcon", "scoreIconAssetId"],
    ["livesIcon", "livesIconAssetId"],
    ["timerIcon", "timerIconAssetId"],
  ] as const;
  const presentationEntries = presentationFields.flatMap(([slotId, field]) => {
    const entry = selection.selectedBySlot[slotId];
    const assetId = entry?.assetIds[0];
    return entry?.packId === selection.preferredPackId && assetId
      ? [{ entry, field, assetId }]
      : [];
  });
  const presentation = Object.fromEntries(
    presentationEntries.map(({ field, assetId }) => [field, assetId]),
  );

  return {
    ok: true,
    operations: [
      ...selected.flatMap(
        ({ entry, targets, role }) =>
          sharedVisualOperations(document, entry, targets, role).operations,
      ),
      ...presentationEntries.map(({ entry }) => ({
        type: "copy-shared-catalog-asset" as const,
        catalogEntryId: entry.id,
      })),
      ...(isArcadeDocument(document)
        ? [{ type: "set-arcade-presentation" as const, presentation }]
        : []),
    ],
  };
};

const sharedVisualOperations = (
  document: GameDocument,
  entry: SharedAssetCatalogEntry,
  targets: GameEntity[],
  role: SharedVisualRole,
): Extract<DomainOperationResult, { ok: true }> => {
  const [assetId] = entry.assetIds;
  if (!assetId) {
    return { ok: true, operations: [] };
  }

  if (role === "background" && targets.length === 0) {
    const scene = document.scenes.find(
      (candidate) => candidate.id === document.startSceneId,
    );
    if (!scene) {
      return { ok: true, operations: [] };
    }
    return {
      ok: true,
      operations: [
        { type: "copy-shared-catalog-asset", catalogEntryId: entry.id },
        {
          type: "add-asset-decoration",
          sceneId: scene.id,
          entityId: ARCADE_BACKGROUND_ENTITY_ID,
          assetId,
          name: "Arcade background",
          position: { x: 0, y: 0 },
          size: { ...scene.world.size },
        },
      ],
    };
  }

  return {
    ok: true,
    operations: [
      { type: "copy-shared-catalog-asset", catalogEntryId: entry.id },
      ...targets.map((target) => ({
        type: "changeEntityAsset" as const,
        entityId: target.id,
        assetId,
        ...sharedVisualAnimation(target, entry),
      })),
    ],
  };
};

const sharedVisualStyleContract = (
  document: GameDocument,
): SharedAssetStyleContract =>
  document.systems.some(
    (system) => system.id === "arcade-loop" && system.enabled,
  )
    ? "pixi-overhead-arcade-v1"
    : "pixi-top-down-adventure-v1";

const sharedVisualTargets = (
  document: GameDocument,
  role: SharedVisualRole,
  allowNamedBundledProp = false,
): GameEntity[] => {
  if (isArcadeDocument(document) && isArcadeVisualTargetRole(role)) {
    const scene = document.scenes.find(
      (candidate) => candidate.id === document.startSceneId,
    );
    return scene ? findArcadeVisualTargetEntities(scene, role) : [];
  }

  return document.scenes
    .flatMap((scene) => scene.entities)
    .filter((entity) => entity.components.visual?.mode === "asset")
    .filter((entity) =>
      isSharedVisualTarget(document, entity, role, allowNamedBundledProp),
    );
};

const isArcadeVisualTargetRole = (
  role: SharedVisualRole,
): role is ArcadeVisualTargetRole =>
  ["arcade-player-object", "collectible", "hazard", "background"].includes(
    role,
  );

const isSharedVisualTarget = (
  document: GameDocument,
  entity: GameEntity,
  role: SharedVisualRole,
  allowNamedBundledProp: boolean,
): boolean => {
  switch (role) {
    case "arcade-player-object":
      return (
        Boolean(entity.components.playerControl) && isArcadeDocument(document)
      );
    case "collectible":
      return isArcadeDocument(document)
        ? entity.components.arcadeObject?.role === "catch"
        : entity.kind === "collectible" ||
            Boolean(entity.components.inventoryPickup);
    case "hazard":
      return entity.components.arcadeObject?.role === "avoid";
    case "player-character":
      return (
        Boolean(entity.components.playerControl) && !isArcadeDocument(document)
      );
    case "npc":
      return entity.kind === "npc";
    case "item":
      return (
        entity.kind === "item" || Boolean(entity.components.inventoryPickup)
      );
    case "prop":
      return (
        currentVisualRole(document, entity) === "prop" ||
        (entity.kind === "decoration" &&
          allowNamedBundledProp &&
          isKnownBundledPropDecoration(document, entity))
      );
    case "background":
      return currentVisualRole(document, entity) === "background";
  }
};

const isKnownBundledPropDecoration = (
  document: GameDocument,
  entity: GameEntity,
): boolean => {
  const visual = entity.components.visual;
  if (entity.kind !== "decoration" || visual?.mode !== "asset") {
    return false;
  }
  const documentAsset = document.assets.find(
    (asset) => asset.id === visual.assetId,
  );
  if (!documentAsset) {
    return false;
  }
  const catalogEntry = findSharedAssetCatalogEntries({ role: "prop" }).find(
    (entry) => entry.assetIds.includes(visual.assetId),
  );
  if (!catalogEntry) {
    return false;
  }
  const bundledAsset = resolveBundledCatalogAsset(catalogEntry.id).find(
    (asset) => asset.id === visual.assetId,
  );
  return bundledAsset?.src === documentAsset.src;
};

const isArcadeDocument = (document: GameDocument): boolean =>
  document.systems.some(
    (system) => system.id === "arcade-loop" && system.enabled,
  );

const currentVisualRole = (
  document: GameDocument,
  entity: GameEntity,
): string | undefined => {
  const visual = entity?.components.visual;
  if (visual?.mode !== "asset") {
    return undefined;
  }
  return document.assets.find((asset) => asset.id === visual.assetId)?.source
    ?.role;
};

const compatibleAnimationRequirement = (
  entity: GameEntity | undefined,
  role: SharedVisualRole,
): Pick<
  import("./sharedAssetSelection").SharedAssetSelectionSlot,
  "compatibleAnimation"
> | null => {
  if (!["player-character", "arcade-player-object"].includes(role)) {
    return {};
  }
  const visual = entity?.components.visual;
  const animation = visual?.mode === "asset" ? visual.animation : undefined;
  if (!animation) {
    return null;
  }
  const [requiredState, ...directionParts] = animation.split("-");
  return {
    compatibleAnimation: {
      kind:
        role === "player-character" ? "adventure-character" : "arcade-profile",
      requiredState,
      ...(role === "player-character" && directionParts.length > 0
        ? { requiredDirection: directionParts.join("-") }
        : {}),
    },
  };
};

const sharedVisualAnimation = (
  target: GameEntity,
  entry: SharedAssetCatalogEntry,
): { animation?: string } => {
  const visual = target.components.visual;
  const animation = visual?.mode === "asset" ? visual.animation : undefined;
  const contract = entry.animationContract;
  if (!animation || !contract) {
    return {};
  }

  const [state, ...directionParts] = animation.split("-");
  const supportsState =
    contract.states.includes(state) &&
    contract.framesPerAnimation[state] !== undefined;
  const supportsDirection =
    contract.kind === "adventure-character"
      ? directionParts.length > 0 &&
        contract.directions.includes(directionParts.join("-"))
      : directionParts.length === 0 && contract.directions.includes("none");

  return supportsState && supportsDirection ? { animation } : {};
};

const matchesSharedVisualTerms = (
  entry: SharedAssetCatalogEntry,
  terms: string[],
): boolean => {
  const requestedTokens = terms.flatMap(
    (term) => term.toLowerCase().match(/[a-z0-9]+/g) ?? [],
  );
  const candidateTokens = new Set(
    [entry.id, entry.packId, ...entry.tags, ...entry.aliases].flatMap(
      (term) => term.toLowerCase().match(/[a-z0-9]+/g) ?? [],
    ),
  );
  return requestedTokens.some((token) => candidateTokens.has(token));
};

const singularVisualIntentToken = (token: string): string => {
  if (token.length > 3 && token.endsWith("ies")) {
    return `${token.slice(0, -3)}y`;
  }
  return token.length > 3 &&
    token.endsWith("s") &&
    !token.endsWith("ss") &&
    !token.endsWith("us") &&
    !token.endsWith("is")
    ? token.slice(0, -1)
    : token;
};

const normalizeDescriptiveVisualTerms = (terms: string[]): string[] =>
  terms.flatMap((term) => {
    const originalTokens = (
      term.toLowerCase().match(/[a-z0-9]+/g) ?? []
    ).filter((token) => !/^\d+$/.test(token));
    if (originalTokens.length === 0) return [];

    const original = originalTokens.join(" ");
    const alternate = originalTokens.map(singularVisualIntentToken).join(" ");
    return alternate === original ? [original] : [original, alternate];
  });

const convertPlayerSpeed = (document: GameDocument): DomainOperationResult => {
  const player = findStartScenePlayer(document);
  if (!player?.components.playerControl) {
    return invalidOperation("player", "Domain operation requires a player.");
  }

  return {
    ok: true,
    operations: [
      {
        type: "set-player-move-speed",
        entityId: player.id,
        speed: Math.round(player.components.playerControl.speed * 1.25),
      },
    ],
  };
};

const convertPlayerJump = (document: GameDocument): DomainOperationResult => {
  const player = findStartScenePlayer(document);
  if (!player?.components.playerControl) {
    return invalidOperation("player", "Domain operation requires a player.");
  }

  const currentJumpHeight =
    player.components.playerControl.jumpVisualHeight ?? 64;

  return {
    ok: true,
    operations: [
      {
        type: "set-player-jump-height",
        entityId: player.id,
        jumpVisualHeight: Math.min(160, currentJumpHeight + 32),
      },
    ],
  };
};

const convertArcadeLives = (
  document: GameDocument,
  lives: number,
): DomainOperationResult => {
  const hasArcadeLoop = document.systems.some(
    (system) => system.id === "arcade-loop" && system.enabled,
  );
  if (!hasArcadeLoop) {
    return invalidOperation(
      "arcade-loop",
      "Domain operation requires an enabled arcade loop system.",
    );
  }

  return {
    ok: true,
    operations: [
      {
        type: "set-arcade-lives",
        lives,
      },
    ],
  };
};

const convertArcadeTimer = (
  document: GameDocument,
  durationSeconds: number,
  endBehavior: "complete" | "game-over" | undefined,
): DomainOperationResult => {
  const arcadeSystem = document.systems.find(
    (system) => system.id === "arcade-loop" && system.enabled,
  );
  if (!arcadeSystem || arcadeSystem.id !== "arcade-loop") {
    return invalidOperation(
      "arcade-loop",
      "Domain operation requires an enabled arcade loop system.",
    );
  }

  return {
    ok: true,
    operations: [
      {
        type: "set-arcade-timer",
        durationSeconds,
        endBehavior:
          endBehavior ?? arcadeSystem.timer?.endBehavior ?? "game-over",
      },
    ],
  };
};

const convertArcadeDifficulty = (
  document: GameDocument,
  preset: ArcadeDifficultyPreset,
): DomainOperationResult => {
  const hasArcadeLoop = document.systems.some(
    (system) => system.id === "arcade-loop" && system.enabled,
  );
  if (!hasArcadeLoop) {
    return invalidOperation(
      "arcade-loop",
      "Domain operation requires an enabled arcade loop system.",
    );
  }

  return {
    ok: true,
    operations: [
      {
        type: "set-arcade-difficulty",
        preset,
      },
    ],
  };
};

const convertArcadeDifficultyChange = (
  document: GameDocument,
  direction: "harder" | "easier",
): DomainOperationResult => {
  const hasArcadeLoop = document.systems.some(
    (system) => system.id === "arcade-loop" && system.enabled,
  );
  if (!hasArcadeLoop) {
    return invalidOperation(
      "arcade-loop",
      "Domain operation requires an enabled arcade loop system.",
    );
  }

  return {
    ok: true,
    operations: [{ type: "change-arcade-difficulty", direction }],
  };
};

const convertArcadeHazardConcurrency = (
  document: GameDocument,
  maxConcurrent: number,
): DomainOperationResult => {
  if (!hasConfiguredArcadeHazards(document)) {
    return invalidOperation(
      "arcade-loop.hazards",
      "Domain operation requires a configured arcade hazard pool.",
    );
  }
  return {
    ok: true,
    operations: [{ type: "set-arcade-hazard-concurrency", maxConcurrent }],
  };
};

const convertArcadeHazardConcurrencyChange = (
  document: GameDocument,
  direction: "increase" | "decrease",
): DomainOperationResult => {
  if (!hasConfiguredArcadeHazards(document)) {
    return invalidOperation(
      "arcade-loop.hazards",
      "Domain operation requires a configured arcade hazard pool.",
    );
  }
  return {
    ok: true,
    operations: [{ type: "change-arcade-hazard-concurrency", direction }],
  };
};

const convertArcadeHazardFrequency = (
  document: GameDocument,
  frequencyMultiplier: number,
): DomainOperationResult => {
  if (!hasConfiguredArcadeHazards(document)) {
    return invalidOperation(
      "arcade-loop.hazards",
      "Domain operation requires a configured arcade hazard pool.",
    );
  }
  return {
    ok: true,
    operations: [{ type: "set-arcade-hazard-frequency", frequencyMultiplier }],
  };
};

const convertArcadeHazardFrequencyChange = (
  document: GameDocument,
  direction: "increase" | "decrease",
): DomainOperationResult => {
  if (!hasConfiguredArcadeHazards(document)) {
    return invalidOperation(
      "arcade-loop.hazards",
      "Domain operation requires a configured arcade hazard pool.",
    );
  }
  return {
    ok: true,
    operations: [{ type: "change-arcade-hazard-frequency", direction }],
  };
};

const convertArcadeHazardSpeed = (
  document: GameDocument,
  operation: Extract<
    DomainOperation,
    {
      type:
        | "set-arcade-hazard-global-speed"
        | "change-arcade-hazard-global-speed"
        | "set-arcade-hazard-type-speed"
        | "change-arcade-hazard-type-speed";
    }
  >,
): DomainOperationResult => {
  if (!hasConfiguredArcadeHazards(document)) {
    return invalidOperation(
      "arcade-loop.hazards",
      "Domain operation requires a configured arcade hazard pool.",
    );
  }
  if (
    "hazardTypeId" in operation &&
    !document.systems.some(
      (system) =>
        system.id === "arcade-loop" &&
        system.hazards?.types.some(
          (type) => type.id === operation.hazardTypeId,
        ),
    )
  ) {
    return invalidOperation(
      "hazardTypeId",
      "Domain operation must reference an existing hazard type.",
    );
  }
  return { ok: true, operations: [operation] };
};

const convertArcadeHazardMotion = (
  document: GameDocument,
  operation: Extract<
    DomainOperation,
    {
      type:
        | "set-arcade-hazard-movement-variety"
        | "set-arcade-hazard-type-motion";
    }
  >,
): DomainOperationResult => {
  if (!hasConfiguredArcadeHazards(document)) {
    return invalidOperation(
      "arcade-loop.hazards",
      "Domain operation requires a configured arcade hazard pool.",
    );
  }
  if (operation.type === "set-arcade-hazard-type-motion") {
    const arcadeSystem = document.systems.find(
      (system) => system.id === "arcade-loop" && system.enabled,
    );
    const hazardType =
      arcadeSystem?.id === "arcade-loop"
        ? arcadeSystem.hazards?.types.find(
            (type) => type.id === operation.hazardTypeId,
          )
        : undefined;
    if (!hazardType) {
      return invalidOperation(
        "hazardTypeId",
        "Domain operation must reference an existing hazard type.",
      );
    }
    if (
      operation.motionProfiles.length === 0 ||
      operation.motionProfiles.some(
        (profile) => !hazardType.motionProfiles.includes(profile),
      )
    ) {
      return invalidOperation(
        "motionProfiles",
        "Domain operation motion profiles must be a non-empty configured subset for the hazard type.",
      );
    }
  }
  return { ok: true, operations: [operation] };
};

const convertArcadeHazardTypeAbundance = (
  document: GameDocument,
  operation: Extract<
    DomainOperation,
    { type: "increase-arcade-hazard-type-abundance" }
  >,
): DomainOperationResult => {
  if (!hasConfiguredArcadeHazards(document)) {
    return invalidOperation(
      "arcade-loop.hazards",
      "Domain operation requires a configured arcade hazard pool.",
    );
  }
  if (
    !document.systems.some(
      (system) =>
        system.id === "arcade-loop" &&
        system.hazards?.types.some(
          (type) => type.id === operation.hazardTypeId,
        ),
    )
  ) {
    return invalidOperation(
      "hazardTypeId",
      "Domain operation must reference an existing hazard type.",
    );
  }
  return { ok: true, operations: [operation] };
};

const isOneDecimalGrid = (value: number): boolean =>
  Math.abs(value * 10 - Math.round(value * 10)) < Number.EPSILON * 16;

const hasConfiguredArcadeHazards = (document: GameDocument): boolean =>
  document.systems.some(
    (system) => system.id === "arcade-loop" && system.enabled && system.hazards,
  );

const convertArcadeSpawnRate = (
  document: GameDocument,
  spawnRateMultiplier: number,
): DomainOperationResult => {
  const hasArcadeLoop = document.systems.some(
    (system) => system.id === "arcade-loop" && system.enabled,
  );
  if (!hasArcadeLoop) {
    return invalidOperation(
      "arcade-loop",
      "Domain operation requires an enabled arcade loop system.",
    );
  }
  const hasSpawner = document.scenes.some((scene) =>
    scene.entities.some((entity) => entity.components.spawner),
  );
  if (!hasSpawner) {
    return invalidOperation(
      "spawnRateMultiplier",
      "Arcade spawn rate changes require spawned arcade objects.",
    );
  }

  return {
    ok: true,
    operations: [
      {
        type: "set-arcade-spawn-rate",
        spawnRateMultiplier,
      },
    ],
  };
};

const convertArcadeCheckpoint = (
  document: GameDocument,
  sceneId: string | undefined,
): DomainOperationResult => {
  const hasArcadeLoop = document.systems.some(
    (system) => system.id === "arcade-loop" && system.enabled,
  );
  if (!hasArcadeLoop) {
    return invalidOperation(
      "arcade-loop",
      "Domain operation requires an enabled arcade loop system.",
    );
  }

  const targetScene = sceneId
    ? document.scenes.find((scene) => scene.id === sceneId)
    : findStartScene(document);
  if (!targetScene) {
    return invalidOperation("sceneId", "Domain operation requires a scene.");
  }

  const position = chooseCheckpointPosition(targetScene);
  if (!position) {
    return invalidOperation(
      "position",
      "Domain operation requires a checkpoint position in the scene.",
    );
  }

  return {
    ok: true,
    operations: [
      {
        type: "add-arcade-checkpoint",
        sceneId: targetScene.id,
        checkpointId: nextEntityId(document, "arcade-checkpoint"),
        spawnId: nextSpawnId(targetScene, "arcade-checkpoint-spawn"),
        position,
        size: { ...GENERATED_CHECKPOINT_SIZE },
      },
    ],
  };
};

const convertArcadeObjectLabel = (
  document: GameDocument,
  role: "catch" | "avoid",
  label: string,
): DomainOperationResult => {
  const hasArcadeLoop = document.systems.some(
    (system) => system.id === "arcade-loop" && system.enabled,
  );
  if (!hasArcadeLoop) {
    return invalidOperation(
      "arcade-loop",
      "Domain operation requires an enabled arcade loop system.",
    );
  }

  const targets = document.scenes
    .flatMap((scene) => scene.entities)
    .filter((entity) => entity.components.arcadeObject?.role === role);
  if (targets.length === 0) {
    return invalidOperation(
      "arcadeObject",
      `Domain operation requires an arcade ${role} object.`,
    );
  }

  return {
    ok: true,
    operations: targets.map((target) => ({
      type: "renameEntity",
      entityId: target.id,
      name: label,
    })),
  };
};

const convertTreasureChest = (
  document: GameDocument,
  sceneId: string | undefined,
): DomainOperationResult => {
  const targetScene = sceneId
    ? document.scenes.find((scene) => scene.id === sceneId)
    : findStartScene(document);
  if (!targetScene) {
    return invalidOperation("sceneId", "Domain operation requires a scene.");
  }

  const position = chooseTreasureChestPosition(targetScene);
  if (!position) {
    return invalidOperation(
      "position",
      "Domain operation requires a non-overlapping chest position.",
    );
  }
  const containerAssets = chooseTreasureChestAssetIds(document);

  const operations: GameDocumentOperation[] = [];
  if (!document.inventory.items.some((item) => item.id === "gem-01")) {
    operations.push({
      type: "add-inventory-item",
      itemId: "gem-01",
      name: "Gem",
      assetId: "gem-01",
      description: "A bright forest gem.",
    });
  }

  operations.push({
    type: "add-container",
    sceneId: targetScene.id,
    entityId: nextEntityId(document, "treasure-chest"),
    closedAssetId: containerAssets.closedAssetId,
    openAssetId: containerAssets.openAssetId,
    position,
    prompt: "Press Enter to Open",
    rewardItemIds: ["gem-01"],
  });

  return {
    ok: true,
    operations,
  };
};

const chooseTreasureChestAssetIds = (
  document: GameDocument,
): { closedAssetId: string; openAssetId: string } => {
  const assetIds = new Set(document.assets.map((asset) => asset.id));
  if (
    assetIds.has("treasure-chest-closed") &&
    assetIds.has("treasure-chest-open")
  ) {
    return {
      closedAssetId: "treasure-chest-closed",
      openAssetId: "treasure-chest-open",
    };
  }

  return {
    closedAssetId: "hero-sprite",
    openAssetId: "hero-sprite",
  };
};

const convertKeyDoorQuest = (document: GameDocument): DomainOperationResult => {
  const targetScene = findStartScene(document);
  if (!targetScene) {
    return invalidOperation("sceneId", "Domain operation requires a scene.");
  }

  const targetGoal = targetScene.entities.find(
    (entity) =>
      entity.kind === "goal" &&
      entity.components.goal &&
      !entity.components.goal.requiredItemId,
  );
  if (!targetGoal) {
    return invalidOperation(
      "goal",
      "Domain operation requires an unlocked goal in the start scene.",
    );
  }

  const keyAssetId = chooseQuestKeyAssetId(document);
  if (!keyAssetId) {
    return invalidOperation(
      "assetId",
      "Domain operation requires an asset for the key.",
    );
  }

  const position = chooseKeyPickupPosition(targetScene);
  if (!position) {
    return invalidOperation(
      "position",
      "Domain operation requires a non-overlapping key position.",
    );
  }

  const itemId = nextInventoryItemId(document, "quest-key");
  const gateVisualAssetId = document.assets.some(
    (asset) => asset.id === "signpost-01",
  )
    ? "signpost-01"
    : undefined;

  return {
    ok: true,
    operations: [
      {
        type: "add-inventory-item",
        itemId,
        name: "Quest Key",
        assetId: keyAssetId,
        description: "A key that opens the locked gate.",
      },
      {
        type: "add-inventory-pickup",
        sceneId: targetScene.id,
        entityId: nextEntityId(document, "key-pickup"),
        itemId,
        position,
        prompt: "Pick up Quest Key",
      },
      {
        type: "set-goal-required-item",
        sceneId: targetScene.id,
        entityId: targetGoal.id,
        requiredItemId: itemId,
        lockedPrompt: "The locked gate needs the Quest Key.",
        successPrompt: "You opened the locked gate.",
        ...(gateVisualAssetId ? { visualAssetId: gateVisualAssetId } : {}),
      },
    ],
  };
};

const convertSharedCatalogDecoration = (
  document: GameDocument,
  sceneId: string | undefined,
  tags: string[] | undefined,
  aliases: string[] | undefined,
): DomainOperationResult => {
  const targetScene = sceneId
    ? document.scenes.find((scene) => scene.id === sceneId)
    : findStartScene(document);
  if (!targetScene) {
    return invalidOperation("sceneId", "Domain operation requires a scene.");
  }

  const entry = findSharedAssetCatalogEntries({
    role: "prop",
    styleContract: "pixi-top-down-adventure-v1",
    tags,
    aliases,
  }).find((candidate) => candidate.assetIds.length === 1);
  if (!entry) {
    return invalidOperation(
      "catalog",
      "Domain operation requires a matching single-image shared prop asset.",
    );
  }

  const position = chooseCatalogDecorationPosition(
    targetScene,
    entry.defaultSize,
  );
  if (!position) {
    return invalidOperation(
      "position",
      "Domain operation requires a non-overlapping decoration position.",
    );
  }

  const [assetId] = entry.assetIds;
  if (!assetId) {
    return invalidOperation(
      "assetId",
      "Domain operation requires a catalog asset id.",
    );
  }

  return {
    ok: true,
    operations: [
      {
        type: "copy-shared-catalog-asset",
        catalogEntryId: entry.id,
      },
      {
        type: "add-asset-decoration",
        sceneId: targetScene.id,
        entityId: nextEntityId(document, `${entry.id}-decoration`),
        assetId,
        name: titleFromCatalogEntryId(entry.id),
        position,
        size: { ...entry.defaultSize },
      },
    ],
  };
};

const convertSetGoalRequiredExistingItem = (
  document: GameDocument,
  sceneId: string | undefined,
  goalEntityId: string | undefined,
  itemId: string | undefined,
): DomainOperationResult => {
  const targetScene = sceneId
    ? document.scenes.find((scene) => scene.id === sceneId)
    : findStartScene(document);
  if (!targetScene) {
    return invalidOperation("sceneId", "Domain operation requires a scene.");
  }

  const targetGoal = goalEntityId
    ? targetScene.entities.find((entity) => entity.id === goalEntityId)
    : targetScene.entities.find(
        (entity) =>
          entity.kind === "goal" &&
          entity.components.goal &&
          !entity.components.goal.requiredItemId,
      );
  if (!targetGoal?.components.goal) {
    return invalidOperation(
      "goal",
      "Domain operation requires an unlocked goal in the scene.",
    );
  }

  const item = itemId
    ? document.inventory.items.find((candidate) => candidate.id === itemId)
    : (document.inventory.items.find(
        (candidate) =>
          !hasInventoryItemSourceInScene(targetScene, candidate.id),
      ) ?? document.inventory.items[0]);
  if (!item) {
    return invalidOperation(
      "itemId",
      "Domain operation requires an inventory item.",
    );
  }

  return {
    ok: true,
    operations: [
      {
        type: "set-goal-required-item",
        sceneId: targetScene.id,
        entityId: targetGoal.id,
        requiredItemId: item.id,
        lockedPrompt: `The locked gate needs the ${item.name}.`,
        successPrompt: "You opened the locked gate.",
        ...(document.assets.some((asset) => asset.id === "signpost-01")
          ? { visualAssetId: "signpost-01" }
          : {}),
      },
    ],
  };
};

const convertRepairMissingKeyForGoal = (
  document: GameDocument,
  sceneId: string | undefined,
  goalEntityId: string | undefined,
  proposedRequiredItemId: string | undefined = undefined,
  proposedLockedPrompt: string | undefined = undefined,
  proposedSuccessPrompt: string | undefined = undefined,
  proposedVisualAssetId: string | undefined = undefined,
): DomainOperationResult => {
  const targetScene = sceneId
    ? document.scenes.find((scene) => scene.id === sceneId)
    : findStartScene(document);
  if (!targetScene) {
    return invalidOperation("sceneId", "Domain operation requires a scene.");
  }

  const targetGoal = goalEntityId
    ? targetScene.entities.find((entity) => entity.id === goalEntityId)
    : targetScene.entities.find((entity) =>
        isRepairableMissingKeyGoal(document, targetScene, entity),
      );
  const targetRequiredItemId =
    targetGoal?.components.goal?.requiredItemId ?? proposedRequiredItemId;
  if (
    !targetGoal?.components.goal ||
    !targetRequiredItemId ||
    (!proposedRequiredItemId &&
      !isRepairableMissingKeyGoal(document, targetScene, targetGoal))
  ) {
    return invalidOperation(
      "goal",
      "Domain operation requires an item-gated goal missing a same-scene key source.",
    );
  }

  const itemId = targetRequiredItemId;
  const item = document.inventory.items.find(
    (candidate) => candidate.id === itemId,
  );
  const assetId = item?.assetId ?? chooseQuestKeyAssetId(document);
  if (!assetId) {
    return invalidOperation(
      "assetId",
      "Domain operation requires an asset for the key.",
    );
  }
  const itemName = item?.name ?? titleFromId(itemId);
  const hasSameSceneSource = hasInventoryItemSourceInScene(targetScene, itemId);

  const position = hasSameSceneSource
    ? undefined
    : chooseKeyPickupPosition(targetScene);
  if (!hasSameSceneSource && !position) {
    return invalidOperation(
      "position",
      "Domain operation requires a non-overlapping key position.",
    );
  }

  return {
    ok: true,
    operations: [
      {
        type: "repair-missing-key-for-goal",
        sceneId: targetScene.id,
        entityId: targetGoal.id,
        ...(targetGoal.components.goal.requiredItemId
          ? {}
          : {
              requiredItemId: itemId,
              lockedPrompt:
                proposedLockedPrompt ??
                `The locked gate needs the ${itemName}.`,
              successPrompt:
                proposedSuccessPrompt ?? "You opened the locked gate.",
              ...(proposedVisualAssetId
                ? { visualAssetId: proposedVisualAssetId }
                : {}),
            }),
        ...(hasSameSceneSource
          ? {}
          : {
              pickupEntityId: nextEntityId(document, "key-pickup"),
              position,
              prompt: `Pick up ${itemName}`,
            }),
        ...(item
          ? {}
          : {
              itemName,
              assetId,
            }),
      },
    ],
  };
};

const convertKeyDoorSupportText = (
  document: GameDocument,
  lines: string[],
): DomainOperationResult => {
  const targetScene = findStartScene(document);
  if (!targetScene) {
    return invalidOperation("sceneId", "Domain operation requires a scene.");
  }

  const keyDoorGoal = targetScene.entities.find(
    (entity) =>
      entity.kind === "goal" && entity.components.goal?.requiredItemId,
  );
  const requiredItemId = keyDoorGoal?.components.goal?.requiredItemId;
  const hasRequiredItem = Boolean(
    requiredItemId &&
    document.inventory.items.some((item) => item.id === requiredItemId),
  );
  const hasSameSceneSource = Boolean(
    requiredItemId &&
    hasInventoryItemSourceInScene(targetScene, requiredItemId),
  );
  if (
    !keyDoorGoal ||
    !requiredItemId ||
    !hasRequiredItem ||
    !hasSameSceneSource
  ) {
    return invalidOperation(
      "goal",
      "Domain operation requires a playable key-door loop in the start scene.",
    );
  }

  const targetGuide = targetScene.entities.find(
    (entity) =>
      entity.kind === "npc" &&
      entity.components.interaction?.action === "showDialogue" &&
      entity.components.dialogue,
  );
  if (!targetGuide) {
    return invalidOperation(
      "dialogue",
      "Domain operation requires an existing guide with dialogue.",
    );
  }

  return {
    ok: true,
    operations: [
      {
        type: "set-dialogue-lines",
        sceneId: targetScene.id,
        entityId: targetGuide.id,
        lines,
      },
    ],
  };
};

const chooseQuestKeyAssetId = (document: GameDocument): string | undefined => {
  if (document.assets.some((asset) => asset.id === "gem-01")) {
    return "gem-01";
  }

  return document.assets[0]?.id;
};

const isRepairableMissingKeyGoal = (
  document: GameDocument,
  scene: GameScene,
  entity: GameEntity,
): boolean => {
  const requiredItemId = entity.components.goal?.requiredItemId;
  const itemExists = Boolean(
    requiredItemId &&
    document.inventory.items.some((item) => item.id === requiredItemId),
  );
  return Boolean(
    entity.kind === "goal" &&
    requiredItemId &&
    (!itemExists || !hasInventoryItemSourceInScene(scene, requiredItemId)),
  );
};

const titleFromId = (id: string): string =>
  id
    .split("-")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ") || "Quest Key";

const titleFromCatalogEntryId = (id: string): string =>
  titleFromId(id.replace(/-\d+$/, ""));

const hasInventoryItemSourceInScene = (
  scene: GameScene,
  itemId: string,
): boolean =>
  scene.entities.some(
    (entity) =>
      entity.components.inventoryPickup?.itemId === itemId ||
      entity.components.container?.rewardItemIds.includes(itemId),
  );

const chooseKeyPickupPosition = (scene: GameScene): Vector2 | undefined => {
  const occupiedBounds = scene.entities.flatMap((entity) =>
    getKeyPickupPlacementBlocker(entity),
  );

  return keyPickupCandidatePositions(scene).find(
    (position) =>
      rectangleFitsWithinScene(
        { position, size: GENERATED_KEY_PICKUP_SIZE },
        scene,
      ) &&
      !occupiedBounds.some((bounds) =>
        rectanglesOverlap(
          { position, size: GENERATED_KEY_PICKUP_SIZE },
          bounds,
        ),
      ),
  );
};

const keyPickupCandidatePositions = (scene: GameScene): Vector2[] => {
  const fixedCandidates = KEY_PICKUP_CANDIDATE_POSITIONS.filter((position) =>
    rectangleFitsWithinScene(
      { position, size: GENERATED_KEY_PICKUP_SIZE },
      scene,
    ),
  );
  return uniquePositions([
    ...fixedCandidates,
    ...KEY_PICKUP_FALLBACK_RATIOS.map((ratio) =>
      keyPickupPositionFromSceneRatio(scene, ratio),
    ),
  ]);
};

const KEY_PICKUP_FALLBACK_RATIOS = [
  { x: 0.5, y: 0.48 },
  { x: 0.4, y: 0.58 },
  { x: 0.6, y: 0.58 },
] as const;

const keyPickupPositionFromSceneRatio = (
  scene: GameScene,
  ratio: { x: number; y: number },
): Vector2 => ({
  x: clamp(
    Math.round(
      scene.world.size.width * ratio.x - GENERATED_KEY_PICKUP_SIZE.width / 2,
    ),
    0,
    Math.max(0, scene.world.size.width - GENERATED_KEY_PICKUP_SIZE.width),
  ),
  y: clamp(
    Math.round(
      scene.world.size.height * ratio.y - GENERATED_KEY_PICKUP_SIZE.height / 2,
    ),
    0,
    Math.max(0, scene.world.size.height - GENERATED_KEY_PICKUP_SIZE.height),
  ),
});

const chooseCatalogDecorationPosition = (
  scene: GameScene,
  size: Size2,
): Vector2 | undefined => {
  const occupiedBounds = scene.entities.flatMap((entity) =>
    getDecorationPlacementBlocker(entity),
  );

  return catalogDecorationCandidatePositions(scene, size).find(
    (position) =>
      rectangleFitsWithinScene({ position, size }, scene) &&
      !occupiedBounds.some((bounds) =>
        rectanglesOverlap({ position, size }, bounds),
      ),
  );
};

const catalogDecorationCandidatePositions = (
  scene: GameScene,
  size: Size2,
): Vector2[] => {
  const gridPositions: Vector2[] = [];
  for (
    let y = 128;
    y <= Math.max(128, scene.world.size.height - size.height);
    y += 64
  ) {
    for (
      let x = 128;
      x <= Math.max(128, scene.world.size.width - size.width);
      x += 64
    ) {
      gridPositions.push({ x, y });
    }
  }

  return uniquePositions([
    ...CATALOG_DECORATION_CANDIDATE_POSITIONS,
    ...gridPositions,
  ]).filter((position) => rectangleFitsWithinScene({ position, size }, scene));
};

const convertNightForest = (
  document: GameDocument,
  fromSceneId: string | undefined,
): DomainOperationResult => {
  const fromScene = fromSceneId
    ? document.scenes.find((scene) => scene.id === fromSceneId)
    : findStartScene(document);
  if (!fromScene) {
    return invalidOperation(
      "fromSceneId",
      "Domain operation requires a scene.",
    );
  }

  const exit = fromScene.exits.find((candidate) => !candidate.targetSceneId);
  if (!exit) {
    return invalidOperation(
      "exitId",
      "Domain operation requires an unconnected scene exit.",
    );
  }

  const sceneId = nextSceneId(document, "night-forest");

  return {
    ok: true,
    operations: [
      {
        type: "add-scene-from-template",
        sceneId,
        name: "Night Forest",
        themeId: "night-forest",
        sourceSceneId: fromScene.id,
      },
      {
        type: "connect-scenes",
        fromSceneId: fromScene.id,
        exitId: exit.id,
        toSceneId: sceneId,
        targetSpawnId: "player-start",
      },
    ],
  };
};

const findStartScene = (document: GameDocument) =>
  document.scenes.find((scene) => scene.id === document.startSceneId);

const findStartScenePlayer = (document: GameDocument) =>
  findStartScene(document)?.entities.find((entity) => entity.kind === "player");

const isCompatiblePlayerAvatarCatalogEntry = (
  entry: SharedAssetCatalogEntry,
  animationName: string,
): boolean => {
  if (
    entry.assetIds.length !== 1 ||
    !entry.roles.includes("player-character") ||
    entry.styleContract !== "pixi-top-down-adventure-v1"
  ) {
    return false;
  }

  const contract = entry.animationContract;
  if (!contract || contract.kind !== "adventure-character") {
    return false;
  }

  const [state, ...directionParts] = animationName.split("-");
  const direction = directionParts.join("-");

  return (
    contract.states.includes(state) && contract.directions.includes(direction)
  );
};

const chooseCheckpointPosition = (scene: GameScene): Vector2 | undefined => {
  const position = {
    x: Math.round(
      scene.world.size.width / 2 - GENERATED_CHECKPOINT_SIZE.width / 2,
    ),
    y: Math.round(scene.world.size.height * 0.68),
  };

  return rectangleFitsWithinScene(
    { position, size: GENERATED_CHECKPOINT_SIZE },
    scene,
  )
    ? position
    : undefined;
};

const chooseTreasureChestPosition = (scene: GameScene): Vector2 | undefined => {
  const occupiedBounds = scene.entities.flatMap((entity) =>
    getTreasureChestPlacementBlocker(entity),
  );

  return treasureChestCandidatePositions(scene).find(
    (position) =>
      rectangleFitsWithinScene(
        { position, size: GENERATED_CHEST_SIZE },
        scene,
      ) &&
      !occupiedBounds.some((bounds) =>
        rectanglesOverlap({ position, size: GENERATED_CHEST_SIZE }, bounds),
      ),
  );
};

const treasureChestCandidatePositions = (scene: GameScene): Vector2[] => {
  const fixedCandidates = TREASURE_CHEST_CANDIDATE_POSITIONS.filter(
    (position) =>
      rectangleFitsWithinScene({ position, size: GENERATED_CHEST_SIZE }, scene),
  );
  if (fixedCandidates.length === TREASURE_CHEST_CANDIDATE_POSITIONS.length) {
    return [...fixedCandidates];
  }

  return uniquePositions([
    ...fixedCandidates,
    ...TREASURE_CHEST_FALLBACK_RATIOS.map((ratio) =>
      treasureChestPositionFromSceneRatio(scene, ratio),
    ),
  ]);
};

const TREASURE_CHEST_FALLBACK_RATIOS = [
  { x: 0.72, y: 0.72 },
  { x: 0.55, y: 0.72 },
  { x: 0.38, y: 0.72 },
  { x: 0.72, y: 0.55 },
  { x: 0.52, y: 0.55 },
  { x: 0.32, y: 0.55 },
] as const;

const treasureChestPositionFromSceneRatio = (
  scene: GameScene,
  ratio: { x: number; y: number },
): Vector2 => {
  const maxX = Math.max(0, scene.world.size.width - GENERATED_CHEST_SIZE.width);
  const maxY = Math.max(
    0,
    scene.world.size.height - GENERATED_CHEST_SIZE.height,
  );
  const minX = Math.min(TREASURE_CHEST_SCENE_PADDING, maxX);
  const minY = Math.min(TREASURE_CHEST_SCENE_PADDING, maxY);
  const maxInteriorX = Math.max(minX, maxX - minX);
  const maxInteriorY = Math.max(minY, maxY - minY);

  return {
    x: clamp(
      Math.round(
        scene.world.size.width * ratio.x - GENERATED_CHEST_SIZE.width / 2,
      ),
      minX,
      maxInteriorX,
    ),
    y: clamp(
      Math.round(
        scene.world.size.height * ratio.y - GENERATED_CHEST_SIZE.height / 2,
      ),
      minY,
      maxInteriorY,
    ),
  };
};

const uniquePositions = (positions: Vector2[]): Vector2[] => {
  const seen = new Set<string>();
  return positions.filter((position) => {
    const key = `${position.x}:${position.y}`;
    if (seen.has(key)) {
      return false;
    }

    seen.add(key);
    return true;
  });
};

const getTreasureChestPlacementBlocker = (
  entity: GameEntity,
): { position: Vector2; size: Size2 }[] => {
  if (!entity.components.interaction && !entity.components.solid) {
    return [];
  }

  return getEntityPlacementBounds(entity);
};

const getKeyPickupPlacementBlocker = (
  entity: GameEntity,
): { position: Vector2; size: Size2 }[] => {
  if (
    !entity.components.interaction &&
    !entity.components.solid &&
    !entity.components.goal &&
    !entity.components.container &&
    !entity.components.inventoryPickup &&
    entity.kind !== "player" &&
    entity.kind !== "collectible"
  ) {
    return [];
  }

  return getEntityPlacementBounds(entity);
};

const getDecorationPlacementBlocker = (
  entity: GameEntity,
): { position: Vector2; size: Size2 }[] => getEntityPlacementBounds(entity);

const getEntityPlacementBounds = (
  entity: GameEntity,
): { position: Vector2; size: Size2 }[] => {
  const transform = entity.components.transform;
  if (!transform) {
    return [];
  }

  const collider = entity.components.collider;
  if (!collider) {
    return [{ position: transform.position, size: transform.size }];
  }

  if (collider.shape === "circle") {
    const radius =
      collider.radius ??
      Math.min(transform.size.width, transform.size.height) / 2;
    return [
      {
        position: {
          x:
            transform.position.x +
            transform.size.width / 2 +
            collider.offset.x -
            radius,
          y:
            transform.position.y +
            transform.size.height / 2 +
            collider.offset.y -
            radius,
        },
        size: {
          width: radius * 2,
          height: radius * 2,
        },
      },
    ];
  }

  return [
    {
      position: {
        x: transform.position.x + collider.offset.x,
        y: transform.position.y + collider.offset.y,
      },
      size: collider.size ?? transform.size,
    },
  ];
};

const rectangleFitsWithinScene = (
  bounds: { position: Vector2; size: Size2 },
  scene: GameScene,
) =>
  bounds.position.x >= 0 &&
  bounds.position.y >= 0 &&
  bounds.position.x + bounds.size.width <= scene.world.size.width &&
  bounds.position.y + bounds.size.height <= scene.world.size.height;

const rectanglesOverlap = (
  first: { position: Vector2; size: Size2 },
  second: { position: Vector2; size: Size2 },
) =>
  first.position.x < second.position.x + second.size.width &&
  first.position.x + first.size.width > second.position.x &&
  first.position.y < second.position.y + second.size.height &&
  first.position.y + first.size.height > second.position.y;

const clamp = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(max, value));

const nextEntityId = (document: GameDocument, baseId: string): string => {
  const entityIds = new Set(
    document.scenes.flatMap((scene) =>
      scene.entities.map((entity) => entity.id),
    ),
  );
  return nextId(entityIds, baseId);
};

const nextInventoryItemId = (
  document: GameDocument,
  baseId: string,
): string => {
  const itemIds = new Set(document.inventory.items.map((item) => item.id));
  return nextId(itemIds, baseId);
};

const nextSceneId = (document: GameDocument, baseId: string): string => {
  const sceneIds = new Set(document.scenes.map((scene) => scene.id));
  return nextId(sceneIds, baseId);
};

const nextSpawnId = (scene: GameScene, baseId: string): string => {
  const spawnIds = new Set(scene.spawns.map((spawn) => spawn.id));
  return nextId(spawnIds, baseId);
};

const nextId = (existingIds: Set<string>, baseId: string): string => {
  for (let index = 1; index <= 999; index += 1) {
    const candidate = `${baseId}-${String(index).padStart(2, "0")}`;
    if (!existingIds.has(candidate)) {
      return candidate;
    }
  }

  return `${baseId}-overflow`;
};

const prefixIssues = (
  issues: GameDocumentIssue[],
  pathPrefix: string,
  operations?: GameDocumentOperation[],
): {
  ok: false;
  issues: GameDocumentIssue[];
  operations?: GameDocumentOperation[];
} => ({
  ok: false,
  issues: issues.map((issue) => ({
    ...issue,
    path: `${pathPrefix}.${issue.path}`,
  })),
  ...(operations ? { operations } : {}),
});

const invalidOperation = (
  path: string,
  message: string,
): { ok: false; issues: GameDocumentIssue[] } => ({
  ok: false,
  issues: [
    {
      path,
      code: "invalid_domain_operation",
      message,
    },
  ],
});

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
