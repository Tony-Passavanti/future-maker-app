import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

export type AgeBracket = "7-9" | "10-12" | "13+";

export type CreateChildInput = {
  accountId: string;
  displayName: string;
  ageBracket: AgeBracket;
  birthYear: number;
  grantedScopes: string[];
};

export type CreateChildResult = {
  childProfileId: string;
  pseudonymId: string;
  consentRecordId: string;
};

// Policy version is pinned to match the seeded catalog. Bump alongside a
// catalog migration when copy changes materially.
const POLICY_VERSION = "1.0";

export class ExistingChildError extends Error {
  constructor(accountId: string, existingChildProfileId: string) {
    super(
      `Account ${accountId} already has a child profile (${existingChildProfileId}). Multi-child support is post-MVP.`,
    );
    this.name = "ExistingChildError";
    this.existingChildProfileId = existingChildProfileId;
  }
  existingChildProfileId: string;
}

export async function createChildWithConsent(
  supabase: SupabaseClient,
  input: CreateChildInput,
): Promise<CreateChildResult> {
  const { data: existing, error: existingError } = await supabase
    .from("child_profiles")
    .select("id")
    .eq("account_id", input.accountId)
    .is("deleted_at", null)
    .limit(1)
    .maybeSingle();
  if (existingError) {
    throw new Error(
      `createChildWithConsent: existing child lookup failed: ${existingError.message}`,
    );
  }
  if (existing) {
    throw new ExistingChildError(input.accountId, existing.id);
  }

  const { data: child, error: childError } = await supabase
    .from("child_profiles")
    .insert({
      account_id: input.accountId,
      display_name: input.displayName,
      age_bracket: input.ageBracket,
      birth_year: input.birthYear,
    })
    .select("id")
    .single();
  if (childError || !child) {
    throw new Error(`createChildWithConsent: child_profiles insert failed: ${childError?.message}`);
  }

  const { data: pseudo, error: pseudoError } = await supabase
    .from("user_pseudonyms")
    .insert({ child_profile_id: child.id })
    .select("pseudonym_id")
    .single();
  if (pseudoError || !pseudo) {
    throw new Error(`createChildWithConsent: user_pseudonyms insert failed: ${pseudoError?.message}`);
  }

  const { data: consent, error: consentError } = await supabase
    .from("consent_records")
    .insert({
      account_id: input.accountId,
      child_profile_id: child.id,
      scopes: input.grantedScopes,
      policy_version: POLICY_VERSION,
      mechanism: "email_verify",
    })
    .select("id")
    .single();
  if (consentError || !consent) {
    throw new Error(`createChildWithConsent: consent_records insert failed: ${consentError?.message}`);
  }

  return {
    childProfileId: child.id,
    pseudonymId: pseudo.pseudonym_id,
    consentRecordId: consent.id,
  };
}
