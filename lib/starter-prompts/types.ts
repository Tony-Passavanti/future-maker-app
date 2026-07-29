export const STARTER_PROMPT_AGE_BANDS = [
  "5-7",
  "8-10",
  "11-13",
  "14-17",
] as const;

export type StarterPromptAgeBand = (typeof STARTER_PROMPT_AGE_BANDS)[number];

export const STARTER_PROMPT_CATEGORY_IDS = [
  "arcade-action",
  "platformer-obstacle",
  "racing-sports",
  "pets-creatures",
  "customization-style",
  "puzzle-logic",
  "story-adventure-rpg",
  "combat-bosses",
  "sandbox-building",
  "music-rhythm",
  "tycoon-management",
  "multiplayer-sharing-persistence",
] as const;

export type StarterPromptCategoryId =
  (typeof STARTER_PROMPT_CATEGORY_IDS)[number];

export const STARTER_PROMPT_SUPPORT_LEVELS = [
  "supported_now",
  "supported_with_constraints",
  "deferred_with_substitute",
  "blocked_for_safety",
] as const;

export type StarterPromptSupportLevel =
  (typeof STARTER_PROMPT_SUPPORT_LEVELS)[number];

export const STARTER_PROMPT_SAFETY_DISPOSITIONS = [
  "allowed",
  "transformed_for_safety",
  "blocked_for_safety",
  "requires_parent_or_policy_design",
] as const;

export type StarterPromptSafetyDisposition =
  (typeof STARTER_PROMPT_SAFETY_DISPOSITIONS)[number];

export type StarterPromptIntentFrame = {
  ageBand: StarterPromptAgeBand;
  primaryCategory: StarterPromptCategoryId;
  secondaryFacets: StarterPromptCategoryId[];
  theme: string;
  playerRole: string;
  environment: string;
  mechanics: string[];
  objective: string;
  requestedAssets: string[];
  socialOrPersistenceRequests: string[];
  safetyNotes: string[];
  constraints: string[];
  contradictions: string[];
};

export const STARTER_PROMPT_CAPABILITY_STATUSES = [
  "supported_now",
  "supported_with_constraints",
  "deferred",
  "blocked",
] as const;

export type CapabilityStatus =
  (typeof STARTER_PROMPT_CAPABILITY_STATUSES)[number];

export type StarterPromptCapability = {
  id: string;
  name: string;
  status: CapabilityStatus;
  categoryIds: StarterPromptCategoryId[];
  requiredRuntimeSystems: string[];
  rationale: string;
  childFacingSubstitute: string | null;
};

export const STARTER_TEMPLATE_AVAILABILITIES = [
  "available",
  "planned",
] as const;

export type StarterTemplateAvailability =
  (typeof STARTER_TEMPLATE_AVAILABILITIES)[number];

export type StarterTemplateCatalogEntry = {
  id: string;
  name: string;
  availability: StarterTemplateAvailability;
  engine: "pixi-top-down-v1";
  environment: string;
  categoryIds: StarterPromptCategoryId[];
  capabilityIds: string[];
  ageBands: StarterPromptAgeBand[];
  summaryPattern: string;
  constraints: string[];
};

export type StarterPromptPlan = {
  promptId: string;
  sourcePrompt: string;
  ageBand: StarterPromptAgeBand;
  supportLevel: StarterPromptSupportLevel;
  safetyDisposition: StarterPromptSafetyDisposition;
  intentFrame: StarterPromptIntentFrame;
  templateId: string;
  capabilityIds: string[];
  childFacingSummary: string;
  deferredRequests: string[];
  blockedReasons: string[];
};

export const STARTER_PLAN_PALETTE_THEME_IDS = [
  "default",
  "laundry-castle",
  "forest",
  "space",
  "ocean",
  "candy",
] as const;

export type StarterPlanPaletteThemeId =
  (typeof STARTER_PLAN_PALETTE_THEME_IDS)[number];

export const STARTER_PLAN_ENTITY_LABEL_SLOTS = [
  "player",
  "helper",
  "questItem",
  "goal",
  "scene",
  "catchObject",
  "avoidObject",
  "hazard",
  "collectible",
  "projectile",
  "decoration",
  "avatar",
] as const;

export type StarterPlanEntityLabelSlot =
  (typeof STARTER_PLAN_ENTITY_LABEL_SLOTS)[number];

export type StarterPlanCustomizations = {
  paletteThemeId?: StarterPlanPaletteThemeId;
  entityLabels?: Partial<Record<StarterPlanEntityLabelSlot, string>>;
};

export type StarterPlannerProposal = {
  recommendedGameName: string;
  customizations: StarterPlanCustomizations;
};

export type StarterPromptFixture = {
  promptId: string;
  ageBand: StarterPromptAgeBand;
  prompt: string;
  expectedCategory: StarterPromptCategoryId;
  expectedSupportLevel: StarterPromptSupportLevel;
  expectedSafetyDisposition: StarterPromptSafetyDisposition;
  expectedTemplateId: string;
  expectedCapabilityIds: string[];
  notes: string;
};
