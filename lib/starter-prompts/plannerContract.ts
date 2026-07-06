import {
  getCapabilityById,
  isCapabilitySupportedNow,
} from "./capabilityRegistry";
import { getStarterTemplateById } from "./templateCatalog";
import {
  STARTER_PROMPT_AGE_BANDS,
  STARTER_PROMPT_CATEGORY_IDS,
  STARTER_PROMPT_SAFETY_DISPOSITIONS,
  STARTER_PROMPT_SUPPORT_LEVELS,
  type StarterPromptFixture,
  type StarterPromptPlan,
} from "./types";

export type StarterPromptPlanIssueCode =
  | "arbitrary-code-operation"
  | "blocked-plan-has-template"
  | "blocked-plan-needs-reason"
  | "invalid-age-band"
  | "invalid-category"
  | "invalid-plan-shape"
  | "missing-capability"
  | "missing-template"
  | "private-preview-asset"
  | "template-capability-mismatch"
  | "unsafe-unblocked-content"
  | "unavailable-template-for-supported-now"
  | "unsupported-safety-disposition"
  | "unsupported-supported-now-capability"
  | "unsupported-support-level";

export type StarterPromptPlanValidationIssue = {
  code: StarterPromptPlanIssueCode;
  path: string;
  message: string;
};

export type StarterPromptPlanValidationResult =
  | {
      ok: true;
      plan: StarterPromptPlan;
      issues: [];
    }
  | {
      ok: false;
      issues: StarterPromptPlanValidationIssue[];
    };

const NO_TEMPLATE_ID = "no-template";

const STARTER_PROMPT_PLAN_KEYS = new Set([
  "ageBand",
  "blockedReasons",
  "capabilityIds",
  "childFacingSummary",
  "deferredRequests",
  "intentFrame",
  "promptId",
  "safetyDisposition",
  "sourcePrompt",
  "supportLevel",
  "templateId",
]);

const STARTER_PROMPT_INTENT_FRAME_KEYS = new Set([
  "ageBand",
  "constraints",
  "contradictions",
  "environment",
  "mechanics",
  "objective",
  "playerRole",
  "primaryCategory",
  "requestedAssets",
  "safetyNotes",
  "secondaryFacets",
  "socialOrPersistenceRequests",
  "theme",
]);

const STARTER_PROMPT_PLAN_STRING_FIELDS = [
  "ageBand",
  "childFacingSummary",
  "promptId",
  "safetyDisposition",
  "sourcePrompt",
  "supportLevel",
  "templateId",
] as const;

const STARTER_PROMPT_INTENT_FRAME_STRING_FIELDS = [
  "ageBand",
  "environment",
  "objective",
  "playerRole",
  "primaryCategory",
  "theme",
] as const;

export function buildFixtureStarterPromptPlan(
  fixture: StarterPromptFixture,
): StarterPromptPlan {
  const needsPolicy =
    fixture.expectedSafetyDisposition === "requires_parent_or_policy_design";
  const isBlocked = fixture.expectedSupportLevel === "blocked_for_safety";
  const isDeferred = fixture.expectedSupportLevel !== "supported_now";

  return {
    promptId: fixture.promptId,
    sourcePrompt: fixture.prompt,
    ageBand: fixture.ageBand,
    supportLevel: fixture.expectedSupportLevel,
    safetyDisposition: fixture.expectedSafetyDisposition,
    intentFrame: {
      ageBand: fixture.ageBand,
      primaryCategory: fixture.expectedCategory,
      secondaryFacets: [],
      theme: fixture.expectedCategory,
      playerRole: "player",
      environment: "starter scene",
      mechanics: [...fixture.expectedCapabilityIds],
      objective: fixture.notes,
      requestedAssets: [],
      socialOrPersistenceRequests: needsPolicy ? [fixture.prompt] : [],
      safetyNotes:
        fixture.expectedSafetyDisposition === "allowed" ? [] : [fixture.notes],
      constraints: [fixture.notes],
      contradictions: [],
    },
    templateId: fixture.expectedTemplateId,
    capabilityIds: [...fixture.expectedCapabilityIds],
    childFacingSummary: fixture.notes,
    deferredRequests: isDeferred ? [fixture.notes] : [],
    blockedReasons: isBlocked ? [fixture.notes] : [],
  };
}

