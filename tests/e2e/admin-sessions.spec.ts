import { randomUUID } from "node:crypto";
import { loadEnvFile } from "node:process";

import { expect, test } from "@playwright/test";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import { encryptSafetyContent } from "../../lib/encryption";

try {
  loadEnvFile(".env.local");
} catch {
  // optional in CI
}

const adminEmail = "admin-e2e@fms.local";
const password = "correct-horse-battery-staple";

type SeededSession = {
  authUserId: string;
  accountId: string;
  childProfileId: string;
  pseudonymId: string;
  projectId: string;
  sessionId: string;
  projectName: string;
};

function adminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}

async function deleteAuthUserByEmail(
  admin: SupabaseClient,
  email: string,
): Promise<void> {
  for (let page = 1; page < 20; page += 1) {
    const { data, error } = await admin.auth.admin.listUsers({
      page,
      perPage: 100,
    });
    if (error) throw new Error(`listUsers failed: ${error.message}`);

    const user = data.users.find(
      (candidate) => candidate.email?.toLowerCase() === email.toLowerCase(),
    );
    if (user) {
      const { error: deleteError } = await admin.auth.admin.deleteUser(user.id);
      if (deleteError) {
        throw new Error(`deleteUser failed: ${deleteError.message}`);
      }
      return;
    }
    if (data.users.length < 100) return;
  }
}

async function createAdminUser(admin: SupabaseClient): Promise<string> {
  await deleteAuthUserByEmail(admin, adminEmail);
  const { data, error } = await admin.auth.admin.createUser({
    email: adminEmail,
    password,
    email_confirm: true,
  });
  if (error || !data.user) {
    throw new Error(`create admin user failed: ${error?.message}`);
  }
  return data.user.id;
}

async function createAuthUser(
  admin: SupabaseClient,
  email: string,
): Promise<string> {
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (error || !data.user) {
    throw new Error(`create auth user failed: ${error?.message}`);
  }
  return data.user.id;
}

async function seedSession(admin: SupabaseClient): Promise<SeededSession> {
  const label = randomUUID().slice(0, 8);
  const email = `admin-list-${label}@fms.local`;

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

  const { data: pseudonym, error: pseudonymError } = await admin
    .from("user_pseudonyms")
    .insert({ child_profile_id: child.id })
    .select("pseudonym_id")
    .single();
  if (pseudonymError || !pseudonym) {
    throw new Error(`insert pseudonym failed: ${pseudonymError?.message}`);
  }

  const projectName = `Admin visible ${label}`;
  const { data: project, error: projectError } = await admin
    .from("projects")
    .insert({
      pseudonym_id: pseudonym.pseudonym_id,
      name: projectName,
      genre: "platformer",
      template_id: "platformer-v1",
    })
    .select("id")
    .single();
  if (projectError || !project) {
    throw new Error(`insert project failed: ${projectError?.message}`);
  }

  const { data: session, error: sessionError } = await admin
    .from("sessions")
    .insert({
      pseudonym_id: pseudonym.pseudonym_id,
      project_id: project.id,
      started_at: "2099-02-01T00:00:00.000Z",
    })
    .select("id")
    .single();
  if (sessionError || !session) {
    throw new Error(`insert session failed: ${sessionError?.message}`);
  }

  const { error: eventError } = await admin.from("events").insert(
    [0, 1].map((index) => ({
      event_type: "admin_e2e_event",
      occurred_at: "2099-02-01T00:00:00.000Z",
      session_id: session.id,
      pseudonym_id: pseudonym.pseudonym_id,
      user_age_bracket: "10-12" as const,
      consent_scope: ["basic_analytics"],
      payload: { index },
    })),
  );
  if (eventError) {
    throw new Error(`insert events failed: ${eventError.message}`);
  }

  return {
    authUserId: userData.user.id,
    accountId: account.id,
    childProfileId: child.id,
    pseudonymId: pseudonym.pseudonym_id,
    projectId: project.id,
    sessionId: session.id,
    projectName,
  };
}

