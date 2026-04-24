"use server";

import { redirect } from "next/navigation";

import {
  CONSENT_SCOPES,
  type ConsentScopeKey,
} from "@/lib/consent/scopes";
import { ageBracketFromBirthYear } from "@/lib/onboarding/ageBracket";
import {
  createChildWithConsent,
  ExistingChildError,
} from "@/lib/onboarding/createChild";
import { setActiveChild } from "@/lib/onboarding/setActiveChild";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const VALID_SCOPE_KEYS = new Set<ConsentScopeKey>(
  CONSENT_SCOPES.map((s) => s.key),
);

export async function completeOnboarding(formData: FormData) {
  const displayName = String(formData.get("displayName") ?? "").trim();
  const birthYearRaw = String(formData.get("birthYear") ?? "");
  const birthYear = Number.parseInt(birthYearRaw, 10);

  if (!displayName) {
    throw new Error("Display name is required.");
  }
  if (!Number.isInteger(birthYear)) {
    throw new Error("Birth year is required.");
  }

  const grantedScopes = formData
    .getAll("scopes")
    .map((v) => String(v))
    .filter((v): v is ConsentScopeKey =>
      VALID_SCOPE_KEYS.has(v as ConsentScopeKey),
    );

  const supabase = await createClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError || !user) {
    redirect("/signup");
  }

  const admin = createAdminClient();
  const { data: account, error: accountError } = await admin
    .from("accounts")
    .select("id")
    .eq("auth_user_id", user.id)
    .single();
  if (accountError || !account) {
    throw new Error(
      `Account lookup failed: ${accountError?.message ?? "not found"}`,
    );
  }

  try {
    const { childProfileId } = await createChildWithConsent(admin, {
      accountId: account.id,
      displayName,
      ageBracket: ageBracketFromBirthYear(birthYear),
      birthYear,
      grantedScopes,
    });
    await setActiveChild(admin, { authUserId: user.id, childProfileId });

    // Force a fresh access token so the custom access token hook runs and
    // injects pseudonym_id + active_child_profile_id claims. The parent's
    // existing token was issued at signup, before setActiveChild wrote the
    // metadata the hook reads — without this refresh, the claims are absent
    // until the next natural refresh (~1h later).
    const { error: refreshError } = await supabase.auth.refreshSession();
    if (refreshError) {
      throw new Error(`Session refresh failed: ${refreshError.message}`);
    }
  } catch (err) {
    if (err instanceof ExistingChildError) {
      // Parent re-submits onboarding after already completing it — send them
      // to the app instead of creating a second child. Multi-child is post-MVP
      // (see docs/Planning/FMS Project Planning Hub.md § DEFERRED).
      redirect("/my-account");
    }
    throw err;
  }

  redirect("/my-account");
}
