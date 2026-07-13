import { validateStarterPromptPlan } from "./plannerContract";
import {
  STARTER_CAPABILITY_CLASSIFIER_CAPABILITY_IDS,
  STARTER_CAPABILITY_CLASSIFIER_FAMILY_IDS,
  type StarterCapabilityClassification,
  validateStarterCapabilityClassification,
} from "./starterCapabilityClassifier";
import {
  STARTER_TEMPLATE_CATALOG,
  getStarterTemplateById,
} from "./templateCatalog";
import {
  STARTER_PLAN_ENTITY_LABEL_SLOTS,
  STARTER_PLAN_PALETTE_THEME_IDS,
  STARTER_PROMPT_AGE_BANDS,
  STARTER_PROMPT_CATEGORY_IDS,
  STARTER_PROMPT_SAFETY_DISPOSITIONS,
  STARTER_PROMPT_SUPPORT_LEVELS,
  type StarterPlanCustomizations,
  type StarterPlannerProposal,
  type StarterPromptAgeBand,
  type StarterPromptPlan,
} from "./types";

export const STARTER_PLANNER_MODEL = "claude-sonnet-4-6";
const MAX_SUMMARY_LENGTH = 280;
const MAX_RECOMMENDED_GAME_NAME_LENGTH = 60;
const MAX_ENTITY_LABEL_LENGTH = 40;
const MAX_DIAGNOSTIC_ITEMS = 8;

const STARTER_PLANNER_DIAGNOSTIC_CODES = new Set([
  "$unknown",
  "arbitrary-code-operation",
  "blocked-plan-has-template",
  "blocked-plan-needs-reason",
  "duplicate_capability",
  "extra_field",
  "invalid-age-band",
  "invalid-category",
  "invalid-plan-shape",
  "invalid_capability",
  "invalid_family",
  "invalid_goal",
  "invalid_json",
  "invalid_planner_output",
  "invalid_proposal",
  "invalid_recommended_template",
  "invalid_response_shape",
  "invalid_support_level",
  "invalid_tool_payload",
  "max_tokens",
  "mismatch",
  "missing-capability",
  "missing-template",
  "missing_field",
  "missing_recommended_template",
  "out_of_bounds",
  "private-preview-asset",
  "template-capability-mismatch",
  "template_family_mismatch",
  "unavailable-template-for-supported-now",
  "unsafe-unblocked-content",
  "unsupported-safety-disposition",
  "unsupported-support-level",
  "unsupported-supported-now-capability",
  "unsupported_capabilities_present",
  "unsupported_capability_combination",
]);

const STARTER_PLANNER_DIAGNOSTIC_PATH_SEGMENTS = new Set([
  "$index",
  "$unknown",
  "ageBand",
  "blockedReasons",
  "capabilityClassification",
  "capabilityIds",
  "childFacingSummary",
  "classification",
  "constraints",
  "contradictions",
  "customizations",
  "deferredRequests",
  "entityLabels",
  "environment",
  "intentFrame",
  "mechanics",
  "normalizedStarterGoal",
  "objective",
  "paletteThemeId",
  "plan",
  "playerRole",
  "primaryCategory",
  "promptId",
  "proposal",
  "recommendedGameName",
  "recommendedTemplateId",
  "requestedAssets",
  "requiredCapabilities",
  "safetyDisposition",
  "safetyNotes",
  "secondaryFacets",
  "socialOrPersistenceRequests",
  "sourcePrompt",
  "starterFamily",
  "supportLevel",
  "templateId",
  "theme",
  "unsupportedCapabilities",
]);

export const STARTER_CLASSIFIER_TOOL_NAME = "classify_starter_capabilities";
export const STARTER_PLANNER_TOOL_NAME = "propose_starter_plan";

const AVAILABLE_TEMPLATE_IDS = STARTER_TEMPLATE_CATALOG.filter(
  (template) => template.availability === "available",
).map((template) => template.id);

