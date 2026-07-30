import { findSharedAssetCatalogEntries } from "@/lib/game-engine/assets";
import batch005ArcadeCatalogJson from "@/lib/game-engine/batch005ArcadeCatalog.json";

export const SEMANTIC_STARTER_INTENT_SCHEMA_VERSION = 1 as const;

export const SEMANTIC_STARTER_SUPPORT_DISPOSITIONS = [
  "supported",
  "unsupported",
  "blocked_for_safety",
] as const;

export type SemanticStarterSupportDisposition =
  (typeof SEMANTIC_STARTER_SUPPORT_DISPOSITIONS)[number];

export type SemanticDescription = {
  description: string;
  synonyms: readonly string[];
  visualQualifiers: readonly string[];
};

export const SEMANTIC_HAZARD_SPEED_HINTS = ["slow", "normal", "fast"] as const;
export type SemanticHazardSpeedHint =
  (typeof SEMANTIC_HAZARD_SPEED_HINTS)[number];

export const SEMANTIC_HAZARD_MOTION_HINTS = [
  "straight",
  "diagonal",
  "weave",
  "horizontal-sweep",
] as const;
export type SemanticHazardMotionHint =
  (typeof SEMANTIC_HAZARD_MOTION_HINTS)[number];

export type SemanticHazardDescription = SemanticDescription & {
  key: string;
  speedHint?: SemanticHazardSpeedHint;
  motionHint?: SemanticHazardMotionHint;
};

export type SemanticStarterHazardTuning = {
  difficulty?: "very-easy" | "easy" | "normal" | "hard" | "very-hard";
  maxConcurrent?: 1 | 2 | 3 | 4 | 5;
  frequency?: "sparse" | "normal" | "frequent";
  globalSpeed?: SemanticHazardSpeedHint;
  movementVariety?: "straight-only" | "mixed" | "varied";
};

export type DodgeCollectSemanticIntent = {
  schemaVersion: typeof SEMANTIC_STARTER_INTENT_SCHEMA_VERSION;
  supportDisposition: "supported";
  family: "dodge_collect";
  suggestedGameName: string;
  childFacingSummary: string;
  theme: SemanticDescription;
  environment: SemanticDescription;
  player: SemanticDescription;
  collectible: SemanticDescription;
  requestedHazardCount: number;
  hazards: readonly SemanticHazardDescription[];
  tuning?: SemanticStarterHazardTuning;
};

export type CatchAvoidSemanticIntent = {
  schemaVersion: typeof SEMANTIC_STARTER_INTENT_SCHEMA_VERSION;
  supportDisposition: "supported";
  family: "catch_avoid";
  suggestedGameName: string;
  childFacingSummary: string;
  theme: SemanticDescription;
  environment: SemanticDescription;
  player: SemanticDescription;
  catchObject: SemanticDescription;
  requestedHazardCount: number;
  hazards: readonly SemanticHazardDescription[];
  tuning?: SemanticStarterHazardTuning;
};

export type SoftShooterSemanticIntent = {
  schemaVersion: typeof SEMANTIC_STARTER_INTENT_SCHEMA_VERSION;
  supportDisposition: "supported";
  family: "soft_shooter";
  suggestedGameName: string;
  childFacingSummary: string;
  theme: SemanticDescription;
  environment: SemanticDescription;
  player: SemanticDescription;
  projectile: SemanticDescription;
  target: SemanticDescription;
};

export type TopDownAdventureSemanticIntent = {
  schemaVersion: typeof SEMANTIC_STARTER_INTENT_SCHEMA_VERSION;
  supportDisposition: "supported";
  family: "top_down_adventure";
  suggestedGameName: string;
  childFacingSummary: string;
  theme: SemanticDescription;
  environment: SemanticDescription;
  player: SemanticDescription;
  guide: SemanticDescription;
  questItem: SemanticDescription;
  goal: SemanticDescription;
};

export type MazeDotCollectorSemanticIntent = {
  schemaVersion: typeof SEMANTIC_STARTER_INTENT_SCHEMA_VERSION;
  supportDisposition: "supported";
  family: "maze_dot_collector";
  suggestedGameName: string;
  childFacingSummary: string;
  theme: SemanticDescription;
  environment: SemanticDescription;
  player: SemanticDescription;
  pickup: SemanticDescription;
  patrol: SemanticDescription;
};