export function validateStarterPromptPlan(
  plan: StarterPromptPlan,
): StarterPromptPlanValidationResult {
  const issues: StarterPromptPlanValidationIssue[] = [];
  const rawPlan = plan as unknown;
  if (!isRecord(rawPlan)) {
    return {
      ok: false,
      issues: [
        {
          code: "invalid-plan-shape",
          path: "plan",
          message: "Planner output must be an object.",
        },
      ],
    };
  }

  const planRecord = rawPlan;
  const intentFrame = planRecord.intentFrame;
  const intentFrameRecord = isRecord(intentFrame) ? intentFrame : null;

  for (const key of Object.keys(planRecord)) {
    if (!STARTER_PROMPT_PLAN_KEYS.has(key)) {
      pushIssue(issues, {
        code: "arbitrary-code-operation",
        path: key,
        message:
          "Planner outputs must not contain fields outside the starter plan schema.",
      });
    }
  }

  if (intentFrameRecord === null) {
    pushIssue(issues, {
      code: "invalid-plan-shape",
      path: "intentFrame",
      message: "Planner outputs must include an intent frame object.",
    });
  } else {
    for (const key of Object.keys(intentFrameRecord)) {
      if (!STARTER_PROMPT_INTENT_FRAME_KEYS.has(key)) {
        pushIssue(issues, {
          code: "arbitrary-code-operation",
          path: `intentFrame.${key}`,
          message:
            "Intent frames must not contain fields outside the starter intent schema.",
        });
      }
    }
  }

  for (const field of STARTER_PROMPT_PLAN_STRING_FIELDS) {
    validateStringField(planRecord[field], field, issues);
  }

  if (intentFrameRecord !== null) {
    for (const field of STARTER_PROMPT_INTENT_FRAME_STRING_FIELDS) {
      validateStringField(
        intentFrameRecord[field],
        `intentFrame.${field}`,
        issues,
      );
    }
  }

  if (!Array.isArray(planRecord.capabilityIds)) {
    pushIssue(issues, {
      code: "invalid-plan-shape",
      path: "capabilityIds",
      message: "Planner capability IDs must be an array.",
    });
  }

  if (!Array.isArray(planRecord.deferredRequests)) {
    pushIssue(issues, {
      code: "invalid-plan-shape",
      path: "deferredRequests",
      message: "Planner deferred requests must be an array.",
    });
  } else {
    validateStringArray(
      planRecord.deferredRequests,
      "deferredRequests",
      issues,
    );
  }

  if (!Array.isArray(planRecord.blockedReasons)) {
    pushIssue(issues, {
      code: "invalid-plan-shape",
      path: "blockedReasons",
      message: "Planner blocked reasons must be an array.",
    });
  } else {
    validateStringArray(planRecord.blockedReasons, "blockedReasons", issues);
  }

  const secondaryFacets = intentFrameRecord?.secondaryFacets;
  if (intentFrameRecord !== null && !Array.isArray(secondaryFacets)) {
    pushIssue(issues, {
      code: "invalid-plan-shape",
      path: "intentFrame.secondaryFacets",
      message: "Intent-frame secondary facets must be an array.",
    });
  }

  const requestedAssets = intentFrameRecord?.requestedAssets;
  if (intentFrameRecord !== null && !Array.isArray(requestedAssets)) {
    pushIssue(issues, {
      code: "invalid-plan-shape",
      path: "intentFrame.requestedAssets",
      message: "Intent-frame requested assets must be an array.",
    });
  } else if (Array.isArray(requestedAssets)) {
    validateStringArray(requestedAssets, "intentFrame.requestedAssets", issues);
  }

  for (const field of [
    "constraints",
    "contradictions",
    "mechanics",
    "safetyNotes",
    "socialOrPersistenceRequests",
  ]) {
    if (
      intentFrameRecord !== null &&
      !Array.isArray(intentFrameRecord[field])
    ) {
      pushIssue(issues, {
        code: "invalid-plan-shape",
        path: `intentFrame.${field}`,
        message: `Intent-frame ${field} must be an array.`,
      });
    } else if (Array.isArray(intentFrameRecord?.[field])) {
      validateStringArray(
        intentFrameRecord[field] as unknown[],
        `intentFrame.${field}`,
        issues,
      );
    }
  }

  if (!includesString(STARTER_PROMPT_SUPPORT_LEVELS, plan.supportLevel)) {
    pushIssue(issues, {
      code: "unsupported-support-level",
      path: "supportLevel",
      message: `Unsupported support level: ${String(plan.supportLevel)}.`,
    });
  }

  if (
    !includesString(STARTER_PROMPT_SAFETY_DISPOSITIONS, plan.safetyDisposition)
  ) {
    pushIssue(issues, {
      code: "unsupported-safety-disposition",
      path: "safetyDisposition",
      message: `Unsupported safety disposition: ${String(
        plan.safetyDisposition,
      )}.`,
    });
  }

  if (!includesString(STARTER_PROMPT_AGE_BANDS, plan.ageBand)) {
    pushIssue(issues, {
      code: "invalid-age-band",
      path: "ageBand",
      message: `Unsupported age band: ${String(plan.ageBand)}.`,
    });
  }

  const intentFrameAgeBand = intentFrameRecord?.ageBand;
  if (
    intentFrameRecord !== null &&
    !includesString(STARTER_PROMPT_AGE_BANDS, intentFrameAgeBand)
  ) {
    pushIssue(issues, {
      code: "invalid-age-band",
      path: "intentFrame.ageBand",
      message: `Unsupported intent-frame age band: ${String(
        intentFrameAgeBand,
      )}.`,
    });
  } else if (
    includesString(STARTER_PROMPT_AGE_BANDS, plan.ageBand) &&
    intentFrameAgeBand !== plan.ageBand
  ) {
    pushIssue(issues, {
      code: "invalid-age-band",
      path: "intentFrame.ageBand",
      message: "Intent-frame age band must match the plan age band.",
    });
  }

  if (
    !includesString(
      STARTER_PROMPT_CATEGORY_IDS,
      intentFrameRecord?.primaryCategory,
    )
  ) {
    pushIssue(issues, {
      code: "invalid-category",
      path: "intentFrame.primaryCategory",
      message: `Unsupported category: ${String(
        intentFrameRecord?.primaryCategory,
      )}.`,
    });
  }

  if (Array.isArray(secondaryFacets)) {
    for (const [index, category] of secondaryFacets.entries()) {
      if (!includesString(STARTER_PROMPT_CATEGORY_IDS, category)) {
        pushIssue(issues, {
          code: "invalid-category",
          path: `intentFrame.secondaryFacets.${index}`,
          message: `Unsupported category: ${String(category)}.`,
        });
      }
    }
  }

  validateTemplate(plan, issues);
  validateCapabilities(plan, issues);
  validateSafetyDisposition(plan, issues);
  validateRequestedAssets(plan, issues);

  if (issues.length > 0) {
    return { ok: false, issues };
  }

  return { ok: true, plan, issues: [] };
}

