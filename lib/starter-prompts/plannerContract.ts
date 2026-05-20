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
  | "missing-capability"
  | "missing-template"
  | "private-preview-asset"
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

  for (const key of Object.keys(plan as Record<string, unknown>)) {
    if (!STARTER_PROMPT_PLAN_KEYS.has(key)) {
      pushIssue(issues, {
        code: "arbitrary-code-operation",
        path: key,
        message:
          "Planner outputs must not contain fields outside the starter plan schema.",
      });
    }
  }

  for (const key of Object.keys(plan.intentFrame as Record<string, unknown>)) {
    if (!STARTER_PROMPT_INTENT_FRAME_KEYS.has(key)) {
      pushIssue(issues, {
        code: "arbitrary-code-operation",
        path: `intentFrame.${key}`,
        message:
          "Intent frames must not contain fields outside the starter intent schema.",
      });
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

  if (
    !includesString(
      STARTER_PROMPT_CATEGORY_IDS,
      plan.intentFrame.primaryCategory,
    )
  ) {
    pushIssue(issues, {
      code: "invalid-category",
      path: "intentFrame.primaryCategory",
      message: `Unsupported category: ${String(
        plan.intentFrame.primaryCategory,
      )}.`,
    });
  }

  for (const [index, category] of plan.intentFrame.secondaryFacets.entries()) {
    if (!includesString(STARTER_PROMPT_CATEGORY_IDS, category)) {
      pushIssue(issues, {
        code: "invalid-category",
        path: `intentFrame.secondaryFacets.${index}`,
        message: `Unsupported category: ${String(category)}.`,
      });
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
  for (const [index, capabilityId] of plan.capabilityIds.entries()) {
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
  for (const [index, asset] of plan.intentFrame.requestedAssets.entries()) {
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

function includesString<TValue extends string>(
  values: readonly TValue[],
  value: unknown,
): value is TValue {
  return typeof value === "string" && values.includes(value as TValue);
}