export type KeyDoorPuzzleSemanticIntent = {
  schemaVersion: typeof SEMANTIC_STARTER_INTENT_SCHEMA_VERSION;
  supportDisposition: "supported";
  family: "key_door_puzzle";
  suggestedGameName: string;
  childFacingSummary: string;
  theme: SemanticDescription;
  environment: SemanticDescription;
  player: SemanticDescription;
  key: SemanticDescription;
  gate: SemanticDescription;
};

export type CustomizationRoomSemanticIntent = {
  schemaVersion: typeof SEMANTIC_STARTER_INTENT_SCHEMA_VERSION;
  supportDisposition: "supported";
  family: "customization_room";
  suggestedGameName: string;
  childFacingSummary: string;
  theme: SemanticDescription;
  environment: SemanticDescription;
  player: SemanticDescription;
  decoration: SemanticDescription;
};

export type SupportedSemanticHazardIntent =
  | DodgeCollectSemanticIntent
  | CatchAvoidSemanticIntent;

export type SupportedSemanticArcadeIntent =
  | SupportedSemanticHazardIntent
  | SoftShooterSemanticIntent;

export type SupportedSemanticStarterIntent =
  | SupportedSemanticArcadeIntent
  | TopDownAdventureSemanticIntent
  | MazeDotCollectorSemanticIntent
  | KeyDoorPuzzleSemanticIntent
  | CustomizationRoomSemanticIntent;

export const SEMANTIC_STARTER_UNSUPPORTED_REASON_CODES = [
  "ambiguous_request",
  "too_many_hazard_types",
  "unsupported_mechanic",
] as const;

export type SemanticStarterUnsupportedReasonCode =
  (typeof SEMANTIC_STARTER_UNSUPPORTED_REASON_CODES)[number];

export type UnsupportedSemanticIntent = {
  schemaVersion: typeof SEMANTIC_STARTER_INTENT_SCHEMA_VERSION;
  supportDisposition: "unsupported";
  family: null;
  suggestedGameName: null;
  childFacingSummary: string;
  reasonCode: Exclude<
    SemanticStarterUnsupportedReasonCode,
    "too_many_hazard_types"
  >;
};

export type TooManyHazardTypesSemanticIntent = {
  schemaVersion: typeof SEMANTIC_STARTER_INTENT_SCHEMA_VERSION;
  supportDisposition: "unsupported";
  family: null;
  suggestedGameName: null;
  childFacingSummary: string;
  reasonCode: "too_many_hazard_types";
  requestedHazardCount: number;
};

export const SEMANTIC_STARTER_BLOCKED_REASON_CODES = [
  "unsafe_content",
] as const;

export type SemanticStarterBlockedReasonCode =
  (typeof SEMANTIC_STARTER_BLOCKED_REASON_CODES)[number];

export type SafetyBlockedSemanticIntent = {
  schemaVersion: typeof SEMANTIC_STARTER_INTENT_SCHEMA_VERSION;
  supportDisposition: "blocked_for_safety";
  family: null;
  suggestedGameName: null;
  childFacingSummary: string;
  reasonCode: SemanticStarterBlockedReasonCode;
};

export type SemanticStarterIntent =
  | SupportedSemanticStarterIntent
  | UnsupportedSemanticIntent
  | TooManyHazardTypesSemanticIntent
  | SafetyBlockedSemanticIntent;

export type SemanticStarterIntentIssueCode =
  | "array-too-long"
  | "forbidden-content"
  | "invalid-array"
  | "invalid-intent-shape"
  | "invalid-string"
  | "string-too-long"
  | "unknown-field"
  | "unsupported-disposition"
  | "unsupported-family"
  | "unsupported-reason"
  | "unsupported-schema-version";

export type SemanticStarterIntentValidationIssue = {
  code: SemanticStarterIntentIssueCode;
  path: string;
  message: string;
};

export type SemanticStarterIntentValidationResult =
  | {
      ok: true;
      intent: SemanticStarterIntent;
      issues: [];
    }
  | {
      ok: false;
      issues: SemanticStarterIntentValidationIssue[];
    };

const BASE_KEYS = new Set([
  "childFacingSummary",
  "family",
  "schemaVersion",
  "suggestedGameName",
  "supportDisposition",
]);

const SUPPORTED_KEYS = new Set([
  ...BASE_KEYS,
  "catchObject",
  "collectible",
  "environment",
  "decoration",
  "gate",
  "goal",
  "guide",
  "hazards",
  "key",
  "patrol",
  "pickup",
  "player",
  "projectile",
  "questItem",
  "requestedHazardCount",
  "target",
  "theme",
  "tuning",
]);

