import { randomUUID } from "node:crypto";

import { afterEach, beforeEach, describe, expect, test } from "vitest";

import { closeSessionForUser } from "./closeSession";
import { openSessionForUser } from "./openSession";
import { DEFAULT_PLATFORMER_CONFIG } from "../platformer/defaultConfig";
import { createAdminClient } from "../test/supabaseAdmin";

const admin = createAdminClient();
const password = "correct-horse-battery-staple";

type Parent = {
  authUserId: string;
  accountId: string;
  childProfileId: string;
  pseudonymId: string;
  projectId: string;
};

async function createParentWithProject(label: string): Promise<Parent> {
  const email = `g3-${label}-${randomUUID()}@fms.local`;
  const { data: userData, error: userError } =
    await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
  if (userError || !userData.user) {
    throw new Error(`createUser failed: ${userError?.message}`);
  }

  const { data: account, error: accountError } = await admin
    .from("accounts")
    .insert({ auth_user_id: userData.user.id, email })
    .select("id")
    .single();
  if (accountError || !account) {
    throw new Error(`insert account failed: ${accountError?.message}`);
  }

  const { data: child, error: childError } = await admin
    .from("child_profiles")
    .insert({
      account_id: account.id,
      display_name: "Ada",
      age_bracket: "10-12",
      birth_year: 2014,
    })
    .select("id")
    .single();
  if (childError || !child) {
    throw new Error(`insert child failed: ${childError?.message}`);
  }

  const { data: pseudo, error: pseudoError } = await admin
    .from("user_pseudonyms")
    .insert({ child_profile_id: child.id })
    .select("pseudonym_id")
    .single();
  if (pseudoError || !pseudo) {
    throw new Error(`insert pseudonym failed: ${pseudoError?.message}`);
  }

  await admin.auth.admin.updateUserById(userData.user.id, {
    app_metadata: { active_child_profile_id: child.id },
  });

  const { data: project, error: projectError } = await admin
    .from("projects")
    .insert({
      pseudonym_id: pseudo.pseudonym_id,
      name: `${label} project`,
      genre: "platformer",
      template_id: "platformer-v1",
      game_state: DEFAULT_PLATFORMER_CONFIG,
    })
    .select("id")
    .single();
  if (projectError || !project) {
    throw new Error(`insert project failed: ${projectError?.message}`);
  }

  return {
    authUserId: userData.user.id,
    accountId: account.id,
    childProfileId: child.id,
    pseudonymId: pseudo.pseudonym_id,
    projectId: project.id,
  };
}

describe("session lifecycle", () => {
  let alice: Parent;
  let bob: Parent;

  beforeEach(async () => {
    alice = await createParentWithProject("alice");
    bob = await createParentWithProject("bob");
  });

  afterEach(async () => {
    for (const parent of [alice, bob]) {
      await admin
        .from("sessions")
        .delete()
        .eq("project_id", parent.projectId);
      await admin.from("projects").delete().eq("id", parent.projectId);
      await admin
        .from("user_pseudonyms")
        .delete()
        .eq("child_profile_id", parent.childProfileId);
      await admin
        .from("child_profiles")
        .delete()
        .eq("id", parent.childProfileId);
      await admin.from("accounts").delete().eq("id", parent.accountId);
      await admin.auth.admin.deleteUser(parent.authUserId);
    }
  });

  test("opens a session row for the active child's project", async () => {
    const result = await openSessionForUser(admin, {
      authUserId: alice.authUserId,
      activeChildId: alice.childProfileId,
      projectId: alice.projectId,
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const { data: row } = await admin
      .from("sessions")
      .select("id, pseudonym_id, project_id, started_at, ended_at")
      .eq("id", result.sessionId)
      .single();

    expect(row?.pseudonym_id).toBe(alice.pseudonymId);
    expect(row?.project_id).toBe(alice.projectId);
    expect(row?.started_at).toBeTruthy();
    expect(row?.ended_at).toBeNull();
  });

  test("rejects opening a session on another child's project", async () => {
    const result = await openSessionForUser(admin, {
      authUserId: alice.authUserId,
      activeChildId: alice.childProfileId,
      projectId: bob.projectId,
    });

    expect(result).toEqual({ ok: false, error: "Project not found." });

    const { count } = await admin
      .from("sessions")
      .select("*", { count: "exact", head: true })
      .eq("project_id", bob.projectId);
    expect(count).toBe(0);
  });

  test("closes the session by setting ended_at", async () => {
    const opened = await openSessionForUser(admin, {
      authUserId: alice.authUserId,
      activeChildId: alice.childProfileId,
      projectId: alice.projectId,
    });
    if (!opened.ok) throw new Error("open failed");

    const result = await closeSessionForUser(admin, {
      authUserId: alice.authUserId,
      activeChildId: alice.childProfileId,
      sessionId: opened.sessionId,
    });

    expect(result).toEqual({ ok: true });

    const { data: row } = await admin
      .from("sessions")
      .select("ended_at")
      .eq("id", opened.sessionId)
      .single();
    expect(row?.ended_at).toBeTruthy();
  });

  test("close is idempotent: a second close does not overwrite ended_at", async () => {
    const opened = await openSessionForUser(admin, {
      authUserId: alice.authUserId,
      activeChildId: alice.childProfileId,
      projectId: alice.projectId,
    });
    if (!opened.ok) throw new Error("open failed");

    await closeSessionForUser(admin, {
      authUserId: alice.authUserId,
      activeChildId: alice.childProfileId,
      sessionId: opened.sessionId,
    });
    const { data: firstClose } = await admin
      .from("sessions")
      .select("ended_at")
      .eq("id", opened.sessionId)
      .single();

    // Wait so a re-write would be detectable.
    await new Promise((r) => setTimeout(r, 10));

    const second = await closeSessionForUser(admin, {
      authUserId: alice.authUserId,
      activeChildId: alice.childProfileId,
      sessionId: opened.sessionId,
    });
    expect(second).toEqual({ ok: true });

    const { data: secondClose } = await admin
      .from("sessions")
      .select("ended_at")
      .eq("id", opened.sessionId)
      .single();
    expect(secondClose?.ended_at).toBe(firstClose?.ended_at);
  });

  test("rejects closing another child's session", async () => {
    const bobOpened = await openSessionForUser(admin, {
      authUserId: bob.authUserId,
      activeChildId: bob.childProfileId,
      projectId: bob.projectId,
    });
    if (!bobOpened.ok) throw new Error("open failed");

    const result = await closeSessionForUser(admin, {
      authUserId: alice.authUserId,
      activeChildId: alice.childProfileId,
      sessionId: bobOpened.sessionId,
    });

    expect(result).toEqual({ ok: false, error: "Session not found." });

    const { data: row } = await admin
      .from("sessions")
      .select("ended_at")
      .eq("id", bobOpened.sessionId)
      .single();
    expect(row?.ended_at).toBeNull();
  });
});
