import { randomUUID } from "node:crypto";

import type { SupabaseClient } from "@supabase/supabase-js";

export type SeededChild = {
  authUserId: string;
  accountId: string;
  childProfileId: string;
  pseudonymId: string;
  ageBracket: "7-9" | "10-12" | "13+";
};

export async function seedChild(
  admin: SupabaseClient,
  overrides: { ageBracket?: SeededChild["ageBracket"] } = {},
): Promise<SeededChild> {
  const ageBracket = overrides.ageBracket ?? "10-12";
  const email = `test-${randomUUID()}@fms.local`;

  const { data: userData, error: userError } =
    await admin.auth.admin.createUser({
      email,
      password: randomUUID(),
      email_confirm: true,
    });
  if (userError || !userData.user) {
    throw new Error(`seedChild: createUser failed: ${userError?.message}`);
  }
  const authUserId = userData.user.id;

  const { data: account, error: accountError } = await admin
    .from("accounts")
    .insert({ auth_user_id: authUserId, email })
    .select("id")
    .single();
  if (accountError || !account) {
    throw new Error(
      `seedChild: insert account failed: ${accountError?.message}`,
    );
  }

  const { data: child, error: childError } = await admin
    .from("child_profiles")
    .insert({
      account_id: account.id,
      display_name: "Test Kid",
      age_bracket: ageBracket,
    })
    .select("id")
    .single();
  if (childError || !child) {
    throw new Error(
      `seedChild: insert child_profile failed: ${childError?.message}`,
    );
  }

  const { data: pseudo, error: pseudoError } = await admin
    .from("user_pseudonyms")
    .insert({ child_profile_id: child.id })
    .select("pseudonym_id")
    .single();
  if (pseudoError || !pseudo) {
    throw new Error(
      `seedChild: insert user_pseudonym failed: ${pseudoError?.message}`,
    );
  }

  return {
    authUserId,
    accountId: account.id,
    childProfileId: child.id,
    pseudonymId: pseudo.pseudonym_id,
    ageBracket,
  };
}

export async function cleanupChild(
  admin: SupabaseClient,
  seeded: SeededChild,
): Promise<void> {
  await admin
    .from("ai_interactions")
    .delete()
    .eq("pseudonym_id", seeded.pseudonymId);
  await admin.from("events").delete().eq("pseudonym_id", seeded.pseudonymId);
  await admin
    .from("user_pseudonyms")
    .delete()
    .eq("pseudonym_id", seeded.pseudonymId);
  await admin.from("child_profiles").delete().eq("id", seeded.childProfileId);
  await admin.from("accounts").delete().eq("id", seeded.accountId);
  await admin.auth.admin.deleteUser(seeded.authUserId);
}