async function cleanupSeed(admin: SupabaseClient, row: SeededSession) {
  await admin
    .from("safety_events")
    .delete()
    .eq("pseudonym_id", row.pseudonymId);
  await admin
    .from("ai_interactions")
    .delete()
    .eq("pseudonym_id", row.pseudonymId);
  await admin.from("events").delete().eq("session_id", row.sessionId);
  await admin.from("sessions").delete().eq("id", row.sessionId);
  await admin.from("projects").delete().eq("id", row.projectId);
  await admin
    .from("user_pseudonyms")
    .delete()
    .eq("child_profile_id", row.childProfileId);
  await admin.from("child_profiles").delete().eq("id", row.childProfileId);
  await admin.from("accounts").delete().eq("id", row.accountId);
  await admin.auth.admin.deleteUser(row.authUserId);
}

async function seedSafetyEvent(admin: SupabaseClient, row: SeededSession) {
  if (!process.env.FMS_SAFETY_ENCRYPTION_KEY) {
    throw new Error("FMS_SAFETY_ENCRYPTION_KEY is required for this test.");
  }

  const safetyEventId = randomUUID();
  const { error: safetyError } = await admin.from("safety_events").insert({
    id: safetyEventId,
    pseudonym_id: row.pseudonymId,
    session_id: row.sessionId,
    guardrail_type: "input_filter",
    layer: "prompt_filter",
    severity: "block",
    trigger_content_encrypted: encryptSafetyContent("draw a scary weapon"),
    trigger_content_hash: "e2e-hash",
    system_response: "Let's keep this game friendly.",
  });
  if (safetyError) {
    throw new Error(`insert safety event failed: ${safetyError.message}`);
  }

  const { error: eventError } = await admin.from("events").insert({
    event_type: "safety_event",
    occurred_at: "2099-02-01T00:02:00.000Z",
    session_id: row.sessionId,
    pseudonym_id: row.pseudonymId,
    user_age_bracket: "10-12",
    consent_scope: ["basic_analytics"],
    payload: { project_id: row.projectId },
    ref_table: "safety_events",
    ref_id: safetyEventId,
  });
  if (eventError) {
    throw new Error(`insert safety event log failed: ${eventError.message}`);
  }
}

