import { validateStarterPromptPlan } from "./plannerContract";
import {
  STARTER_CAPABILITY_CLASSIFIER_CAPABILITY_IDS,
  STARTER_CAPABILITY_CLASSIFIER_FAMILY_IDS,
  getStarterCapabilityMatrixEntryByTemplateId,
  starterPrimaryCategoryForCapabilityFamily,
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
  STARTER_PROMPT_SUPPORT_LEVELS,
  type StarterPlanCustomizations,
  type StarterPlannerProposal,
  type StarterPromptAgeBand,
  type StarterPromptCategoryId,
  type StarterPromptPlan,
} from "./types";

export const STARTER_PLANNER_MODEL = "claude-sonnet-4-6";
const DODGE_COLLECT_CHILD_FACING_SUMMARY =
  "I can make a small collection-and-avoidance arcade game.";
const DODGE_COLLECT_SERVER_INTERPRETATION = {
  theme: "collection-and-avoidance arcade",
  playerRole: "player",
  objective: "Collect treasures while avoiding hazards.",
  requestedAssets: ["treasures", "hazards"],
} as const;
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
  "invalid_interpretation",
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
  "interpretation",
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

const STARTER_PLANNER_INTERPRETATION_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: [
    "theme",
    "playerRole",
    "objective",
    "requestedAssets",
  ],
  properties: {
    theme: { type: "string", minLength: 1, maxLength: 80 },
    playerRole: { type: "string", minLength: 1, maxLength: 60 },
    objective: { type: "string", minLength: 1, maxLength: 140 },
    requestedAssets: {
      type: "array",
      minItems: 1,
      maxItems: 8,
      items: { type: "string", minLength: 1, maxLength: 60 },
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
  required: ["interpretation", "childFacingSummary", "proposal"],
  properties: {
    interpretation: STARTER_PLANNER_INTERPRETATION_SCHEMA,
    childFacingSummary: {
      type: "string",
      minLength: 1,
      maxLength: MAX_SUMMARY_LENGTH,
    },
    proposal: STARTER_PLANNER_PROPOSAL_SCHEMA,
  },
} as const;

function starterPlannerToolSchemaFor(templateId: string) {
  if (templateId !== "pixi-dodge-collect-arcade") {
    return STARTER_PLANNER_TOOL_SCHEMA;
  }

  return {
    ...STARTER_PLANNER_TOOL_SCHEMA,
    properties: {
      ...STARTER_PLANNER_TOOL_SCHEMA.properties,
      interpretation: {
        type: "object",
        additionalProperties: false,
        required: ["theme", "playerRole", "objective", "requestedAssets"],
        properties: {
          theme: { enum: ["collection-and-avoidance arcade"] },
          playerRole: { enum: ["player"] },
          objective: { enum: ["Collect treasures while avoiding hazards."] },
          requestedAssets: { enum: [["treasures", "hazards"]] },
        },
      },
      childFacingSummary: {
        enum: [DODGE_COLLECT_CHILD_FACING_SUMMARY],
      },
    },
  } as const;
}

export type StarterPlannerResult =
  | {
      kind: "plan";
      plan: StarterPromptPlan;
      capabilityClassification: StarterCapabilityClassification;
      childFacingSummary: string;
      modelChildFacingSummary?: string;
      modelInterpretation?: StarterPlannerInterpretation;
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
  | "interpretation_contract"
  | "proposal_contract"
  | "cross_field"
  | "bounds";

export type StarterPlannerInvalidOutputDiagnostic = {
  stage: StarterPlannerInvalidOutputStage;
  codes: string[];
  paths: string[];
};

export type StarterClassifierInvalidOutputDiagnostic = {
  stage:
    | "response_json"
    | "response_shape"
    | "tool_payload"
    | "classification_contract";
  codes: string[];
  paths: string[];
};

export type StarterPlannerInterpretation = {
  theme: string;
  playerRole: string;
  objective: string;
  requestedAssets: string[];
};

export type StarterCapabilityClassifierResult =
  | {
      kind: "classification";
      classification: StarterCapabilityClassification;
    }
  | {
      kind: "decline";
      reason: string;
      diagnostic?: StarterClassifierInvalidOutputDiagnostic;
    };

export type StarterCapabilityClassifierInput = {
  prompt: string;
  ageBand: StarterPromptAgeBand;
  availableTemplateIds: string[];
  repairGuidance?: StarterClassifierInvalidOutputDiagnostic;
};

export type StarterCapabilityClassifierClient = (
  input: StarterCapabilityClassifierInput,
) => Promise<StarterCapabilityClassifierResult>;

export type StarterPlannerClientInput = {
  prompt: string;
  ageBand: StarterPromptAgeBand;
  classification: StarterCapabilityClassification;
  repairGuidance?: StarterPlannerInvalidOutputDiagnostic;
};

export type StarterPlannerClient = (
  input: StarterPlannerClientInput,
) => Promise<StarterPlannerResult>;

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
      return { kind: "decline", reason: result.reason };
    }

    return {
      kind: "classification",
      classification: result.capabilityClassification,
    };
  };

