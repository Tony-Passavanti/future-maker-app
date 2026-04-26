import { randomUUID } from "node:crypto";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  ChildOwnershipError,
  resolveActivePseudonym,
} from "./resolveActivePseudonym";
import { createAdminClient } from "../test/supabaseAdmin";

const admin = createAdminClient();

type Parent = {
  authUserId: string;
  accountId: string;
  childProfileId: string;
  pseudonymId: string;
};

async function createParentWithChild(): Promise<Parent> {
  const email = `e4-auth-${randomUUID()}@fms.local`;
  const { data: userData, error } = await admin.auth.admin.createUser({
    email,
    password: randomUUID(),
    email_confirm: true,
  });
  if (error || !userData.user) throw new Error(error?.message);
  const authUserId = userData.user.id;

  const { data: account } = await admin
    .from("accounts")
    .insert({ auth_user_id: authUserId, email })
    .select("id")
    .single();
  const accountId = account!.id;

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
  const childProfileId = child!.id;

  const { data: pseudo } = await admin
    .from("user_pseudonyms")
    .insert({ child_profile_id: childProfileId })
    .select("pseudonym_id")
    .single();
  const pseudonymId = pseudo!.pseudonym_id;

  return { authUserId, accountId, childProfileId, pseudonymId };
}

describe("resolveActivePseudonym (Slice E4)", () => {
  let alice: Parent;
  let bob: Parent;

  beforeEach(async () => {
    alice = await createParentWithChild();
    bob = await createParentWithChild();
  });

  afterEach(async () => {
    for (const p of [alice, bob]) {
      await admin.from("user_pseudonyms").delete().eq("child_profile_id", p.childProfileId);
      await admin.from("child_profiles").delete().eq("id", p.childProfileId);
      await admin.from("accounts").delete().eq("id", p.accountId);
      await admin.auth.admin.deleteUser(p.authUserId);
    }
  });

  it("returns pseudonym_id when the child belongs to the user", async () => {
    const result = await resolveActivePseudonym(admin, {
      authUserId: alice.authUserId,
      activeChildId: alice.childProfileId,
    });
    expect(result).toBe(alice.pseudonymId);
  });

  it("throws ChildOwnershipError when the child belongs to a different user", async () => {
    await expect(
      resolveActivePseudonym(admin, {
        authUserId: alice.authUserId,
        activeChildId: bob.childProfileId,
      }),
    ).rejects.toBeInstanceOf(ChildOwnershipError);
  });
});