const STARTER_PLAN_INTENT_FRAME_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: [
    "ageBand",
    "primaryCategory",
    "secondaryFacets",
    "theme",
    "playerRole",
    "environment",
    "mechanics",
    "objective",
    "requestedAssets",
    "socialOrPersistenceRequests",
    "safetyNotes",
    "constraints",
    "contradictions",
  ],
  properties: {
    ageBand: { enum: STARTER_PROMPT_AGE_BANDS },
    primaryCategory: { enum: STARTER_PROMPT_CATEGORY_IDS },
    secondaryFacets: {
      type: "array",
      maxItems: 4,
      items: { enum: STARTER_PROMPT_CATEGORY_IDS },
    },
    theme: { type: "string", minLength: 1, maxLength: 80 },
    playerRole: { type: "string", minLength: 1, maxLength: 60 },
    environment: { type: "string", minLength: 1, maxLength: 80 },
    mechanics: {
      type: "array",
      maxItems: 12,
      items: { type: "string", minLength: 1, maxLength: 80 },
    },
    objective: { type: "string", minLength: 1, maxLength: 140 },
    requestedAssets: {
      type: "array",
      maxItems: 8,
      items: { type: "string", minLength: 1, maxLength: 60 },
    },
    socialOrPersistenceRequests: {
      type: "array",
      maxItems: 4,
      items: { type: "string", minLength: 1, maxLength: 80 },
    },
    safetyNotes: {
      type: "array",
      maxItems: 4,
      items: { type: "string", minLength: 1, maxLength: 120 },
    },
    constraints: {
      type: "array",
      minItems: 1,
      maxItems: 8,
      items: { type: "string", minLength: 1, maxLength: 140 },
    },
    contradictions: {
      type: "array",
      maxItems: 4,
      items: { type: "string", minLength: 1, maxLength: 120 },
    },
  },
} as const;

const STARTER_PLAN_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: [
    "promptId",
    "sourcePrompt",
    "ageBand",
    "supportLevel",
    "safetyDisposition",
    "intentFrame",
    "templateId",
    "capabilityIds",
    "childFacingSummary",
    "deferredRequests",
    "blockedReasons",
  ],
  properties: {
    promptId: { type: "string", minLength: 1, maxLength: 80 },
    sourcePrompt: { type: "string", minLength: 1, maxLength: 500 },
    ageBand: { enum: STARTER_PROMPT_AGE_BANDS },
    supportLevel: { enum: STARTER_PROMPT_SUPPORT_LEVELS },
    safetyDisposition: { enum: STARTER_PROMPT_SAFETY_DISPOSITIONS },
    intentFrame: STARTER_PLAN_INTENT_FRAME_SCHEMA,
    templateId: { enum: AVAILABLE_TEMPLATE_IDS },
    capabilityIds: {
      type: "array",
      minItems: 1,
      maxItems: 16,
      items: { type: "string", minLength: 1, maxLength: 80 },
    },
    childFacingSummary: {
      type: "string",
      minLength: 1,
      maxLength: MAX_SUMMARY_LENGTH,
    },
    deferredRequests: {
      type: "array",
      maxItems: 4,
      items: { type: "string", minLength: 1, maxLength: 120 },
    },
    blockedReasons: {
      type: "array",
      maxItems: 4,
      items: { type: "string", minLength: 1, maxLength: 120 },
    },
  },
} as const;

const ENTITY_LABEL_PROPERTIES = Object.fromEntries(
  STARTER_PLAN_ENTITY_LABEL_SLOTS.map((slot) => [
    slot,
    { type: "string", minLength: 1, maxLength: MAX_ENTITY_LABEL_LENGTH },
  ]),
);

const STARTER_PLAN_CUSTOMIZATIONS_SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    paletteThemeId: { enum: STARTER_PLAN_PALETTE_THEME_IDS },
    entityLabels: {
      type: "object",
      additionalProperties: false,
      properties: ENTITY_LABEL_PROPERTIES,
    },
  },
} as const;

const STARTER_PLANNER_PROPOSAL_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["recommendedGameName", "customizations"],
  properties: {
    recommendedGameName: {
      type: "string",
      minLength: 1,
      maxLength: MAX_RECOMMENDED_GAME_NAME_LENGTH,
    },
    customizations: STARTER_PLAN_CUSTOMIZATIONS_SCHEMA,
  },
} as const;

