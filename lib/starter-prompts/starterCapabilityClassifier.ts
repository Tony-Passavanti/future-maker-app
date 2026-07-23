import { getStarterTemplateById } from "./templateCatalog";
import {
  STARTER_PROMPT_SUPPORT_LEVELS,
  type StarterPromptCategoryId,
  type StarterPromptSupportLevel,
} from "./types";

export const STARTER_CAPABILITY_CLASSIFIER_CAPABILITY_IDS = [
  "avoidance",
  "basic-story-interaction",
  "bounded-single-scene",
  "button-triggered-door",
  "collection",
  "collectible-pickups",
  "container-rewards",
  "customization",
  "falling-objects",
  "keypad-code-door-unlocking",
  "maze-dot-collection",
  "patrol-hazards",
  "physics-aiming",
  "physics-balancing",
  "physics-bouncing",
  "platforming",
  "real-money-rewards",
  "shop-economy",
  "side-scroll-motion",
  "soft-shooting",
  "top-down-movement",
  "visible-key-door-unlocking",
] as const;

export type StarterCapabilityClassifierCapabilityId =
  (typeof STARTER_CAPABILITY_CLASSIFIER_CAPABILITY_IDS)[number];

export const STARTER_CAPABILITY_CLASSIFIER_FAMILY_IDS = [
  "collection-avoidance-arcade",
  "customization-room",
  "dodge-collect-arcade",
  "key-door-story-puzzle",
  "maze-dot-collector",
  "soft-shooter-arcade",
  "top-down-adventure",
] as const;

export type StarterCapabilityClassifierFamilyId =
  (typeof STARTER_CAPABILITY_CLASSIFIER_FAMILY_IDS)[number];

const STARTER_CAPABILITY_FAMILY_PRIMARY_CATEGORIES = {
  "collection-avoidance-arcade": "arcade-action",
  "customization-room": "customization-style",
  "dodge-collect-arcade": "arcade-action",
  "key-door-story-puzzle": "story-adventure-rpg",
  "maze-dot-collector": "arcade-action",
  "soft-shooter-arcade": "arcade-action",
  "top-down-adventure": "story-adventure-rpg",
} as const satisfies Record<
  StarterCapabilityClassifierFamilyId,
  StarterPromptCategoryId
>;

export function starterPrimaryCategoryForCapabilityFamily(
  starterFamily: StarterCapabilityClassifierFamilyId,
): StarterPromptCategoryId {
  return STARTER_CAPABILITY_FAMILY_PRIMARY_CATEGORIES[starterFamily];
}

export type StarterCapabilityClassification = {
  supportLevel: StarterPromptSupportLevel;
  starterFamily: StarterCapabilityClassifierFamilyId;
  requiredCapabilities: StarterCapabilityClassifierCapabilityId[];
  unsupportedCapabilities: StarterCapabilityClassifierCapabilityId[];
  recommendedTemplateId: string | null;
  normalizedStarterGoal: string;
};

export type StarterCapabilityClassificationIssue = {
  path: string;
  code:
    | "duplicate_capability"
    | "extra_field"
    | "invalid_capability"
    | "invalid_family"
    | "invalid_goal"
    | "invalid_recommended_template"
    | "invalid_support_level"
    | "missing_field"
    | "missing_recommended_template"
    | "template_family_mismatch"
    | "unsupported_capabilities_present"
    | "unsupported_capability_combination";
  message: string;
};

export type StarterCapabilityClassificationValidationResult =
  | {
      ok: true;
      classification: StarterCapabilityClassification;
      issues: [];
    }
  | {
      ok: false;
      issues: StarterCapabilityClassificationIssue[];
    };

export type StarterCapabilityMatrixEntry = {
  readonly starterFamily: StarterCapabilityClassifierFamilyId;
  readonly templateId: string;
  readonly supportedCapabilities: readonly StarterCapabilityClassifierCapabilityId[];
};

export const STARTER_CAPABILITY_MATRIX = [
  {
    starterFamily: "collection-avoidance-arcade",
    templateId: "pixi-catch-avoid-arcade",
    supportedCapabilities: [
      "avoidance",
      "bounded-single-scene",
      "collection",
      "collectible-pickups",
      "falling-objects",
      "top-down-movement",
    ],
  },
  {
    starterFamily: "customization-room",
    templateId: "pixi-customization-room",
    supportedCapabilities: [
      "bounded-single-scene",
      "customization",
      "top-down-movement",
    ],
  },
  {
    starterFamily: "dodge-collect-arcade",
    templateId: "pixi-dodge-collect-arcade",
    supportedCapabilities: [
      "avoidance",
      "bounded-single-scene",
      "collection",
      "collectible-pickups",
      "falling-objects",
      "top-down-movement",
    ],
  },
  {
    starterFamily: "key-door-story-puzzle",
    templateId: "pixi-key-door-story-puzzle",
    supportedCapabilities: [
      "basic-story-interaction",
      "bounded-single-scene",
      "top-down-movement",
      "visible-key-door-unlocking",
    ],
  },
  {
    starterFamily: "maze-dot-collector",
    templateId: "pixi-maze-dot-collector",
    supportedCapabilities: [
      "avoidance",
      "bounded-single-scene",
      "collection",
      "maze-dot-collection",
      "patrol-hazards",
      "top-down-movement",
    ],
  },
  {
    starterFamily: "soft-shooter-arcade",
    templateId: "pixi-soft-shooter-arcade",
    supportedCapabilities: [
      "avoidance",
      "bounded-single-scene",
      "soft-shooting",
      "top-down-movement",
    ],
  },
  {
    starterFamily: "top-down-adventure",
    templateId: "pixi-top-down-adventure",
    supportedCapabilities: [
      "basic-story-interaction",
      "bounded-single-scene",
      "collection",
      "container-rewards",
      "top-down-movement",
    ],
  },
] as const satisfies readonly StarterCapabilityMatrixEntry[];