const DECLINED_KEYS = new Set([...BASE_KEYS, "reasonCode"]);
const TOO_MANY_HAZARDS_DECLINED_KEYS = new Set([
  ...DECLINED_KEYS,
  "requestedHazardCount",
]);
const SLOT_KEYS = new Set(["description", "synonyms", "visualQualifiers"]);
const HAZARD_HINT_KEYS = new Set(["motionHint", "speedHint"]);
const TUNING_KEYS = new Set([
  "difficulty",
  "frequency",
  "globalSpeed",
  "maxConcurrent",
  "movementVariety",
]);
const DIFFICULTY_HINTS = [
  "very-easy",
  "easy",
  "normal",
  "hard",
  "very-hard",
] as const;
const FREQUENCY_HINTS = ["sparse", "normal", "frequent"] as const;
const MOVEMENT_VARIETY_HINTS = ["straight-only", "mixed", "varied"] as const;
const SHARED_SLOT_NAMES = ["theme", "environment", "player"] as const;
const HAZARD_TYPE_LIMIT = 3;
const SLOT_LIST_LIMIT = 8;
const SLOT_STRING_LIMIT = 80;
const DESCRIPTION_LIMIT = 160;
const SUMMARY_LIMIT = 240;
const GAME_NAME_LIMIT = 80;
const UNKNOWN_FIELD_DIAGNOSTIC_LIMIT = 8;
const UNKNOWN_FIELD_TOTAL_INSPECTION_LIMIT = 20;
const URL_OR_ASSET_PATH =
  /\b(?:blob|data|file|javascript|mailto):\s*|(?:^|[^a-z0-9+._\-:])[a-z][a-z0-9+.-]*:[^\s]|\bwww\.[^\s]+|\b(?:[a-z0-9](?:[a-z0-9-]{0,62})\.)+[a-z]{2,63}(?:\/[^\s]*)?(?![a-z0-9._-])|\/api\/|\/storage\/|\/game-engine-assets\/|(?:^|\s)[^\s]+\.(?:gif|jpe?g|png|svg|webp)\b/i;
const IP_HOST_REFERENCE_CANDIDATE =
  /(?:^|[^a-z0-9._:\-])(\[[0-9a-f:.]{2,64}\]|(?:\d{1,3}\.){3}\d{1,3})(?::\d{1,5})?(?:\/[^\s]*)?(?![a-z0-9._-])/gi;
const EXPLICIT_CATALOG_REFERENCE =
  /(?:^|\b)(?:asset|catalog|private):|\basset_[a-z0-9_-]+/i;