export const fakeStarterPlannerClient = async (
  input: StarterPlannerClientInput | StarterCapabilityClassifierInput,
): Promise<StarterPlannerResult> => {
  const prompt = normalizePrompt(input.prompt);
  const availableTemplateIds =
    "classification" in input
      ? input.classification.recommendedTemplateId === null
        ? []
        : [input.classification.recommendedTemplateId]
      : input.availableTemplateIds;
  if (
    availableTemplateIds.includes("pixi-catch-avoid-arcade") &&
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
        environment: template.environment,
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

    const authoritativeClassification =
      "classification" in input
        ? input.classification
        : capabilityClassification;

    return {
      kind: "plan",
      childFacingSummary: summary,
      capabilityClassification: authoritativeClassification,
      plan: buildServerOwnedStarterPlan(
        {
          prompt: input.prompt,
          ageBand: input.ageBand,
          classification: authoritativeClassification,
        },
        {
          theme: plan.intentFrame.theme,
          playerRole: plan.intentFrame.playerRole,
          objective: plan.intentFrame.objective,
          requestedAssets: plan.intentFrame.requestedAssets,
        },
        summary,
      ),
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
    !availableTemplateIds.includes("pixi-top-down-adventure") ||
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
      environment: template.environment,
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

  const authoritativeClassification =
    "classification" in input ? input.classification : capabilityClassification;

  return {
    kind: "plan",
    childFacingSummary: summary,
    capabilityClassification: authoritativeClassification,
    plan: buildServerOwnedStarterPlan(
      {
        prompt: input.prompt,
        ageBand: input.ageBand,
        classification: authoritativeClassification,
      },
      {
        theme: plan.intentFrame.theme,
        playerRole: plan.intentFrame.playerRole,
        objective: plan.intentFrame.objective,
        requestedAssets: plan.intentFrame.requestedAssets,
      },
      summary,
    ),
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
        temperature: 0,
        system:
          "You are a kid-friendly starter game capability classification adapter. Classify the prompt into exactly one supported starter family using only the provided available_templates catalog and available_starter_families capability rules. Ordinary hazards use avoidance; patrol-hazards is reserved for the maze patrol family. Return bounded structured capability data only. Never generate code, arbitrary game documents, custom mechanics, external URLs, purchases, accounts, or unsafe content.",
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
              available_starter_families: starterClassifierFamilyContext(
                input.availableTemplateIds,
              ),
              ...(input.repairGuidance
                ? {
                    repair_guidance: {
                      stage: input.repairGuidance.stage,
                      codes: boundedDiagnosticCodes(
                        input.repairGuidance.codes,
                      ),
                      paths: boundedDiagnosticPaths(
                        input.repairGuidance.paths,
                      ),
                    },
                  }
                : {}),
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
      return invalidClassifierOutput("response_json", ["invalid_json"]);
    }

    if (!isRecord(body) || !Array.isArray(body.content)) {
      return invalidClassifierOutput("response_shape", [
        "invalid_response_shape",
      ]);
    }

    const allToolUses = body.content.filter(
      (item) => isRecord(item) && item.type === "tool_use",
    );
    const toolUses = allToolUses.filter(
      (item) =>
        isRecord(item) &&
        item.name === STARTER_CLASSIFIER_TOOL_NAME,
    );
    const isTextOnlyDecline =
      body.content.length > 0 &&
      body.content.every(
        (item) =>
          isRecord(item) &&
          item.type === "text" &&
          typeof item.text === "string" &&
          item.text.trim().length > 0,
      );
    if (allToolUses.length === 0 && isTextOnlyDecline) {
      return { kind: "decline", reason: "classifier_declined" };
    }
    if (
      allToolUses.length !== 1 ||
      toolUses.length !== 1 ||
      !isRecord(toolUses[0])
    ) {
      return invalidClassifierOutput(
        "response_shape",
        ["invalid_response_shape"],
        ["classification"],
      );
    }

    if (!isRecord(toolUses[0].input)) {
      return invalidClassifierOutput(
        "tool_payload",
        ["invalid_tool_payload"],
        ["classification"],
      );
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

  const classificationValidation = validateStarterCapabilityClassification(
    input.classification,
  );
  if (!classificationValidation.ok) {
    return invalidPlannerOutput(
      "classification_contract",
      classificationValidation.issues.map((issue) => issue.code),
      classificationValidation.issues.map((issue) => issue.path),
    );
  }
  const classification = classificationValidation.classification;
  if (
    classification.supportLevel !== "supported_now" ||
    classification.recommendedTemplateId === null
  ) {
    return invalidPlannerOutput(
      "classification_contract",
      ["missing_recommended_template"],
      ["recommendedTemplateId"],
    );
  }
  const template = getStarterTemplateById(classification.recommendedTemplateId);
  if (!template || template.availability !== "available") {
    return invalidPlannerOutput(
      "classification_contract",
      ["invalid_recommended_template"],
      ["recommendedTemplateId"],
    );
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
      max_tokens: 700,
      temperature: 0,
      system:
        'You are a kid-friendly starter game interpretation adapter. The server has already selected and validated the provided starter template. Return only bounded descriptive interpretation fields and customizations for that template. Do not repeat unsupported movement promises from the raw prompt; avoid drive, race, fly, swim, jump, hop, or drift in output and describe only the selected template\'s bounded goal. For pixi-dodge-collect-arcade, set childFacingSummary exactly to "I can make a small collection-and-avoidance arcade game." Never generate code, a complete game plan, capabilities, constraints, arbitrary game documents, custom mechanics, external URLs, purchases, accounts, or unsafe content. Use the propose_starter_plan tool.',
      messages: [
        {
          role: "user",
          content: JSON.stringify({
            prompt: input.prompt,
            age_band: input.ageBand,
            capability_classification: classification,
            selected_template: starterPlannerTemplateContext([template.id])[0],
            ...(input.repairGuidance
              ? {
                  repair_guidance: {
                    stage: input.repairGuidance.stage,
                    codes: boundedDiagnosticCodes(input.repairGuidance.codes),
                    paths: boundedDiagnosticPaths(input.repairGuidance.paths),
                  },
                }
              : {}),
          }),
        },
      ],
      tools: [
        {
          name: STARTER_PLANNER_TOOL_NAME,
          description:
            "Interpret and customize the selected starter template with bounded descriptive fields, name, palette, and entity labels.",
          input_schema: starterPlannerToolSchemaFor(template.id),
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

  return resultFromToolInput(toolUses[0].input, {
    prompt: input.prompt,
    ageBand: input.ageBand,
    classification,
  });
};

function classificationFromToolInput(
  input: unknown,
  request: {
    availableTemplateIds: string[];
  },
): StarterCapabilityClassifierResult {
  const validation = validateStarterCapabilityClassification(input);
  if (!validation.ok) {
    return invalidClassifierOutput(
      "classification_contract",
      validation.issues.map((issue) => issue.code),
      validation.issues.map((issue) => issue.path),
    );
  }

  const { classification } = validation;
  if (
    classification.recommendedTemplateId !== null &&
    !request.availableTemplateIds.includes(classification.recommendedTemplateId)
  ) {
    return invalidClassifierOutput(
      "classification_contract",
      ["invalid_recommended_template"],
      ["recommendedTemplateId"],
    );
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

function starterClassifierFamilyContext(templateIds: string[]) {
  return starterPlannerTemplateContext(templateIds).map((template) => {
    const matrixEntry = getStarterCapabilityMatrixEntryByTemplateId(
      template.id,
    );
    if (!matrixEntry) {
      throw new Error(
        `Available starter template is missing capability-family context: ${template.id}`,
      );
    }

    return {
      starter_family: matrixEntry.starterFamily,
      template_id: matrixEntry.templateId,
      primary_category: starterPrimaryCategoryForCapabilityFamily(
        matrixEntry.starterFamily,
      ),
      name: template.name,
      summary: template.summary,
      constraints: [...template.constraints],
      supported_capabilities: [...matrixEntry.supportedCapabilities],
    };
  });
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
  request: StarterPlannerClientInput,
): StarterPlannerResult {
  if (!isRecord(input)) {
    return invalidPlannerOutput("tool_payload", ["invalid_tool_payload"]);
  }

  const interpretationValidation = validateStarterPlannerInterpretation(
    input.interpretation,
  );
  const proposalValidation = validateStarterPlannerProposal(input.proposal);
  const modelChildFacingSummary =
    typeof input.childFacingSummary === "string"
      ? normalizeWhitespace(input.childFacingSummary)
      : "";

  if (!interpretationValidation.ok) {
    return invalidPlannerOutput(
      "interpretation_contract",
      ["invalid_interpretation"],
      interpretationValidation.issues.map((issue) => issue.path),
    );
  }
  if (!proposalValidation.ok) {
    return invalidPlannerOutput(
      "proposal_contract",
      ["invalid_proposal"],
      proposalValidation.issues.map((issue) => issue.path),
    );
  }
  if (
    modelChildFacingSummary.length < 1 ||
    modelChildFacingSummary.length > MAX_SUMMARY_LENGTH
  ) {
    return invalidPlannerOutput(
      "bounds",
      ["out_of_bounds"],
      ["childFacingSummary"],
    );
  }

  const childFacingSummary =
    request.classification.recommendedTemplateId ===
    "pixi-dodge-collect-arcade"
      ? DODGE_COLLECT_CHILD_FACING_SUMMARY
      : modelChildFacingSummary;

  const usesServerOwnedDodgeCollectFields =
    request.classification.recommendedTemplateId ===
    "pixi-dodge-collect-arcade";
  const interpretation = usesServerOwnedDodgeCollectFields
    ? {
        ...DODGE_COLLECT_SERVER_INTERPRETATION,
        requestedAssets: [...DODGE_COLLECT_SERVER_INTERPRETATION.requestedAssets],
      }
    : interpretationValidation.interpretation;
  const plan = buildServerOwnedStarterPlan(request, interpretation, childFacingSummary);
  const planValidation = validateStarterPromptPlan(plan);
  if (!planValidation.ok) {
    return invalidPlannerOutput(
      "plan_contract",
      planValidation.issues.map((issue) => issue.code),
      planValidation.issues.map((issue) => issue.path),
    );
  }

  return {
    kind: "plan",
    plan: planValidation.plan,
    capabilityClassification: request.classification,
    childFacingSummary,
    ...(childFacingSummary !== modelChildFacingSummary
      ? { modelChildFacingSummary }
      : {}),
    ...(usesServerOwnedDodgeCollectFields
      ? { modelInterpretation: interpretationValidation.interpretation }
      : {}),
    proposal: proposalValidation.proposal,
  };
}

type StarterPlannerInterpretationValidationResult =
  | { ok: true; interpretation: StarterPlannerInterpretation; issues: [] }
  | { ok: false; issues: StarterPlannerProposalValidationIssue[] };

function validateStarterPlannerInterpretation(
  value: unknown,
): StarterPlannerInterpretationValidationResult {
  const issues: StarterPlannerProposalValidationIssue[] = [];
  if (!isRecord(value)) {
    return {
      ok: false,
      issues: [
        {
          path: "interpretation",
          message: "Interpretation must be an object.",
        },
      ],
    };
  }

  const allowedFields = new Set([
    "theme",
    "playerRole",
    "objective",
    "requestedAssets",
  ]);
  for (const key of Object.keys(value)) {
    if (!allowedFields.has(key)) {
      issues.push({
        path: `interpretation.${key}`,
        message: "Interpretations must not contain extra fields.",
      });
    }
  }

  const theme = readBoundedString(
    value.theme,
    "interpretation.theme",
    80,
    issues,
  );
  const playerRole = readBoundedString(
    value.playerRole,
    "interpretation.playerRole",
    60,
    issues,
  );
  const objective = readBoundedString(
    value.objective,
    "interpretation.objective",
    140,
    issues,
  );
  const requestedAssets: string[] = [];
  if (!Array.isArray(value.requestedAssets)) {
    issues.push({
      path: "interpretation.requestedAssets",
      message: "Requested assets must be an array.",
    });
  } else {
    if (value.requestedAssets.length < 1 || value.requestedAssets.length > 8) {
      issues.push({
        path: "interpretation.requestedAssets",
        message: "Requested assets must contain between one and eight items.",
      });
    }
    value.requestedAssets.forEach((asset, index) => {
      const normalizedAsset = readBoundedString(
        asset,
        `interpretation.requestedAssets.${index}`,
        60,
        issues,
      );
      if (normalizedAsset !== null) requestedAssets.push(normalizedAsset);
    });
  }

  if (
    issues.length > 0 ||
    theme === null ||
    playerRole === null ||
    objective === null
  ) {
    return { ok: false, issues };
  }

  return {
    ok: true,
    interpretation: {
      theme,
      playerRole,
      objective,
      requestedAssets,
    },
    issues: [],
  };
}

function buildServerOwnedStarterPlan(
  request: StarterPlannerClientInput,
  interpretation: StarterPlannerInterpretation,
  childFacingSummary: string,
): StarterPromptPlan {
  const templateId = request.classification.recommendedTemplateId;
  const template = templateId ? getStarterTemplateById(templateId) : undefined;
  const primaryCategory = starterPrimaryCategoryForCapabilityFamily(
    request.classification.starterFamily,
  );
  if (
    !template ||
    template.availability !== "available" ||
    !(template.categoryIds as readonly StarterPromptCategoryId[]).includes(
      primaryCategory,
    )
  ) {
    throw new Error("Validated starter classification must select a template.");
  }

  return {
    promptId: `ai-planner-${template.id}`,
    sourcePrompt: request.prompt,
    ageBand: request.ageBand,
    supportLevel: request.classification.supportLevel,
    safetyDisposition: "allowed",
    intentFrame: {
      ageBand: request.ageBand,
      primaryCategory,
      secondaryFacets: template.categoryIds.filter(
        (category) => category !== primaryCategory,
      ),
      theme: interpretation.theme,
      playerRole: interpretation.playerRole,
      environment: template.environment,
      mechanics: [...template.capabilityIds],
      objective: interpretation.objective,
      requestedAssets: [...interpretation.requestedAssets],
      socialOrPersistenceRequests: [],
      safetyNotes: [],
      constraints: [...template.constraints],
      contradictions: [],
    },
    templateId: template.id,
    capabilityIds: [...template.capabilityIds],
    childFacingSummary,
    deferredRequests: [],
    blockedReasons: [],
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

function invalidClassifierOutput(
  stage: StarterClassifierInvalidOutputDiagnostic["stage"],
  codes: string[] = [],
  paths: string[] = [],
): StarterCapabilityClassifierResult {
  return {
    kind: "decline",
    reason: "invalid_classifier_output",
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

function normalizeWhitespace(value: string): string {
  return value.trim().replace(/\s+/g, " ");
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