const STARTER_CAPABILITY_CLASSIFICATION_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: [
    "supportLevel",
    "starterFamily",
    "requiredCapabilities",
    "unsupportedCapabilities",
    "recommendedTemplateId",
    "normalizedStarterGoal",
  ],
  properties: {
    supportLevel: { enum: STARTER_PROMPT_SUPPORT_LEVELS },
    starterFamily: { enum: STARTER_CAPABILITY_CLASSIFIER_FAMILY_IDS },
    requiredCapabilities: {
      type: "array",
      minItems: 1,
      maxItems: 12,
      items: { enum: STARTER_CAPABILITY_CLASSIFIER_CAPABILITY_IDS },
    },
    unsupportedCapabilities: {
      type: "array",
      maxItems: 12,
      items: { enum: STARTER_CAPABILITY_CLASSIFIER_CAPABILITY_IDS },
    },
    recommendedTemplateId: { enum: [...AVAILABLE_TEMPLATE_IDS, null] },
    normalizedStarterGoal: {
      type: "string",
      minLength: 1,
      maxLength: 140,
    },
  },
} as const;

export const STARTER_PLANNER_TOOL_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: [
    "plan",
    "capabilityClassification",
    "childFacingSummary",
    "proposal",
  ],
  properties: {
    plan: STARTER_PLAN_SCHEMA,
    capabilityClassification: STARTER_CAPABILITY_CLASSIFICATION_SCHEMA,
    childFacingSummary: {
      type: "string",
      minLength: 1,
      maxLength: MAX_SUMMARY_LENGTH,
    },
    proposal: STARTER_PLANNER_PROPOSAL_SCHEMA,
  },
} as const;

export type StarterPlannerResult =
  | {
      kind: "plan";
      plan: StarterPromptPlan;
      capabilityClassification: StarterCapabilityClassification;
      childFacingSummary: string;
      proposal: StarterPlannerProposal;
    }
  | {
      kind: "decline";
      reason: string;
      diagnostic?: StarterPlannerInvalidOutputDiagnostic;
    };

export type StarterPlannerInvalidOutputStage =
  | "response_json"
  | "response_shape"
  | "max_tokens"
  | "tool_payload"
  | "plan_contract"
  | "classification_contract"
  | "proposal_contract"
  | "cross_field"
  | "bounds";

export type StarterPlannerInvalidOutputDiagnostic = {
  stage: StarterPlannerInvalidOutputStage;
  codes: string[];
  paths: string[];
};

export type StarterCapabilityClassifierResult =
  | {
      kind: "classification";
      classification: StarterCapabilityClassification;
    }
  | { kind: "decline"; reason: string };

export type StarterCapabilityClassifierClient = (input: {
  prompt: string;
  ageBand: StarterPromptAgeBand;
  availableTemplateIds: string[];
}) => Promise<StarterCapabilityClassifierResult>;

export type StarterPlannerClient = (input: {
  prompt: string;
  ageBand: StarterPromptAgeBand;
  availableTemplateIds: string[];
}) => Promise<StarterPlannerResult>;

export type StarterPlannerProposalValidationIssue = {
  path: string;
  message: string;
};

export type StarterPlannerProposalValidationResult =
  | { ok: true; proposal: StarterPlannerProposal; issues: [] }
  | { ok: false; issues: StarterPlannerProposalValidationIssue[] };

export const fakeStarterCapabilityClassifierClient: StarterCapabilityClassifierClient =
  async (input) => {
    const result = await fakeStarterPlannerClient(input);
    if (result.kind !== "plan") {
      return result;
    }

    return {
      kind: "classification",
      classification: result.capabilityClassification,
    };
  };