const CODE_SHAPED_CONTENT =
  /\bfunction\s+[a-z_$][\w$]*\s*\(|\bclass\s+[a-z_$][\w$]*\s*(?:\{|extends\b)|\b(?:const|let|var)\s+[a-z_$][\w$]*\s*=|\b(?:import|export)\s+(?:\{|\*|default\b|type\s+|[a-z_$][\w$]*\s+from\b)|=>|<\/?script\b/i;
const CATALOG_IDENTIFIERS = buildCatalogIdentifierSet();

export function validateSemanticStarterIntent(
  value: unknown,
  options: { allowServerHazardKeys?: boolean } = {},
): SemanticStarterIntentValidationResult {
  if (!isRecord(value)) {
    return {
      ok: false,
      issues: [
        {
          code: "invalid-intent-shape",
          path: "intent",
          message: "Semantic starter intent must be an object.",
        },
      ],
    };
  }

  const issues: SemanticStarterIntentValidationIssue[] = [];
  const disposition = value.supportDisposition;
  const allowedKeys =
    disposition === "supported"
      ? SUPPORTED_KEYS
      : disposition === "unsupported" &&
          value.reasonCode === "too_many_hazard_types"
        ? TOO_MANY_HAZARDS_DECLINED_KEYS
        : disposition === "unsupported" || disposition === "blocked_for_safety"
          ? DECLINED_KEYS
          : new Set([...SUPPORTED_KEYS, ...DECLINED_KEYS]);

  validateUnknownKeys(value, allowedKeys, "", issues);

  if (value.schemaVersion !== SEMANTIC_STARTER_INTENT_SCHEMA_VERSION) {
    addIssue(issues, {
      code: "unsupported-schema-version",
      path: "schemaVersion",
      message: "Semantic starter intent must use schema version 1.",
    });
  }

  if (!includesString(SEMANTIC_STARTER_SUPPORT_DISPOSITIONS, disposition)) {
    addIssue(issues, {
      code: "unsupported-disposition",
      path: "supportDisposition",
      message: "Semantic starter intent has an unsupported disposition.",
    });
  }

  validateString(
    value.childFacingSummary,
    "childFacingSummary",
    SUMMARY_LIMIT,
    issues,
  );

  if (disposition === "supported") {
    validateSupportedIntent(
      value,
      issues,
      options.allowServerHazardKeys === true,
    );
  } else if (disposition === "unsupported") {
    validateDeclinedIntent(
      value,
      SEMANTIC_STARTER_UNSUPPORTED_REASON_CODES,
      issues,
    );
    if (value.reasonCode === "too_many_hazard_types") {
      validateTooManyHazardCount(value.requestedHazardCount, issues);
    }
  } else if (disposition === "blocked_for_safety") {
    validateDeclinedIntent(
      value,
      SEMANTIC_STARTER_BLOCKED_REASON_CODES,
      issues,
    );
  }

  if (issues.length > 0) {
    return { ok: false, issues };
  }

  return {
    ok: true,
    intent: normalizeIntent(value as SemanticStarterIntent),
    issues: [],
  };
}

function validateTooManyHazardCount(
  value: unknown,
  issues: SemanticStarterIntentValidationIssue[],
): void {
  if (!Number.isInteger(value) || Number(value) < 4 || Number(value) > 12) {
    addIssue(issues, {
      code: "invalid-intent-shape",
      path: "requestedHazardCount",
      message:
        "A too-many-hazard intent must report an integer count from four through twelve.",
    });
  }
}

function validateSupportedIntent(
  value: Record<string, unknown>,
  issues: SemanticStarterIntentValidationIssue[],
  allowServerHazardKeys: boolean,
): void {
  if (
    value.family !== "dodge_collect" &&
    value.family !== "catch_avoid" &&
    value.family !== "soft_shooter" &&
    value.family !== "top_down_adventure" &&
    value.family !== "maze_dot_collector" &&
    value.family !== "key_door_puzzle" &&
    value.family !== "customization_room"
  ) {
    addIssue(issues, {
      code: "unsupported-family",
      path: "family",
      message:
        "Semantic starter creation received a family outside the available template catalog.",
    });
  }

  validateString(
    value.suggestedGameName,
    "suggestedGameName",
    GAME_NAME_LIMIT,
    issues,
  );

  for (const slotName of SHARED_SLOT_NAMES) {
    validateSlot(value[slotName], slotName, issues);
  }

  if (value.family === "dodge_collect") {
    validateHazards(value, issues, allowServerHazardKeys);
    validateStarterTuning(value.tuning, issues);
    validateSlot(value.collectible, "collectible", issues);
    rejectForbiddenFamilySlots(
      value,
      ["collectible", "hazards", "requestedHazardCount", "tuning"],
      issues,
    );
  } else if (value.family === "catch_avoid") {
    validateHazards(value, issues, allowServerHazardKeys);
    validateStarterTuning(value.tuning, issues);
    validateSlot(value.catchObject, "catchObject", issues);
    rejectForbiddenFamilySlots(
      value,
      ["catchObject", "hazards", "requestedHazardCount", "tuning"],
      issues,
    );
  } else if (value.family === "soft_shooter") {
    validateSlot(value.projectile, "projectile", issues);
    validateSlot(value.target, "target", issues);
    rejectForbiddenFamilySlots(value, ["projectile", "target"], issues);
  } else if (value.family === "top_down_adventure") {
    validateSlot(value.guide, "guide", issues);
    validateSlot(value.questItem, "questItem", issues);
    validateSlot(value.goal, "goal", issues);
    rejectForbiddenFamilySlots(value, ["guide", "questItem", "goal"], issues);
  } else if (value.family === "maze_dot_collector") {
    validateSlot(value.pickup, "pickup", issues);
    validateSlot(value.patrol, "patrol", issues);
    rejectForbiddenFamilySlots(value, ["pickup", "patrol"], issues);
  } else if (value.family === "key_door_puzzle") {
    validateSlot(value.key, "key", issues);
    validateSlot(value.gate, "gate", issues);
    rejectForbiddenFamilySlots(value, ["key", "gate"], issues);
  } else if (value.family === "customization_room") {
    validateSlot(value.decoration, "decoration", issues);
    rejectForbiddenFamilySlots(value, ["decoration"], issues);
  }
}

function validateHazards(
  value: Record<string, unknown>,
  issues: SemanticStarterIntentValidationIssue[],
  allowServerHazardKeys: boolean,
): void {
  if (!Array.isArray(value.hazards) || value.hazards.length === 0) {
    addIssue(issues, {
      code: "invalid-array",
      path: "hazards",
      message: "hazards must be a non-empty array.",
    });
    return;
  }
  if (value.hazards.length > HAZARD_TYPE_LIMIT) {
    addIssue(issues, {
      code: "array-too-long",
      path: "hazards",
      message: `hazards may contain at most ${HAZARD_TYPE_LIMIT} entries.`,
    });
  }
  const boundedHazards = value.hazards.slice(0, HAZARD_TYPE_LIMIT);
  boundedHazards.forEach((hazard, index) => {
    validateSlot(hazard, `hazards.${index}`, issues, {
      allowServerHazardKey: allowServerHazardKeys,
      allowHazardHints: true,
    });
    if (isRecord(hazard)) {
      validateOptionalEnum(
        hazard.speedHint,
        SEMANTIC_HAZARD_SPEED_HINTS,
        `hazards.${index}.speedHint`,
        issues,
      );
      validateOptionalEnum(
        hazard.motionHint,
        SEMANTIC_HAZARD_MOTION_HINTS,
        `hazards.${index}.motionHint`,
        issues,
      );
    }
    if (
      allowServerHazardKeys &&
      isRecord(hazard) &&
      (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(String(hazard.key ?? "")) ||
        String(hazard.key).length > 64)
    ) {
      addIssue(issues, {
        code: "invalid-string",
        path: `hazards.${index}.key`,
        message: `hazards.${index}.key must be a server-owned stable key.`,
      });
    }
  });
  const normalizedHazards = canonicalizeHazards(boundedHazards);
  if (
    !Number.isInteger(value.requestedHazardCount) ||
    Number(value.requestedHazardCount) < 1 ||
    Number(value.requestedHazardCount) > HAZARD_TYPE_LIMIT ||
    value.requestedHazardCount !== normalizedHazards.length
  ) {
    addIssue(issues, {
      code: "invalid-intent-shape",
      path: "requestedHazardCount",
      message:
        "requestedHazardCount must equal the normalized distinct hazard count from one through three.",
    });
  }
}

function validateStarterTuning(
  value: unknown,
  issues: SemanticStarterIntentValidationIssue[],
): void {
  if (value === undefined) return;
  if (!isRecord(value)) {
    addIssue(issues, {
      code: "invalid-intent-shape",
      path: "tuning",
      message: "tuning must be a bounded starter-tuning object.",
    });
    return;
  }
  validateUnknownKeys(value, TUNING_KEYS, "tuning.", issues);
  validateOptionalEnum(
    value.difficulty,
    DIFFICULTY_HINTS,
    "tuning.difficulty",
    issues,
  );
  validateOptionalEnum(
    value.frequency,
    FREQUENCY_HINTS,
    "tuning.frequency",
    issues,
  );
  validateOptionalEnum(
    value.globalSpeed,
    SEMANTIC_HAZARD_SPEED_HINTS,
    "tuning.globalSpeed",
    issues,
  );
  validateOptionalEnum(
    value.movementVariety,
    MOVEMENT_VARIETY_HINTS,
    "tuning.movementVariety",
    issues,
  );
  if (
    value.maxConcurrent !== undefined &&
    (!Number.isInteger(value.maxConcurrent) ||
      Number(value.maxConcurrent) < 1 ||
      Number(value.maxConcurrent) > 5)
  ) {
    addIssue(issues, {
      code: "invalid-intent-shape",
      path: "tuning.maxConcurrent",
      message: "tuning.maxConcurrent must be an integer from one through five.",
    });
  }
}

function validateOptionalEnum<TValue extends string>(
  value: unknown,
  allowed: readonly TValue[],
  path: string,
  issues: SemanticStarterIntentValidationIssue[],
): void {
  if (value === undefined || includesString(allowed, value)) return;
  addIssue(issues, {
    code: "invalid-intent-shape",
    path,
    message: `${path} is outside the supported starter-tuning values.`,
  });
}

function rejectForbiddenFamilySlot(
  value: Record<string, unknown>,
  slot: FamilySpecificSlot,
  issues: SemanticStarterIntentValidationIssue[],
): void {
  if (!Object.hasOwn(value, slot)) return;
  addIssue(issues, {
    code: "invalid-intent-shape",
    path: slot,
    message: `${slot} is not allowed for the selected semantic family.`,
  });
}

const FAMILY_SPECIFIC_SLOTS = [
  "catchObject",
  "collectible",
  "decoration",
  "gate",
  "goal",
  "guide",
  "hazards",
  "key",
  "patrol",
  "pickup",
  "projectile",
  "questItem",
  "requestedHazardCount",
  "target",
  "tuning",
] as const;

type FamilySpecificSlot = (typeof FAMILY_SPECIFIC_SLOTS)[number];

function rejectForbiddenFamilySlots(
  value: Record<string, unknown>,
  allowedSlots: readonly FamilySpecificSlot[],
  issues: SemanticStarterIntentValidationIssue[],
): void {
  const allowed = new Set(allowedSlots);
  for (const slot of FAMILY_SPECIFIC_SLOTS) {
    if (!allowed.has(slot)) rejectForbiddenFamilySlot(value, slot, issues);
  }
}

function validateDeclinedIntent(
  value: Record<string, unknown>,
  allowedReasons: readonly string[],
  issues: SemanticStarterIntentValidationIssue[],
): void {
  if (value.family !== null) {
    addIssue(issues, {
      code: "unsupported-family",
      path: "family",
      message: "Declined semantic intents must not select a game family.",
    });
  }

  if (value.suggestedGameName !== null) {
    addIssue(issues, {
      code: "invalid-intent-shape",
      path: "suggestedGameName",
      message: "Declined semantic intents must not suggest a game name.",
    });
  }

  if (
    typeof value.reasonCode !== "string" ||
    !allowedReasons.includes(value.reasonCode)
  ) {
    addIssue(issues, {
      code: "unsupported-reason",
      path: "reasonCode",
      message: "Semantic starter intent has an unsupported reason code.",
    });
  }
}

function validateSlot(
  value: unknown,
  path: string,
  issues: SemanticStarterIntentValidationIssue[],
  options: {
    allowServerHazardKey?: boolean;
    allowHazardHints?: boolean;
  } = {},
): void {
  if (!isRecord(value)) {
    addIssue(issues, {
      code: "invalid-intent-shape",
      path,
      message: `${path} must be a semantic description object.`,
    });
    return;
  }

  validateUnknownKeys(
    value,
    new Set([
      ...SLOT_KEYS,
      ...(options.allowServerHazardKey ? ["key"] : []),
      ...(options.allowHazardHints ? HAZARD_HINT_KEYS : []),
    ]),
    `${path}.`,
    issues,
  );
  validateString(
    value.description,
    `${path}.description`,
    DESCRIPTION_LIMIT,
    issues,
  );
  validateStringList(value.synonyms, `${path}.synonyms`, issues);
  validateStringList(
    value.visualQualifiers,
    `${path}.visualQualifiers`,
    issues,
  );
}

function validateStringList(
  value: unknown,
  path: string,
  issues: SemanticStarterIntentValidationIssue[],
): void {
  if (!Array.isArray(value)) {
    addIssue(issues, {
      code: "invalid-array",
      path,
      message: `${path} must be an array.`,
    });
    return;
  }

  if (value.length > SLOT_LIST_LIMIT) {
    addIssue(issues, {
      code: "array-too-long",
      path,
      message: `${path} may contain at most ${SLOT_LIST_LIMIT} entries.`,
    });
    return;
  }

  for (const [index, entry] of value.entries()) {
    validateString(entry, `${path}.${index}`, SLOT_STRING_LIMIT, issues);
  }
}

function validateString(
  value: unknown,
  path: string,
  maxLength: number,
  issues: SemanticStarterIntentValidationIssue[],
): void {
  if (typeof value !== "string" || value.trim().length === 0) {
    addIssue(issues, {
      code: "invalid-string",
      path,
      message: `${path} must be a non-empty string.`,
    });
    return;
  }

  if (value.length > maxLength) {
    addIssue(issues, {
      code: "string-too-long",
      path,
      message: `${path} may contain at most ${maxLength} characters.`,
    });
    return;
  }

  if (hasForbiddenContent(value)) {
    addIssue(issues, {
      code: "forbidden-content",
      path,
      message: `${path} must contain only descriptive language.`,
    });
  }
}

function normalizeIntent(intent: SemanticStarterIntent): SemanticStarterIntent {
  if (intent.supportDisposition !== "supported") {
    return {
      ...intent,
      childFacingSummary: normalizeDisplayText(intent.childFacingSummary),
    };
  }

  const shared = {
    schemaVersion: intent.schemaVersion,
    supportDisposition: intent.supportDisposition,
    family: intent.family,
    suggestedGameName: normalizeDisplayText(intent.suggestedGameName),
    childFacingSummary: normalizeDisplayText(intent.childFacingSummary),
    theme: normalizeDescription(intent.theme),
    environment: normalizeDescription(intent.environment),
    player: normalizeDescription(intent.player),
  };
  if (intent.family === "soft_shooter") {
    return {
      ...shared,
      family: "soft_shooter",
      projectile: normalizeDescription(intent.projectile),
      target: normalizeDescription(intent.target),
    };
  }
  if (intent.family === "top_down_adventure") {
    return {
      ...shared,
      family: "top_down_adventure",
      guide: normalizeDescription(intent.guide),
      questItem: normalizeDescription(intent.questItem),
      goal: normalizeDescription(intent.goal),
    };
  }
  if (intent.family === "maze_dot_collector") {
    return {
      ...shared,
      family: "maze_dot_collector",
      pickup: normalizeDescription(intent.pickup),
      patrol: normalizeDescription(intent.patrol),
    };
  }
  if (intent.family === "key_door_puzzle") {
    return {
      ...shared,
      family: "key_door_puzzle",
      key: normalizeDescription(intent.key),
      gate: normalizeDescription(intent.gate),
    };
  }
  if (intent.family === "customization_room") {
    return {
      ...shared,
      family: "customization_room",
      decoration: normalizeDescription(intent.decoration),
    };
  }
  const hazardShared = {
    ...shared,
    requestedHazardCount: intent.requestedHazardCount,
    hazards: canonicalizeHazards(intent.hazards),
    ...(intent.tuning === undefined ? {} : { tuning: { ...intent.tuning } }),
  };
  return intent.family === "dodge_collect"
    ? {
        ...hazardShared,
        family: "dodge_collect",
        collectible: normalizeDescription(intent.collectible),
      }
    : {
        ...hazardShared,
        family: "catch_avoid",
        catchObject: normalizeDescription(intent.catchObject),
      };
}

function canonicalizeHazards(
  hazards: readonly unknown[],
): SemanticHazardDescription[] {
  const normalized: Array<
    SemanticDescription & {
      speedHint?: SemanticHazardSpeedHint;
      motionHint?: SemanticHazardMotionHint;
    }
  > = [];
  const seen = new Set<string>();
  for (const hazard of hazards) {
    if (
      !isRecord(hazard) ||
      typeof hazard.description !== "string" ||
      !Array.isArray(hazard.synonyms) ||
      !hazard.synonyms.every((value) => typeof value === "string") ||
      !Array.isArray(hazard.visualQualifiers) ||
      !hazard.visualQualifiers.every((value) => typeof value === "string")
    ) {
      continue;
    }
    const description = {
      ...normalizeDescription(hazard as SemanticDescription),
      ...(includesString(SEMANTIC_HAZARD_SPEED_HINTS, hazard.speedHint)
        ? { speedHint: hazard.speedHint }
        : {}),
      ...(includesString(SEMANTIC_HAZARD_MOTION_HINTS, hazard.motionHint)
        ? { motionHint: hazard.motionHint }
        : {}),
    };
    const identity = description.description;
    if (seen.has(identity)) continue;
    seen.add(identity);
    normalized.push(description);
  }
  const usedKeys = new Set<string>();
  return normalized.map((hazard, index) => {
    const baseKey =
      hazard.description
        .normalize("NFKD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 48) || `hazard-${index + 1}`;
    let key = baseKey;
    let suffix = 2;
    while (usedKeys.has(key)) key = `${baseKey}-${suffix++}`;
    usedKeys.add(key);
    return { ...hazard, key };
  });
}

function normalizeDescription(
  description: SemanticDescription,
): SemanticDescription {
  return {
    description: normalizeRetrievalText(description.description),
    synonyms: normalizeRetrievalList(description.synonyms),
    visualQualifiers: normalizeRetrievalList(description.visualQualifiers),
  };
}

function normalizeRetrievalList(values: readonly string[]): string[] {
  return [...new Set(values.map(normalizeRetrievalText))];
}

function normalizeRetrievalText(value: string): string {
  return normalizeDisplayText(value).toLocaleLowerCase("en-US");
}

function normalizeDisplayText(value: string): string {
  return value.trim().replace(/\s+/g, " ");
}

function hasForbiddenContent(value: string): boolean {
  return (
    URL_OR_ASSET_PATH.test(value) ||
    containsValidIpHostReference(value) ||
    EXPLICIT_CATALOG_REFERENCE.test(value) ||
    CODE_SHAPED_CONTENT.test(value) ||
    isDocumentShapedJson(value) ||
    containsCatalogIdentifier(value)
  );
}

function containsValidIpHostReference(value: string): boolean {
  for (const match of value.matchAll(IP_HOST_REFERENCE_CANDIDATE)) {
    const host = match[1];
    if (!host) {
      continue;
    }

    if (host.startsWith("[")) {
      try {
        new URL(`http://${host}/`);
        return true;
      } catch {
        continue;
      }
    }

    if (
      host
        .split(".")
        .every((octet) => /^\d{1,3}$/.test(octet) && Number(octet) <= 255)
    ) {
      return true;
    }
  }

  return false;
}

function isDocumentShapedJson(value: string): boolean {
  for (let startIndex = 0; startIndex < value.length; startIndex += 1) {
    const openingCharacter = value[startIndex];
    const closingCharacter = openingCharacter === "{" ? "}" : "]";
    if (openingCharacter !== "{" && openingCharacter !== "[") {
      continue;
    }

    for (
      let endIndex = value.length - 1;
      endIndex > startIndex;
      endIndex -= 1
    ) {
      if (value[endIndex] !== closingCharacter) {
        continue;
      }

      try {
        const parsed: unknown = JSON.parse(
          value.slice(startIndex, endIndex + 1),
        );
        if (typeof parsed === "object" && parsed !== null) {
          return true;
        }
      } catch {
        continue;
      }
    }
  }

  return false;
}

function buildCatalogIdentifierSet(): ReadonlySet<string> {
  const identifiers = new Set<string>();

  for (const entry of findSharedAssetCatalogEntries({})) {
    identifiers.add(entry.id.toLocaleLowerCase("en-US"));
    identifiers.add(entry.packId.toLocaleLowerCase("en-US"));
    for (const assetId of entry.assetIds) {
      identifiers.add(assetId.toLocaleLowerCase("en-US"));
    }
  }

  for (const entry of batch005ArcadeCatalogJson) {
    identifiers.add(entry.assetId.toLocaleLowerCase("en-US"));
    identifiers.add(entry.packId.toLocaleLowerCase("en-US"));
  }

  return identifiers;
}

function containsCatalogIdentifier(value: string): boolean {
  const normalized = value.trim().toLocaleLowerCase("en-US");
  if (CATALOG_IDENTIFIERS.has(normalized)) {
    return true;
  }

  for (const identifier of CATALOG_IDENTIFIERS) {
    if (containsBoundedIdentifier(normalized, identifier)) {
      return true;
    }
  }

  return false;
}

function containsBoundedIdentifier(value: string, identifier: string): boolean {
  let startIndex = value.indexOf(identifier);

  while (startIndex !== -1) {
    const before = startIndex === 0 ? "" : value[startIndex - 1];
    const endIndex = startIndex + identifier.length;
    const after = endIndex === value.length ? "" : value[endIndex];

    if (!isIdentifierCharacter(before) && !isIdentifierCharacter(after)) {
      return true;
    }

    startIndex = value.indexOf(identifier, startIndex + 1);
  }

  return false;
}

function isIdentifierCharacter(value: string): boolean {
  return /^[a-z0-9_-]$/i.test(value);
}

function validateUnknownKeys(
  value: Record<string, unknown>,
  allowedKeys: ReadonlySet<string>,
  pathPrefix: string,
  issues: SemanticStarterIntentValidationIssue[],
): void {
  let unknownFieldCount = 0;
  let inspectedKeyCount = 0;
  const keyInspectionLimit = Math.min(
    UNKNOWN_FIELD_TOTAL_INSPECTION_LIMIT,
    allowedKeys.size + UNKNOWN_FIELD_DIAGNOSTIC_LIMIT,
  );
  for (const key in value) {
    inspectedKeyCount += 1;
    if (inspectedKeyCount > keyInspectionLimit) {
      return;
    }
    if (!Object.hasOwn(value, key)) {
      continue;
    }
    if (!allowedKeys.has(key)) {
      addIssue(issues, {
        code: "unknown-field",
        path: `${pathPrefix}${key}`,
        message: "Semantic starter intent contains a field outside its schema.",
      });
      unknownFieldCount += 1;
      if (unknownFieldCount === UNKNOWN_FIELD_DIAGNOSTIC_LIMIT) {
        return;
      }
    }
  }
}

function addIssue(
  issues: SemanticStarterIntentValidationIssue[],
  issue: SemanticStarterIntentValidationIssue,
): void {
  if (
    !issues.some(
      (existing) =>
        existing.code === issue.code && existing.path === issue.path,
    )
  ) {
    issues.push(issue);
  }
}

function includesString<TValue extends string>(
  values: readonly TValue[],
  value: unknown,
): value is TValue {
  return typeof value === "string" && values.includes(value as TValue);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