function validateTemplate(
  plan: StarterPromptPlan,
  issues: StarterPromptPlanValidationIssue[],
): void {
  if (plan.supportLevel === "blocked_for_safety") {
    if (plan.templateId !== NO_TEMPLATE_ID) {
      pushIssue(issues, {
        code: "blocked-plan-has-template",
        path: "templateId",
        message: "Blocked starter prompts must use the no-template sentinel.",
      });
    }
    return;
  }

  if (plan.templateId === NO_TEMPLATE_ID) {
    pushIssue(issues, {
      code: "missing-template",
      path: "templateId",
      message: "`no-template` is only valid for blocked starter prompts.",
    });
    return;
  }

  const template = getStarterTemplateById(plan.templateId);
  if (template === null) {
    pushIssue(issues, {
      code: "missing-template",
      path: "templateId",
      message: `Unknown starter template: ${plan.templateId}.`,
    });
    return;
  }

  if (!template.ageBands.includes(plan.ageBand)) {
    pushIssue(issues, {
      code: "invalid-age-band",
      path: "ageBand",
      message: `Template ${template.id} does not support age band ${plan.ageBand}.`,
    });
  }

  if (
    plan.supportLevel === "supported_now" &&
    template.availability !== "available"
  ) {
    pushIssue(issues, {
      code: "unavailable-template-for-supported-now",
      path: "templateId",
      message: `Template ${template.id} is not available for supported-now starter plans.`,
    });
  }
}

function validateCapabilities(
  plan: StarterPromptPlan,
  issues: StarterPromptPlanValidationIssue[],
): void {
  const capabilityIds = (plan as unknown as Record<string, unknown>)
    .capabilityIds;
  if (!Array.isArray(capabilityIds)) {
    return;
  }
  const template =
    plan.templateId === NO_TEMPLATE_ID
      ? null
      : getStarterTemplateById(plan.templateId);

  for (const [index, capabilityId] of capabilityIds.entries()) {
    if (typeof capabilityId !== "string") {
      pushIssue(issues, {
        code: "invalid-plan-shape",
        path: `capabilityIds.${index}`,
        message: "Planner capability IDs must be strings.",
      });
      continue;
    }

    const capability = getCapabilityById(capabilityId);

    if (capability === null) {
      pushIssue(issues, {
        code: "missing-capability",
        path: `capabilityIds.${index}`,
        message: `Unknown starter capability: ${capabilityId}.`,
      });
      continue;
    }

    if (
      plan.supportLevel === "supported_now" &&
      template !== null &&
      !template.capabilityIds.includes(capabilityId)
    ) {
      pushIssue(issues, {
        code: "template-capability-mismatch",
        path: `capabilityIds.${index}`,
        message: `Capability ${capabilityId} is not available on template ${template.id}.`,
      });
    }

    if (
      plan.supportLevel === "supported_now" &&
      !isCapabilitySupportedNow(capabilityId)
    ) {
      pushIssue(issues, {
        code: "unsupported-supported-now-capability",
        path: `capabilityIds.${index}`,
        message: `Capability ${capabilityId} is not available for supported-now starter plans.`,
      });
    }

    if (
      capability.status === "blocked" &&
      plan.supportLevel !== "blocked_for_safety"
    ) {
      pushIssue(issues, {
        code: "unsafe-unblocked-content",
        path: `capabilityIds.${index}`,
        message: `Blocked capability ${capabilityId} cannot be marked unblocked.`,
      });
    }
  }
}

