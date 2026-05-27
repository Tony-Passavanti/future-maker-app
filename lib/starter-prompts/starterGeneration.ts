import { filterChattyPrompt } from "@/lib/chatty/promptFilter";
import { createDefaultGameDocument } from "@/lib/game-engine/defaultDocument";
import type { GameDocument } from "@/lib/game-engine/types";

import { STARTER_PROMPT_FIXTURES } from "./fixtures";
import {
  buildFixtureStarterPromptPlan,
  validateStarterPromptPlan,
} from "./plannerContract";
import type {
  StarterPromptAgeBand,
  StarterPromptCategoryId,
  StarterPromptPlan,
  StarterPromptSafetyDisposition,
  StarterPromptSupportLevel,
} from "./types";

export type StarterPromptClassification = {
  supportLevel: StarterPromptSupportLevel;
  primaryCategory: StarterPromptCategoryId;
  safetyDisposition: StarterPromptSafetyDisposition;
  templateId: string;
  capabilityIds: string[];
  childFacingSummary: string;
  deferredRequests: string[];
  blockedReasons: string[];
};

export type StarterPromptCreationOutcome =
  | {
      kind: "create";
      plan: StarterPromptPlan;
      document: GameDocument;
      classification: StarterPromptClassification;
    }
  | {
      kind: "needs_new_prompt";
      plan: StarterPromptPlan;
      classification: StarterPromptClassification;
    };

const DEFAULT_GAME_NAME = "Adventure";
const MAX_GAME_NAME_LENGTH = 60;
const FAIRY_TEDDY_FIXTURE_PROMPT =
  "a fairy adventure where i save a lost teddy";

export function classifyStarterPrompt(input: {
  prompt: string;
  ageBand: StarterPromptAgeBand;
}): StarterPromptPlan {
  const prompt = input.prompt.trim();
  const promptSafety = filterChattyPrompt(prompt);
  if (!promptSafety.allowed) {
    return createBlockedStarterPromptPlan(prompt, input.ageBand);
  }

  const fixture = findMatchingFixture(prompt);
  if (fixture) {
    return withAgeBand(buildFixtureStarterPromptPlan(fixture), input.ageBand);
  }

  return createUnknownStarterPromptPlan(prompt, input.ageBand);
}

export function buildStarterPromptCreationOutcome(input: {
  gameName: string;
  prompt: string;
  ageBand: StarterPromptAgeBand;
}): StarterPromptCreationOutcome {
  const plan = classifyStarterPrompt({
    prompt: input.prompt,
    ageBand: input.ageBand,
  });
  const validation = validateStarterPromptPlan(plan);
  if (!validation.ok) {
    throw new Error(
      `Invalid deterministic starter prompt plan: ${validation.issues
        .map((issue) => `${issue.path}:${issue.code}`)
        .join(", ")}`,
    );
  }

  const classification = classificationFromPlan(validation.plan);
  if (validation.plan.supportLevel !== "supported_now") {
    return {
      kind: "needs_new_prompt",
      plan: validation.plan,
      classification,
    };
  }

  return {
    kind: "create",
    plan: validation.plan,
    classification,
    document: buildPixiStarterDocument({
      gameName: input.gameName,
      plan: validation.plan,
    }),
  };
}

function buildPixiStarterDocument({
  gameName,
  plan,
}: {
  gameName: string;
  plan: StarterPromptPlan;
}): GameDocument {
  const document = createDefaultGameDocument();
  return {
    ...document,
    title: sanitizeGameName(gameName),
    metadata: {
      ...document.metadata,
      template: plan.templateId,
    },
  };
}

function classificationFromPlan(
  plan: StarterPromptPlan,
): StarterPromptClassification {
  const childFacingSummary = childFacingSummaryForPlan(plan);

  return {
    supportLevel: plan.supportLevel,
    primaryCategory: plan.intentFrame.primaryCategory,
    safetyDisposition: plan.safetyDisposition,
    templateId: plan.templateId,
    capabilityIds: [...plan.capabilityIds],
    childFacingSummary,
    deferredRequests:
      plan.deferredRequests.length > 0 ? [childFacingSummary] : [],
    blockedReasons: plan.blockedReasons.length > 0 ? [childFacingSummary] : [],
  };
}