export const fakeStarterPlannerClient: StarterPlannerClient = async (input) => {
  const prompt = normalizePrompt(input.prompt);
  if (
    input.availableTemplateIds.includes("pixi-catch-avoid-arcade") &&
    prompt.includes("rocket") &&
    prompt.includes("stars") &&
    prompt.includes("asteroids") &&
    /\bcatch(?:es|ing)?\b/.test(prompt) &&
    /\bdodg(?:e|es|ing)\b/.test(prompt)
  ) {
    const template = getStarterTemplateById("pixi-catch-avoid-arcade");
    if (!template) {
      return { kind: "decline", reason: "missing_template" };
    }

    const summary =
      "I can make this as a small arcade game where a rocket catches stars and dodges asteroids.";
    const capabilityClassification: StarterCapabilityClassification = {
      supportLevel: "supported_now",
      starterFamily: "collection-avoidance-arcade",
      requiredCapabilities: [
        "avoidance",
        "bounded-single-scene",
        "collection",
        "falling-objects",
        "top-down-movement",
      ],
      unsupportedCapabilities: [],
      recommendedTemplateId: template.id,
      normalizedStarterGoal: "Rocket catches stars and dodges asteroids.",
    };
    const plan: StarterPromptPlan = {
      promptId: "fake-planner-rocket-star-catch",
      sourcePrompt: input.prompt,
      ageBand: input.ageBand,
      supportLevel: "supported_now",
      safetyDisposition: "allowed",
      intentFrame: {
        ageBand: input.ageBand,
        primaryCategory: "arcade-action",
        secondaryFacets: [],
        theme: "rocket star catch",
        playerRole: "rocket",
        environment: "star field",
        mechanics: [...template.capabilityIds],
        objective: "Catch stars and dodge asteroids.",
        requestedAssets: ["rocket", "stars", "asteroids"],
        socialOrPersistenceRequests: [],
        safetyNotes: [],
        constraints: [
          "Create one small single-player catch-and-avoid arcade scene.",
          "Use an existing available starter template.",
        ],
        contradictions: [],
      },
      templateId: template.id,
      capabilityIds: [...template.capabilityIds],
      childFacingSummary: summary,
      deferredRequests: [],
      blockedReasons: [],
    };

    return {
      kind: "plan",
      childFacingSummary: summary,
      capabilityClassification,
      plan,
      proposal: {
        recommendedGameName: "Rocket Star Catch",
        customizations: {
          paletteThemeId: "space",
          entityLabels: {
            player: "Rocket",
            catchObject: "Stars",
            avoidObject: "Asteroids",
            scene: "Star Field",
          },
        },
      },
    };
  }

  if (
    !input.availableTemplateIds.includes("pixi-top-down-adventure") ||
    !prompt.includes("robot dog") ||
    !prompt.includes("lost socks") ||
    !prompt.includes("laundry castle")
  ) {
    return { kind: "decline", reason: "unsupported_fake_prompt" };
  }

  const template = getStarterTemplateById("pixi-top-down-adventure");
  if (!template) {
    return { kind: "decline", reason: "missing_template" };
  }

  const summary =
    "I can make this as a small top-down rescue adventure in a laundry castle.";
  const capabilityClassification: StarterCapabilityClassification = {
    supportLevel: "supported_now",
    starterFamily: "top-down-adventure",
    requiredCapabilities: [
      "basic-story-interaction",
      "bounded-single-scene",
      "collection",
      "container-rewards",
      "top-down-movement",
    ],
    unsupportedCapabilities: [],
    recommendedTemplateId: template.id,
    normalizedStarterGoal: "Robot dog rescues lost socks in a laundry castle.",
  };
  const plan: StarterPromptPlan = {
    promptId: "fake-planner-laundry-castle-rescue",
    sourcePrompt: input.prompt,
    ageBand: input.ageBand,
    supportLevel: "supported_now",
    safetyDisposition: "allowed",
    intentFrame: {
      ageBand: input.ageBand,
      primaryCategory: "story-adventure-rpg",
      secondaryFacets: [],
      theme: "laundry castle rescue",
      playerRole: "robot dog",
      environment: "laundry castle",
      mechanics: [...template.capabilityIds],
      objective: "Rescue the lost socks.",
      requestedAssets: ["lost socks", "laundry helper"],
      socialOrPersistenceRequests: [],
      safetyNotes: [],
      constraints: [
        "Create one small single-player top-down rescue adventure.",
        "Use an existing available starter template.",
      ],
      contradictions: [],
    },
    templateId: template.id,
    capabilityIds: [...template.capabilityIds],
    childFacingSummary: summary,
    deferredRequests: [],
    blockedReasons: [],
  };

  return {
    kind: "plan",
    childFacingSummary: summary,
    capabilityClassification,
    plan,
    proposal: {
      recommendedGameName: "Laundry Castle Rescue",
      customizations: {
        paletteThemeId: "laundry-castle",
        entityLabels: {
          player: "Robot Dog",
          helper: "Laundry Helper",
          questItem: "Lost Socks",
          scene: "Laundry Castle",
        },
      },
    },
  };
};