async function seedTimelineDetails(admin: SupabaseClient, row: SeededSession) {
  if (!process.env.FMS_SAFETY_ENCRYPTION_KEY) {
    throw new Error("FMS_SAFETY_ENCRYPTION_KEY is required for this test.");
  }

  const aiInteractionId = randomUUID();
  const acceptedImageId = randomUUID();
  const unsupportedId = randomUUID();
  const rejectedImageId = randomUUID();
  const rateLimitedImageId = randomUUID();
  const safetyEventId = randomUUID();

  const { error: aiError } = await admin.from("ai_interactions").insert([
    {
      id: aiInteractionId,
      pseudonym_id: row.pseudonymId,
      session_id: row.sessionId,
      project_id: row.projectId,
      prompt_text: "make the character blue",
      prompt_origin: "free_form",
      response_text: "I made the character blue.",
      model: "claude-sonnet-4-6",
      response_disposition: "accepted",
      edit_delta: { edits: [{ target: "character.color", value: "#2563eb" }] },
      iteration_chain_id: randomUUID(),
    },
    {
      id: acceptedImageId,
      pseudonym_id: row.pseudonymId,
      session_id: row.sessionId,
      project_id: row.projectId,
      prompt_text: "draw a robot sprite",
      prompt_origin: "free_form",
      response_text: "I drew a preview.",
      model: "gpt-image-1",
      response_disposition: "accepted",
      iteration_chain_id: randomUUID(),
    },
    {
      id: unsupportedId,
      pseudonym_id: row.pseudonymId,
      session_id: row.sessionId,
      project_id: row.projectId,
      prompt_text: "add enemies",
      prompt_origin: "free_form",
      response_text: "Sorry, I can't do that quite yet!",
      model: "claude-sonnet-4-6",
      response_disposition: "unsupported",
      iteration_chain_id: randomUUID(),
    },
    {
      id: rejectedImageId,
      pseudonym_id: row.pseudonymId,
      session_id: row.sessionId,
      project_id: row.projectId,
      prompt_text: "draw a unicorn sprite",
      prompt_origin: "free_form",
      response_text: null,
      model: "gpt-image-1",
      response_disposition: "rejected",
      iteration_chain_id: randomUUID(),
    },
    {
      id: rateLimitedImageId,
      pseudonym_id: row.pseudonymId,
      session_id: row.sessionId,
      project_id: row.projectId,
      prompt_text: "draw another sprite",
      prompt_origin: "free_form",
      response_text:
        "You've made a few images quickly. Try another image in a few minutes.",
      model: "gpt-image-1",
      response_disposition: "rate_limited",
      iteration_chain_id: randomUUID(),
    },
  ]);
  if (aiError)
    throw new Error(`insert ai interaction failed: ${aiError.message}`);

  const { error: safetyError } = await admin.from("safety_events").insert({
    id: safetyEventId,
    pseudonym_id: row.pseudonymId,
    session_id: row.sessionId,
    guardrail_type: "input_filter",
    layer: "prompt_filter",
    severity: "block",
    trigger_content_encrypted: encryptSafetyContent("draw a scary weapon"),
    trigger_content_hash: "e2e-hash",
    system_response: "Let's keep this game friendly.",
  });
  if (safetyError) {
    throw new Error(`insert safety event failed: ${safetyError.message}`);
  }

  const { error: eventsError } = await admin.from("events").insert([
    {
      event_type: "ai_interaction",
      occurred_at: "2099-02-01T00:01:00.000Z",
      session_id: row.sessionId,
      pseudonym_id: row.pseudonymId,
      user_age_bracket: "10-12",
      consent_scope: ["basic_analytics", "ai_logging"],
      payload: { project_id: row.projectId },
      ref_table: "ai_interactions",
      ref_id: aiInteractionId,
    },
    {
      event_type: "safety_event",
      occurred_at: "2099-02-01T00:02:00.000Z",
      session_id: row.sessionId,
      pseudonym_id: row.pseudonymId,
      user_age_bracket: "10-12",
      consent_scope: ["basic_analytics"],
      payload: { project_id: row.projectId },
      ref_table: "safety_events",
      ref_id: safetyEventId,
    },
    {
      event_type: "ai_interaction",
      occurred_at: "2099-02-01T00:03:00.000Z",
      session_id: row.sessionId,
      pseudonym_id: row.pseudonymId,
      user_age_bracket: "10-12",
      consent_scope: ["basic_analytics", "ai_logging"],
      payload: { project_id: row.projectId },
      ref_table: "ai_interactions",
      ref_id: acceptedImageId,
    },
    {
      event_type: "ai_interaction",
      occurred_at: "2099-02-01T00:04:00.000Z",
      session_id: row.sessionId,
      pseudonym_id: row.pseudonymId,
      user_age_bracket: "10-12",
      consent_scope: ["basic_analytics", "ai_logging"],
      payload: { project_id: row.projectId },
      ref_table: "ai_interactions",
      ref_id: unsupportedId,
    },
    {
      event_type: "ai_interaction",
      occurred_at: "2099-02-01T00:05:00.000Z",
      session_id: row.sessionId,
      pseudonym_id: row.pseudonymId,
      user_age_bracket: "10-12",
      consent_scope: ["basic_analytics", "ai_logging"],
      payload: { project_id: row.projectId },
      ref_table: "ai_interactions",
      ref_id: rejectedImageId,
    },
    {
      event_type: "ai_interaction",
      occurred_at: "2099-02-01T00:06:00.000Z",
      session_id: row.sessionId,
      pseudonym_id: row.pseudonymId,
      user_age_bracket: "10-12",
      consent_scope: ["basic_analytics", "ai_logging"],
      payload: { project_id: row.projectId },
      ref_table: "ai_interactions",
      ref_id: rateLimitedImageId,
    },
  ]);
  if (eventsError) {
    throw new Error(`insert detail events failed: ${eventsError.message}`);
  }
}