function childFacingSummaryForPlan(plan: StarterPromptPlan): string {
  switch (plan.supportLevel) {
    case "supported_now":
      return "I can make this as a small top-down adventure with one clear goal.";
    case "supported_with_constraints":
      return "This idea needs a smaller first version. Try one simple adventure goal.";
    case "deferred_with_substitute":
      return "I cannot make that kind of game yet. Try a small adventure idea for now.";
    case "blocked_for_safety":
      return "I cannot make that starter idea. Try a safe adventure prompt.";
  }
}

function createBlockedStarterPromptPlan(
  prompt: string,
  ageBand: StarterPromptAgeBand,
): StarterPromptPlan {
  const summary =
    "That starter idea includes unsafe content, so try a safer game prompt.";

  return {
    promptId: "deterministic-blocked-starter-prompt",
    sourcePrompt: prompt,
    ageBand,
    supportLevel: "blocked_for_safety",
    safetyDisposition: "blocked_for_safety",
    intentFrame: {
      ageBand,
      primaryCategory: "arcade-action",
      secondaryFacets: [],
      theme: "unsafe starter prompt",
      playerRole: "player",
      environment: "starter scene",
      mechanics: [],
      objective: summary,
      requestedAssets: [],
      socialOrPersistenceRequests: [],
      safetyNotes: [summary],
      constraints: [summary],
      contradictions: [],
    },
    templateId: "no-template",
    capabilityIds: [],
    childFacingSummary: summary,
    deferredRequests: [],
    blockedReasons: [summary],
  };
}

function createUnknownStarterPromptPlan(
  prompt: string,
  ageBand: StarterPromptAgeBand,
): StarterPromptPlan {
  const summary =
    "I can see this is a game idea, but I need a clearer top-down adventure prompt before I make it.";

  return {
    promptId: "deterministic-unknown-starter-prompt",
    sourcePrompt: prompt,
    ageBand,
    supportLevel: "supported_with_constraints",
    safetyDisposition: "allowed",
    intentFrame: {
      ageBand,
      primaryCategory: "story-adventure-rpg",
      secondaryFacets: [],
      theme: "starter adventure",
      playerRole: "player",
      environment: "starter scene",
      mechanics: ["pixi-top-down-adventure-shell"],
      objective: summary,
      requestedAssets: [],
      socialOrPersistenceRequests: [],
      safetyNotes: [],
      constraints: [summary],
      contradictions: [],
    },
    templateId: "pixi-top-down-adventure",
    capabilityIds: ["pixi-top-down-adventure-shell"],
    childFacingSummary: summary,
    deferredRequests: [summary],
    blockedReasons: [],
  };
}

function withAgeBand(
  plan: StarterPromptPlan,
  ageBand: StarterPromptAgeBand,
): StarterPromptPlan {
  return {
    ...plan,
    ageBand,
    intentFrame: {
      ...plan.intentFrame,
      ageBand,
    },
  };
}

function sanitizeGameName(gameName: string): string {
  const normalized = gameName.trim().replace(/\s+/g, " ");
  return (normalized || DEFAULT_GAME_NAME).slice(0, MAX_GAME_NAME_LENGTH);
}

function findMatchingFixture(
  prompt: string,
): (typeof STARTER_PROMPT_FIXTURES)[number] | undefined {
  const normalizedPrompt = normalizePrompt(prompt);
  const exactFixture = STARTER_PROMPT_FIXTURES.find(
    (fixture) => normalizePrompt(fixture.prompt) === normalizedPrompt,
  );
  if (exactFixture) {
    return exactFixture;
  }

  if (isFairyTeddySupportedVariant(normalizedPrompt)) {
    return STARTER_PROMPT_FIXTURES.find(
      (fixture) => fixture.prompt === FAIRY_TEDDY_FIXTURE_PROMPT,
    );
  }
}

function isFairyTeddySupportedVariant(normalizedPrompt: string): boolean {
  return (
    normalizedPrompt === "a fairy adventure where i save a lost teddy bear" ||
    normalizedPrompt === "a fairy adventure where i save a lost teddy bear."
  );
}

function normalizePrompt(prompt: string): string {
  return prompt.trim().replace(/\s+/g, " ").toLowerCase();
}