export const starterAnthropicCapabilityClassifierClient: StarterCapabilityClassifierClient =
  async (input) => {
    if (process.env.FMS_FAKE_STARTER_PLANNER === "1") {
      return fakeStarterCapabilityClassifierClient(input);
    }

    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) {
      throw new Error("ANTHROPIC_API_KEY is not configured.");
    }

    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: STARTER_PLANNER_MODEL,
        max_tokens: 600,
        system:
          "You are a kid-friendly starter game capability classification adapter. Classify the prompt into exactly one supported starter family using only the provided available_templates catalog. Return bounded structured capability data only. Never generate code, arbitrary game documents, custom mechanics, external URLs, purchases, accounts, or unsafe content.",
        messages: [
          {
            role: "user",
            content: JSON.stringify({
              prompt: input.prompt,
              age_band: input.ageBand,
              available_template_ids: input.availableTemplateIds,
              available_templates: starterPlannerTemplateContext(
                input.availableTemplateIds,
              ),
            }),
          },
        ],
        tools: [
          {
            name: STARTER_CLASSIFIER_TOOL_NAME,
            description:
              "Classify one starter prompt into a supported starter family and local capability set.",
            input_schema: STARTER_CAPABILITY_CLASSIFICATION_SCHEMA,
          },
        ],
        tool_choice: {
          type: "tool",
          name: STARTER_CLASSIFIER_TOOL_NAME,
        },
      }),
    });

    if (!response.ok) {
      throw new Error(`Anthropic request failed: ${response.status}`);
    }

    let body: unknown;
    try {
      body = await response.json();
    } catch {
      return { kind: "decline", reason: "invalid_classifier_output" };
    }

    if (!isRecord(body) || !Array.isArray(body.content)) {
      return { kind: "decline", reason: "invalid_classifier_output" };
    }

    const toolUses = body.content.filter(
      (item) =>
        isRecord(item) &&
        item.type === "tool_use" &&
        item.name === STARTER_CLASSIFIER_TOOL_NAME,
    );
    if (toolUses.length !== 1 || !isRecord(toolUses[0])) {
      return { kind: "decline", reason: "classifier_declined" };
    }

    return classificationFromToolInput(toolUses[0].input, input);
  };

export const starterAnthropicPlannerClient: StarterPlannerClient = async (
  input,
) => {
  if (process.env.FMS_FAKE_STARTER_PLANNER === "1") {
    return fakeStarterPlannerClient(input);
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new Error("ANTHROPIC_API_KEY is not configured.");
  }

  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: STARTER_PLANNER_MODEL,
      max_tokens: 1000,
      system:
        "You are a kid-friendly starter game planning adapter. Use the provided available_templates catalog to propose exactly one existing starter template and bounded customizations only. Never generate code, arbitrary game documents, custom mechanics, external URLs, purchases, accounts, or unsafe content. The prompt has already passed capability validation for the provided templates, so use the propose_starter_plan tool.",
      messages: [
        {
          role: "user",
          content: JSON.stringify({
            prompt: input.prompt,
            age_band: input.ageBand,
            available_template_ids: input.availableTemplateIds,
            available_templates: starterPlannerTemplateContext(
              input.availableTemplateIds,
            ),
          }),
        },
      ],
      tools: [
        {
          name: STARTER_PLANNER_TOOL_NAME,
          description:
            "Propose one validated starter template plus bounded name, palette, and entity-label customizations.",
          input_schema: STARTER_PLANNER_TOOL_SCHEMA,
        },
      ],
      tool_choice: { type: "tool", name: STARTER_PLANNER_TOOL_NAME },
    }),
  });

  if (!response.ok) {
    throw new Error(`Anthropic request failed: ${response.status}`);
  }

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    return invalidPlannerOutput("response_json", ["invalid_json"]);
  }

  if (isRecord(body) && body.stop_reason === "max_tokens") {
    return invalidPlannerOutput("max_tokens", ["max_tokens"]);
  }

  if (!isRecord(body) || !Array.isArray(body.content)) {
    return invalidPlannerOutput("response_shape", ["invalid_response_shape"]);
  }

  const toolUses = body.content.filter(
    (item) =>
      isRecord(item) &&
      item.type === "tool_use" &&
      item.name === STARTER_PLANNER_TOOL_NAME,
  );
  if (toolUses.length !== 1 || !isRecord(toolUses[0])) {
    return { kind: "decline", reason: "planner_declined" };
  }

  return resultFromToolInput(toolUses[0].input, input);
};

