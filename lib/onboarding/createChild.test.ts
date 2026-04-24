import { randomUUID } from "node:crypto";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { createChildWithConsent } from "./createChild";
import { createAdminClient } from "../test/supabaseAdmin";

const admin = createAdminClient();

describe("createChildWithConsent (Slice D2a)", () => {
  let authUserId: string;
  let accountId: string;
  const createdChildIds: string[] = [];

  beforeEach(async () => {
    const email = `d2a-${randomUUID()}@fms.local`;
    const { data: userData, error: userError } = await admin.auth.admin.createUser({
      email,
      password: randomUUID(),
      email_confirm: true,
    });
    if (userError || !userData.user) {
      throw new Error(`createUser failed: ${userError?.message}`);
    }
    authUserId = userData.user.id;

    const { data: account, error: accountError } = await admin
      .from("accounts")
      .insert({ auth_user_id: authUserId, email })
      .select("id")
      .single();
    if (accountError || !account) {
      throw new Error(`insert account failed: ${accountError?.message}`);
    }
    accountId = account.id;
  });

  afterEach(async () => {
    for (const childId of createdChildIds) {
      await admin.from("consent_records").delete().eq("child_profile_id", childId);
      await admin.from("user_pseudonyms").delete().eq("child_profile_id", childId);
      await admin.from("child_profiles").delete().eq("id", childId);
    }
    createdChildIds.length = 0;
    await admin.from("consent_records").delete().eq("account_id", accountId);
    await admin.from("accounts").delete().eq("id", accountId);
    await admin.auth.admin.deleteUser(authUserId);
  });

  it("throws ExistingChildError when the account already has a child_profile", async () => {
    const first = await createChildWithConsent(admin, {
      accountId,
      displayName: "Ada",
      ageBracket: "10-12",
      birthYear: 2014,
      grantedScopes: ["basic_analytics", "ai_logging"],
    });
    createdChildIds.push(first.childProfileId);

    await expect(
      createChildWithConsent(admin, {
        accountId,
        displayName: "Grace",
        ageBracket: "10-12",
        birthYear: 2015,
        grantedScopes: ["basic_analytics"],
      }),
    ).rejects.toThrow(/already has a child profile/i);
  });

  it("creates child_profile, pseudonym, and one consent_records row with granted scopes", async () => {
    const result = await createChildWithConsent(admin, {
      accountId,
      displayName: "Ada",
      ageBracket: "10-12",
      birthYear: 2014,
      grantedScopes: ["basic_analytics", "ai_logging"],
    });

    createdChildIds.push(result.childProfileId);

    const { data: child } = await admin
      .from("child_profiles")
      .select("id, account_id, display_name, age_bracket, birth_year")
      .eq("id", result.childProfileId)
      .single();
    expect(child).toMatchObject({
      account_id: accountId,
      display_name: "Ada",
      age_bracket: "10-12",
      birth_year: 2014,
    });

    const { data: pseudo } = await admin
      .from("user_pseudonyms")
      .select("pseudonym_id, child_profile_id")
      .eq("child_profile_id", result.childProfileId)
      .single();
    expect(pseudo?.pseudonym_id).toBe(result.pseudonymId);

    const { data: consentRows } = await admin
      .from("consent_records")
      .select("scopes, policy_version, mechanism, revoked_at, child_profile_id")
      .eq("child_profile_id", result.childProfileId);
    expect(consentRows).toHaveLength(1);
    expect(consentRows?.[0]).toMatchObject({
      scopes: ["basic_analytics", "ai_logging"],
      policy_version: "1.0",
      mechanism: "email_verify",
      revoked_at: null,
      child_profile_id: result.childProfileId,
    });
  });
});