test("allowlisted admin can view recent sessions", async ({ page }) => {
  const admin = adminClient();
  const adminUserId = await createAdminUser(admin);
  const session = await seedSession(admin);
  await seedSafetyEvent(admin, session);

  try {
    await page.goto("/login");
    await page.getByLabel("Email").fill(adminEmail);
    await page.getByLabel("Password").fill(password);
    await page.getByRole("button", { name: /sign in/i }).click();
    await expect(page).toHaveURL(/\/(my-account|onboarding)$/);

    await page.goto("/admin");
    await expect(
      page.getByRole("heading", { name: /session review/i }),
    ).toBeVisible();
    const summary = page.getByRole("region", {
      name: /session review summary/i,
    });
    await expect(summary).toContainText(/Needs review\s*1/);

    const row = page.getByRole("row").filter({ hasText: session.projectName });
    await expect(row).toContainText(session.pseudonymId);
    await expect(row).toContainText("3");
    await expect(row).toContainText("Needs review");
    await expect(
      row.getByRole("link", { name: /Review session/i }),
    ).toBeVisible();
  } finally {
    await cleanupSeed(admin, session);
    await admin.auth.admin.deleteUser(adminUserId);
  }
});

test("allowlisted admin can drill into a session timeline", async ({
  page,
}) => {
  const admin = adminClient();
  const adminUserId = await createAdminUser(admin);
  const session = await seedSession(admin);
  await seedTimelineDetails(admin, session);

  try {
    await page.goto("/login");
    await page.getByLabel("Email").fill(adminEmail);
    await page.getByLabel("Password").fill(password);
    await page.getByRole("button", { name: /sign in/i }).click();
    await expect(page).toHaveURL(/\/(my-account|onboarding)$/);

    await page.goto("/admin");
    const row = page.getByRole("row").filter({ hasText: session.projectName });
    await row.getByRole("link", { name: /Review session/i }).click();

    await expect(page).toHaveURL(
      new RegExp(`/admin/sessions/${session.sessionId}$`),
    );
    await expect(
      page.getByRole("heading", { name: /session detail/i }),
    ).toBeVisible();
    await expect(page.getByText("make the character blue")).toBeVisible();
    await expect(page.getByText("I made the character blue.")).toBeVisible();
    await expect(page.getByText("draw a scary weapon")).toBeVisible();
    await expect(
      page.getByText("Let's keep this game friendly."),
    ).toBeVisible();

    const counts = page.getByRole("region", { name: /response counts/i });
    await expect(counts).toContainText("Successful Edit");
    await expect(counts).toContainText("Successful Image");
    await expect(counts).toContainText("Request not available");
    await expect(counts).toContainText("Image rejected");
    await expect(counts).toContainText("Image gen limit reached");
  } finally {
    await cleanupSeed(admin, session);
    await admin.auth.admin.deleteUser(adminUserId);
  }
});

test("non-admin without an active child sees the admin 404", async ({
  page,
}) => {
  const admin = adminClient();
  const email = `non-admin-${randomUUID()}@fms.local`;
  const userId = await createAuthUser(admin, email);

  try {
    await page.goto("/login");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password").fill(password);
    await page.getByRole("button", { name: /sign in/i }).click();
    await expect(page).toHaveURL(/\/(my-account|onboarding)$/);

    await page.goto("/admin");
    await expect(page).toHaveURL(/\/admin$/);
    await expect(page.locator("body")).toContainText(
      /404|This page could not be found/i,
    );
  } finally {
    await admin.auth.admin.deleteUser(userId);
  }
});
