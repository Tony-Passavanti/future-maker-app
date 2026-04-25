import { randomUUID } from "node:crypto";

import { createClient } from "@supabase/supabase-js";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { createAdminClient } from "../test/supabaseAdmin";

const admin = createAdminClient();
const password = "correct-horse-battery-staple";

type Parent = {
  authUserId: string;
  accountId: string;
  childProfileId: string;
  pseudonymId: string;
  email: string;
};

async function createParentWithChild(): Promise<Parent> {
  const email = `e3a-${randomUUID()}@fms.local`;
  const { data: userData, error: userErr } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (userErr || !userData.user) throw new Error(userErr?.message);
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

  // Set active_child_profile_id so the JWT hook injects pseudonym_id on sign-in.
  await admin.auth.admin.updateUserById(authUserId, {
    app_metadata: { active_child_profile_id: childProfileId },
  });

  return { authUserId, accountId, childProfileId, pseudonymId, email };
}

async function authedClient(email: string) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  // Plain supabase-js client with in-memory session — the SSR client's
  // cookie storage requires real cookie I/O, which a unit test environment
  // doesn't have, and silently drops the bearer token on subsequent requests.
  const client = createClient(url, anon, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw new Error(error.message);
  return { client, accessToken: data.session!.access_token };
}

describe("projects_owner_select RLS via JWT pseudonym_id claim (Slice E3a)", () => {
  let alice: Parent;
  let bob: Parent;
  const projectIds: string[] = [];

  beforeEach(async () => {
    alice = await createParentWithChild();
    bob = await createParentWithChild();

    const { data: aliceProj } = await admin
      .from("projects")
      .insert({ pseudonym_id: alice.pseudonymId, name: "Alice's game" })
      .select("id")
      .single();
    projectIds.push(aliceProj!.id);

    const { data: bobProj } = await admin
      .from("projects")
      .insert({ pseudonym_id: bob.pseudonymId, name: "Bob's game" })
      .select("id")
      .single();
    projectIds.push(bobProj!.id);
  });

  afterEach(async () => {
    for (const id of projectIds) {
      await admin.from("projects").delete().eq("id", id);
    }
    projectIds.length = 0;
    for (const p of [alice, bob]) {
      await admin.from("user_pseudonyms").delete().eq("child_profile_id", p.childProfileId);
      await admin.from("child_profiles").delete().eq("id", p.childProfileId);
      await admin.from("accounts").delete().eq("id", p.accountId);
      await admin.auth.admin.deleteUser(p.authUserId);
    }
  });

  it("authed parent reads own projects via JWT pseudonym_id claim", async () => {
    const { client } = await authedClient(alice.email);

    const { data, error } = await client.from("projects").select("name");

    expect(error).toBeNull();
    expect(data?.map((row) => row.name)).toEqual(["Alice's game"]);
  });

  it("RLS hides other parents' projects", async () => {
    const { client } = await authedClient(alice.email);

    const { data } = await client
      .from("projects")
      .select("name")
      .eq("pseudonym_id", bob.pseudonymId);

    expect(data).toEqual([]);
  });
});