export function getStarterCapabilityMatrixEntryByTemplateId(
  templateId: string,
): StarterCapabilityMatrixEntry | null {
  return copyUniqueStarterCapabilityMatrixEntry(
    (candidate) => candidate.templateId === templateId,
  );
}

function getStarterCapabilityMatrixEntryByFamilyId(
  starterFamily: StarterCapabilityClassifierFamilyId,
): StarterCapabilityMatrixEntry | null {
  return copyUniqueStarterCapabilityMatrixEntry(
    (candidate) => candidate.starterFamily === starterFamily,
  );
}

function copyUniqueStarterCapabilityMatrixEntry(
  predicate: (entry: StarterCapabilityMatrixEntry) => boolean,
): StarterCapabilityMatrixEntry | null {
  const hasUniqueFamilies =
    new Set(STARTER_CAPABILITY_MATRIX.map((entry) => entry.starterFamily))
      .size === STARTER_CAPABILITY_MATRIX.length;
  const hasUniqueTemplates =
    new Set(STARTER_CAPABILITY_MATRIX.map((entry) => entry.templateId)).size ===
    STARTER_CAPABILITY_MATRIX.length;
  const matches = STARTER_CAPABILITY_MATRIX.filter(predicate);

  if (!hasUniqueFamilies || !hasUniqueTemplates || matches.length !== 1) {
    return null;
  }

  const [entry] = matches;
  if (!entry) {
    return null;
  }

  return {
    starterFamily: entry.starterFamily,
    templateId: entry.templateId,
    supportedCapabilities: [...entry.supportedCapabilities],
  };
}

const MAX_NORMALIZED_GOAL_LENGTH = 140;

const REQUIRED_CLASSIFICATION_FIELDS = [
  "supportLevel",
  "starterFamily",
  "requiredCapabilities",
  "unsupportedCapabilities",
  "recommendedTemplateId",
  "normalizedStarterGoal",
] as const;

export function validateStarterCapabilityClassification(
  value: unknown,
): StarterCapabilityClassificationValidationResult {
  const issues: StarterCapabilityClassificationIssue[] = [];
  if (!isRecord(value)) {
    return {
      ok: false,
      issues: [
        {
          path: "classification",
          code: "missing_field",
          message: "Capability classification must be an object.",
        },
      ],
    };
  }

  for (const key of Object.keys(value)) {
    if (!(REQUIRED_CLASSIFICATION_FIELDS as readonly string[]).includes(key)) {
      issues.push({
        path: key,
        code: "extra_field",
        message: "Capability classification must not contain extra fields.",
      });
    }
  }

  for (const field of REQUIRED_CLASSIFICATION_FIELDS) {
    if (!(field in value)) {
      issues.push({
        path: field,
        code: "missing_field",
        message: "Capability classification is missing a required field.",
      });
    }
  }

  const supportLevel = readEnum(
    value.supportLevel,
    STARTER_PROMPT_SUPPORT_LEVELS,
    "supportLevel",
    "invalid_support_level",
    issues,
  );
  const starterFamily = readEnum(
    value.starterFamily,
    STARTER_CAPABILITY_CLASSIFIER_FAMILY_IDS,
    "starterFamily",
    "invalid_family",
    issues,
  );
  const requiredCapabilities = readCapabilityArray(
    value.requiredCapabilities,
    "requiredCapabilities",
    { minItems: 1, maxItems: 12 },
    issues,
  );
  const unsupportedCapabilities = readCapabilityArray(
    value.unsupportedCapabilities,
    "unsupportedCapabilities",
    { minItems: 0, maxItems: 12 },
    issues,
  );
  const recommendedTemplateId = readRecommendedTemplateId(
    value.recommendedTemplateId,
    issues,
  );
  const normalizedStarterGoal = readNormalizedGoal(
    value.normalizedStarterGoal,
    issues,
  );

  if (
    supportLevel === null ||
    starterFamily === null ||
    requiredCapabilities === null ||
    unsupportedCapabilities === null ||
    recommendedTemplateId === undefined ||
    normalizedStarterGoal === null
  ) {
    return { ok: false, issues };
  }

  const matrixEntry =
    getStarterCapabilityMatrixEntryByFamilyId(starterFamily);
  if (!matrixEntry) {
    issues.push({
      path: "starterFamily",
      code: "invalid_family",
      message: "Starter family must have one unique capability mapping.",
    });
  }
  if (supportLevel === "supported_now") {
    if (recommendedTemplateId === null) {
      issues.push({
        path: "recommendedTemplateId",
        code: "missing_recommended_template",
        message: "Supported classifier results must recommend a template.",
      });
    }

    if (unsupportedCapabilities.length > 0) {
      issues.push({
        path: "unsupportedCapabilities",
        code: "unsupported_capabilities_present",
        message:
          "Supported classifier results must not include unsupported capabilities.",
      });
    }

    if (
      recommendedTemplateId !== null &&
      matrixEntry &&
      recommendedTemplateId !== matrixEntry.templateId
    ) {
      issues.push({
        path: "recommendedTemplateId",
        code: "template_family_mismatch",
        message:
          "Recommended template must match the classified starter family.",
      });
    }

    const unsupportedRequiredCapabilities = matrixEntry
      ? requiredCapabilities.filter(
          (capability) =>
            !(
              matrixEntry.supportedCapabilities as readonly StarterCapabilityClassifierCapabilityId[]
            ).includes(capability),
        )
      : [];
    if (unsupportedRequiredCapabilities.length > 0) {
      issues.push({
        path: "requiredCapabilities",
        code: "unsupported_capability_combination",
        message:
          "Required capabilities must be supported by the recommended starter family.",
      });
    }
  }

  if (issues.length > 0) {
    return { ok: false, issues };
  }

  return {
    ok: true,
    classification: {
      supportLevel,
      starterFamily,
      requiredCapabilities,
      unsupportedCapabilities,
      recommendedTemplateId,
      normalizedStarterGoal,
    },
    issues: [],
  };
}