function classificationFromToolInput(
  input: unknown,
  request: {
    availableTemplateIds: string[];
  },
): StarterCapabilityClassifierResult {
  const validation = validateStarterCapabilityClassification(input);
  if (!validation.ok) {
    return { kind: "decline", reason: "invalid_classifier_output" };
  }

  const { classification } = validation;
  if (
    classification.recommendedTemplateId !== null &&
    !request.availableTemplateIds.includes(classification.recommendedTemplateId)
  ) {
    return { kind: "decline", reason: "invalid_classifier_output" };
  }

  return { kind: "classification", classification };
}

function starterPlannerTemplateContext(templateIds: string[]) {
  const requestedTemplateIds = new Set(templateIds);
  return STARTER_TEMPLATE_CATALOG.filter(
    (template) =>
      template.availability === "available" &&
      requestedTemplateIds.has(template.id),
  ).map((template) => ({
    id: template.id,
    name: template.name,
    category_ids: [...template.categoryIds],
    capability_ids: [...template.capabilityIds],
    summary: template.summaryPattern,
    constraints: [...template.constraints],
  }));
}

export function validateStarterPlannerProposal(
  value: unknown,
): StarterPlannerProposalValidationResult {
  const issues: StarterPlannerProposalValidationIssue[] = [];
  if (!isRecord(value)) {
    return {
      ok: false,
      issues: [{ path: "proposal", message: "Proposal must be an object." }],
    };
  }

  for (const key of Object.keys(value)) {
    if (key !== "recommendedGameName" && key !== "customizations") {
      issues.push({
        path: key,
        message: "Planner proposals must not contain extra fields.",
      });
    }
  }

  const recommendedGameName = readBoundedString(
    value.recommendedGameName,
    "recommendedGameName",
    MAX_RECOMMENDED_GAME_NAME_LENGTH,
    issues,
  );
  const customizationsValue = value.customizations;
  if (!isRecord(customizationsValue)) {
    issues.push({
      path: "customizations",
      message: "Customizations must be an object.",
    });
  }

  const customizations: StarterPlanCustomizations = {};
  if (isRecord(customizationsValue)) {
    for (const key of Object.keys(customizationsValue)) {
      if (key !== "paletteThemeId" && key !== "entityLabels") {
        issues.push({
          path: `customizations.${key}`,
          message: "Customizations must not contain extra fields.",
        });
      }
    }

    if (customizationsValue.paletteThemeId !== undefined) {
      if (
        includesString(
          STARTER_PLAN_PALETTE_THEME_IDS,
          customizationsValue.paletteThemeId,
        )
      ) {
        customizations.paletteThemeId = customizationsValue.paletteThemeId;
      } else {
        issues.push({
          path: "customizations.paletteThemeId",
          message: "Unsupported palette theme.",
        });
      }
    }

    const labels = validateEntityLabels(
      customizationsValue.entityLabels,
      issues,
    );
    if (labels) {
      customizations.entityLabels = labels;
    }
  }

  if (issues.length > 0 || recommendedGameName === null) {
    return { ok: false, issues };
  }

  return {
    ok: true,
    proposal: { recommendedGameName, customizations },
    issues: [],
  };
}

