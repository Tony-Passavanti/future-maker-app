import { randomUUID } from "node:crypto";

import { createBrowserClient } from "@supabase/ssr";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { setActiveChild } from "./setActiveChild";
import { createAdminClient } from "../test/supabaseAdmin";

const admin = createAdminClient();

type JwtPayload = Record<string, unknown>;

function decodeJwt(token: string): JwtPayload {
  const [, payload] = token.split(".");
  const decoded = Buffer.from(payload, "base64url").toString("utf8");
  return JSON.parse(decoded) as JwtPayload;
}

describe("setActiveChild (Slice D2b)", () => {
  let authUserId: string;
  let accountId: string;
  let childProfileId: string;
  let pseudonymId: string;
  let email: string;
  const password = "correct-horse-battery-staple";

  beforeEach(async () => {
    email = `d2b-${randomUUID()}@fms.local`;
    const { data: userData, error: userError } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
    if (userError || !userData.user) {
      throw new Error(`createUser failed: ${userError?.message}`);
    }
    authUserId = userData.user.id;

    const { data: account } = await admin
      .from("accounts")
      .insert({ auth_user_id: authUserId, email })
      .select("id")
      .single();
    accountId = account!.id;

    const { data: child } = await admin
      .from("child_profiles")
      .insert({
        account_id: accountId,
        display_name: "Ada",
        age_bracket: "10-12",
        birth_year: 2014,
      })
      .select("id")
      .single();
    childProfileId = child!.id;

    const { data: pseudo } = await admin
      .from("user_pseudonyms")
      .insert({ child_profile_id: childProfileId })
      .select("pseudonym_id")
      .single();
    pseudonymId = pseudo!.pseudonym_id;
  });

  afterEach(async () => {
    await admin.from("user_pseudonyms").delete().eq("child_profile_id", childProfileId);
    await admin.from("child_profiles").delete().eq("id", childProfileId);
    await admin.from("accounts").delete().eq("id", accountId);
    await admin.auth.admin.deleteUser(authUserId);
  });

  it("sets active_child_profile_id so the next JWT carries pseudonym_id", async () => {
    await setActiveChild(admin, { authUserId, childProfileId });

    const { data: user } = await admin.auth.admin.getUserById(authUserId);
    expect(user.user?.app_metadata?.active_child_profile_id).toBe(childProfileId);

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
    const browser = createBrowserClient(url, anon, {
      cookies: { getAll: () => [], setAll: () => {} },
    });

    const { data: session, error: signInError } = await browser.auth.signInWithPassword({
      email,
      password,
    });
    expect(signInError).toBeNull();
    expect(session.session?.access_token).toBeTruthy();

    const claims = decodeJwt(session.session!.access_token);
    expect(claims.pseudonym_id).toBe(pseudonymId);
    expect(claims.active_child_profile_id).toBe(childProfileId);
  });
});
