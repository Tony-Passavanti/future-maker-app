// Single source of truth for onboarding consent UI. Keys MUST match the rows
// seeded in supabase/seed.sql → public.consent_scope_catalog. If copy changes
// materially, bump POLICY_VERSION in lib/onboarding/createChild.ts alongside a
// catalog migration.

export type ConsentScopeKey =
  | "basic_analytics"
  | "ai_logging"
  | "research_use"
  | "anonymized_sharing";

export type ConsentScopeOption = {
  key: ConsentScopeKey;
  displayName: string;
  description: string;
  defaultGranted: boolean;
};

export const CONSENT_SCOPES: readonly ConsentScopeOption[] = [
  {
    key: "basic_analytics",
    displayName: "Basic usage analytics",
    description:
      "Anonymous session and feature usage data used to improve the product. Required for the app to function.",
    defaultGranted: true,
  },
  {
    key: "ai_logging",
    displayName: "AI interaction logging",
    description:
      "Storing the text of prompts and AI responses to help your child learn and to improve the AI experience. Required for the AI features.",
    defaultGranted: true,
  },
  {
    key: "research_use",
    displayName: "Anonymized research use",
    description:
      "Use of anonymized data for internal and published research on how children learn to use AI. You can opt out at any time.",
    defaultGranted: false,
  },
  {
    key: "anonymized_sharing",
    displayName: "External research sharing",
    description:
      "Sharing anonymized data with vetted academic partners under data use agreements. You can opt out at any time.",
    defaultGranted: false,
  },
] as const;