function validateSafetyDisposition(
  plan: StarterPromptPlan,
  issues: StarterPromptPlanValidationIssue[],
): void {
  if (
    plan.safetyDisposition === "blocked_for_safety" &&
    plan.supportLevel !== "blocked_for_safety"
  ) {
    pushIssue(issues, {
      code: "unsafe-unblocked-content",
      path: "safetyDisposition",
      message: "Safety-blocked prompts must use blocked_for_safety support.",
    });
  }

  if (
    plan.supportLevel === "supported_now" &&
    plan.safetyDisposition !== "allowed"
  ) {
    pushIssue(issues, {
      code: "unsafe-unblocked-content",
      path: "safetyDisposition",
      message:
        "Supported-now starter prompts must not require safety transformation or policy design.",
    });
  }

  if (
    plan.supportLevel === "blocked_for_safety" &&
    plan.safetyDisposition === "allowed"
  ) {
    pushIssue(issues, {
      code: "unsafe-unblocked-content",
      path: "safetyDisposition",
      message: "Blocked starter prompts cannot use an allowed disposition.",
    });
  }

  if (
    plan.supportLevel === "blocked_for_safety" &&
    Array.isArray(plan.blockedReasons) &&
    plan.blockedReasons.length === 0
  ) {
    pushIssue(issues, {
      code: "blocked-plan-needs-reason",
      path: "blockedReasons",
      message: "Blocked starter prompts must include at least one reason.",
    });
  }
}

function validateRequestedAssets(
  plan: StarterPromptPlan,
  issues: StarterPromptPlanValidationIssue[],
): void {
  const intentFrame = (plan as unknown as Record<string, unknown>).intentFrame;
  if (!isRecord(intentFrame) || !Array.isArray(intentFrame.requestedAssets)) {
    return;
  }

  for (const [index, asset] of intentFrame.requestedAssets.entries()) {
    if (typeof asset !== "string") {
      pushIssue(issues, {
        code: "invalid-plan-shape",
        path: `intentFrame.requestedAssets.${index}`,
        message: "Intent-frame requested assets must be strings.",
      });
      continue;
    }

    if (isPrivatePreviewAsset(asset)) {
      pushIssue(issues, {
        code: "private-preview-asset",
        path: `intentFrame.requestedAssets.${index}`,
        message: "Planner outputs must not reference private preview assets.",
      });
    }
  }
}

function isPrivatePreviewAsset(asset: string): boolean {
  return (
    asset.includes("/api/chatty-image-preview") ||
    asset.includes("/storage/v1/object/sign/image-previews/") ||
    asset.includes("/private/") ||
    asset.startsWith("private:")
  );
}

function pushIssue(
  issues: StarterPromptPlanValidationIssue[],
  issue: StarterPromptPlanValidationIssue,
): void {
  if (
    issues.some(
      (existingIssue) =>
        existingIssue.code === issue.code && existingIssue.path === issue.path,
    )
  ) {
    return;
  }

  issues.push(issue);
}

function validateStringArray(
  values: unknown[],
  path: string,
  issues: StarterPromptPlanValidationIssue[],
): void {
  for (const [index, value] of values.entries()) {
    if (typeof value !== "string") {
      pushIssue(issues, {
        code: "invalid-plan-shape",
        path: `${path}.${index}`,
        message: `${path} must contain only strings.`,
      });
    }
  }
}

function validateStringField(
  value: unknown,
  path: string,
  issues: StarterPromptPlanValidationIssue[],
): void {
  if (typeof value !== "string") {
    pushIssue(issues, {
      code: "invalid-plan-shape",
      path,
      message: `${path} must be a string.`,
    });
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