function resultFromToolInput(
  input: unknown,
  request: {
    prompt: string;
    ageBand: StarterPromptAgeBand;
    availableTemplateIds: string[];
  },
): StarterPlannerResult {
  if (!isRecord(input)) {
    return invalidPlannerOutput("tool_payload", ["invalid_tool_payload"]);
  }

  const planValidation = validateStarterPromptPlan(
    input.plan as StarterPromptPlan,
  );
  const capabilityValidation = validateStarterCapabilityClassification(
    input.capabilityClassification,
  );
  const proposalValidation = validateStarterPlannerProposal(input.proposal);
  const childFacingSummary =
    typeof input.childFacingSummary === "string"
      ? input.childFacingSummary.trim()
      : "";

  if (!planValidation.ok) {
    return invalidPlannerOutput(
      "plan_contract",
      planValidation.issues.map((issue) => issue.code),
      planValidation.issues.map((issue) => issue.path),
    );
  }
  if (!capabilityValidation.ok) {
    return invalidPlannerOutput(
      "classification_contract",
      capabilityValidation.issues.map((issue) => issue.code),
      capabilityValidation.issues.map((issue) => issue.path),
    );
  }
  if (!proposalValidation.ok) {
    return invalidPlannerOutput(
      "proposal_contract",
      ["invalid_proposal"],
      proposalValidation.issues.map((issue) => issue.path),
    );
  }

  const plan = planValidation.plan;
  const capabilityClassification = capabilityValidation.classification;

  const crossFieldPaths: string[] = [];
  if (plan.sourcePrompt !== request.prompt) {
    crossFieldPaths.push("plan.sourcePrompt");
  }
  if (plan.ageBand !== request.ageBand) {
    crossFieldPaths.push("plan.ageBand");
  }
  if (!request.availableTemplateIds.includes(plan.templateId)) {
    crossFieldPaths.push("plan.templateId");
  }
  if (capabilityClassification.supportLevel !== plan.supportLevel) {
    crossFieldPaths.push("capabilityClassification.supportLevel");
  }
  if (capabilityClassification.recommendedTemplateId !== plan.templateId) {
    crossFieldPaths.push("capabilityClassification.recommendedTemplateId");
  }
  if (crossFieldPaths.length > 0) {
    return invalidPlannerOutput("cross_field", ["mismatch"], crossFieldPaths);
  }

  const boundedPaths = starterPlanBoundedIssuePaths(plan);
  if (
    childFacingSummary.length < 1 ||
    childFacingSummary.length > MAX_SUMMARY_LENGTH
  ) {
    boundedPaths.unshift("childFacingSummary");
  }
  if (boundedPaths.length > 0 || !hasBoundedStarterPlanFields(plan)) {
    return invalidPlannerOutput("bounds", ["out_of_bounds"], boundedPaths);
  }

  return {
    kind: "plan",
    plan,
    capabilityClassification,
    childFacingSummary,
    proposal: proposalValidation.proposal,
  };
}

function invalidPlannerOutput(
  stage: StarterPlannerInvalidOutputStage,
  codes: string[] = [],
  paths: string[] = [],
): StarterPlannerResult {
  return {
    kind: "decline",
    reason: "invalid_planner_output",
    diagnostic: {
      stage,
      codes: boundedDiagnosticCodes(codes),
      paths: boundedDiagnosticPaths(paths),
    },
  };
}

function boundedDiagnosticCodes(codes: string[]): string[] {
  return [
    ...new Set(
      codes.map((code) =>
        STARTER_PLANNER_DIAGNOSTIC_CODES.has(code) ? code : "$unknown",
      ),
    ),
  ].slice(0, MAX_DIAGNOSTIC_ITEMS);
}

function boundedDiagnosticPaths(paths: string[]): string[] {
  return [
    ...new Set(
      paths.map((path) =>
        path
          .split(".")
          .slice(0, MAX_DIAGNOSTIC_ITEMS)
          .map((segment) => {
            if (/^\d+$/.test(segment)) return "$index";
            return STARTER_PLANNER_DIAGNOSTIC_PATH_SEGMENTS.has(segment)
              ? segment
              : "$unknown";
          })
          .join("."),
      ),
    ),
  ].slice(0, MAX_DIAGNOSTIC_ITEMS);
}

function hasBoundedStarterPlanFields(plan: StarterPromptPlan): boolean {
  return starterPlanBoundedIssuePaths(plan).length === 0;
}