function readEnum<TValue extends string>(
  value: unknown,
  values: readonly TValue[],
  path: string,
  code: StarterCapabilityClassificationIssue["code"],
  issues: StarterCapabilityClassificationIssue[],
): TValue | null {
  if (typeof value === "string" && values.includes(value as TValue)) {
    return value as TValue;
  }

  issues.push({
    path,
    code,
    message: "Expected a supported enum value.",
  });
  return null;
}

function readCapabilityArray(
  value: unknown,
  path: string,
  {
    minItems,
    maxItems,
  }: {
    minItems: number;
    maxItems: number;
  },
  issues: StarterCapabilityClassificationIssue[],
): StarterCapabilityClassifierCapabilityId[] | null {
  if (
    !Array.isArray(value) ||
    value.length < minItems ||
    value.length > maxItems
  ) {
    issues.push({
      path,
      code: "invalid_capability",
      message: `Expected between ${minItems} and ${maxItems} capability ids.`,
    });
    return null;
  }

  const seen = new Set<StarterCapabilityClassifierCapabilityId>();
  const capabilities: StarterCapabilityClassifierCapabilityId[] = [];
  for (const [index, item] of value.entries()) {
    if (
      typeof item !== "string" ||
      !STARTER_CAPABILITY_CLASSIFIER_CAPABILITY_IDS.includes(
        item as StarterCapabilityClassifierCapabilityId,
      )
    ) {
      issues.push({
        path: `${path}.${index}`,
        code: "invalid_capability",
        message: "Expected a supported capability id.",
      });
      continue;
    }

    const capability = item as StarterCapabilityClassifierCapabilityId;
    if (seen.has(capability)) {
      issues.push({
        path: `${path}.${index}`,
        code: "duplicate_capability",
        message: "Capability ids must not repeat.",
      });
      continue;
    }

    seen.add(capability);
    capabilities.push(capability);
  }

  return capabilities;
}

function readRecommendedTemplateId(
  value: unknown,
  issues: StarterCapabilityClassificationIssue[],
): string | null | undefined {
  if (value === null) {
    return null;
  }

  if (typeof value !== "string") {
    issues.push({
      path: "recommendedTemplateId",
      code: "invalid_recommended_template",
      message: "Recommended template must be a template id or null.",
    });
    return undefined;
  }

  const template = getStarterTemplateById(value);
  if (!template || template.availability !== "available") {
    issues.push({
      path: "recommendedTemplateId",
      code: "invalid_recommended_template",
      message: "Recommended template must be an available starter template.",
    });
    return undefined;
  }

  return value;
}

function readNormalizedGoal(
  value: unknown,
  issues: StarterCapabilityClassificationIssue[],
): string | null {
  if (typeof value !== "string") {
    issues.push({
      path: "normalizedStarterGoal",
      code: "invalid_goal",
      message: "Normalized starter goal must be a string.",
    });
    return null;
  }

  const goal = value.trim().replace(/\s+/g, " ");
  if (goal.length < 1 || goal.length > MAX_NORMALIZED_GOAL_LENGTH) {
    issues.push({
      path: "normalizedStarterGoal",
      code: "invalid_goal",
      message: `Normalized starter goal must be between 1 and ${MAX_NORMALIZED_GOAL_LENGTH} characters.`,
    });
    return null;
  }

  return goal;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