function starterPlanBoundedIssuePaths(plan: StarterPromptPlan): string[] {
  const frame = plan.intentFrame;
  const paths: string[] = [];
  const check = (valid: boolean, path: string) => {
    if (!valid) paths.push(path);
  };

  check(plan.supportLevel === "supported_now", "plan.supportLevel");
  check(plan.safetyDisposition === "allowed", "plan.safetyDisposition");
  check(isBoundedString(plan.promptId, 1, 80), "plan.promptId");
  check(isBoundedString(plan.sourcePrompt, 1, 500), "plan.sourcePrompt");
  check(isBoundedString(plan.templateId, 1, 80), "plan.templateId");
  check(
    isBoundedString(plan.childFacingSummary, 1, MAX_SUMMARY_LENGTH),
    "plan.childFacingSummary",
  );
  check(
    isBoundedStringArray(plan.capabilityIds, 1, 16, 80),
    "plan.capabilityIds",
  );
  check(
    isBoundedStringArray(plan.deferredRequests, 0, 4, 120),
    "plan.deferredRequests",
  );
  check(
    isBoundedStringArray(plan.blockedReasons, 0, 4, 120),
    "plan.blockedReasons",
  );
  check(isBoundedString(frame.theme, 1, 80), "plan.intentFrame.theme");
  check(
    isBoundedString(frame.playerRole, 1, 60),
    "plan.intentFrame.playerRole",
  );
  check(
    isBoundedString(frame.environment, 1, 80),
    "plan.intentFrame.environment",
  );
  check(isBoundedString(frame.objective, 1, 140), "plan.intentFrame.objective");
  check(
    isBoundedStringArray(frame.secondaryFacets, 0, 4, 80),
    "plan.intentFrame.secondaryFacets",
  );
  check(
    isBoundedStringArray(frame.mechanics, 0, 12, 80),
    "plan.intentFrame.mechanics",
  );
  check(
    isBoundedStringArray(frame.requestedAssets, 0, 8, 60),
    "plan.intentFrame.requestedAssets",
  );
  check(
    isBoundedStringArray(frame.socialOrPersistenceRequests, 0, 4, 80),
    "plan.intentFrame.socialOrPersistenceRequests",
  );
  check(
    isBoundedStringArray(frame.safetyNotes, 0, 4, 120),
    "plan.intentFrame.safetyNotes",
  );
  check(
    isBoundedStringArray(frame.constraints, 1, 8, 140),
    "plan.intentFrame.constraints",
  );
  check(
    isBoundedStringArray(frame.contradictions, 0, 4, 120),
    "plan.intentFrame.contradictions",
  );

  return paths;
}

function validateEntityLabels(
  value: unknown,
  issues: StarterPlannerProposalValidationIssue[],
): StarterPlanCustomizations["entityLabels"] | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (!isRecord(value)) {
    issues.push({
      path: "customizations.entityLabels",
      message: "Entity labels must be an object.",
    });
    return undefined;
  }

  const labels: StarterPlanCustomizations["entityLabels"] = {};
  for (const [key, rawLabel] of Object.entries(value)) {
    if (!includesString(STARTER_PLAN_ENTITY_LABEL_SLOTS, key)) {
      issues.push({
        path: `customizations.entityLabels.${key}`,
        message: "Unsupported entity-label slot.",
      });
      continue;
    }

    const label = readBoundedString(
      rawLabel,
      `customizations.entityLabels.${key}`,
      MAX_ENTITY_LABEL_LENGTH,
      issues,
    );
    if (label !== null) {
      labels[key] = label;
    }
  }

  return Object.keys(labels).length > 0 ? labels : undefined;
}

function readBoundedString(
  value: unknown,
  path: string,
  maxLength: number,
  issues: StarterPlannerProposalValidationIssue[],
): string | null {
  if (typeof value !== "string") {
    issues.push({ path, message: "Expected a string." });
    return null;
  }
  const trimmed = value.trim().replace(/\s+/g, " ");
  if (trimmed.length < 1 || trimmed.length > maxLength) {
    issues.push({
      path,
      message: `Expected a string between 1 and ${maxLength} characters.`,
    });
    return null;
  }

  return trimmed;
}

function isBoundedString(
  value: unknown,
  minLength: number,
  maxLength: number,
): value is string {
  if (typeof value !== "string") {
    return false;
  }

  return value.trim().length >= minLength && value.length <= maxLength;
}

function isBoundedStringArray(
  value: unknown,
  minItems: number,
  maxItems: number,
  maxLength: number,
): value is string[] {
  return (
    Array.isArray(value) &&
    value.length >= minItems &&
    value.length <= maxItems &&
    value.every((item) => isBoundedString(item, 1, maxLength))
  );
}

function normalizePrompt(prompt: string): string {
  return prompt.trim().replace(/\s+/g, " ").toLowerCase();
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
