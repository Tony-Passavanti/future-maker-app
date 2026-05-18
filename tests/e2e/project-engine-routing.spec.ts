import { randomUUID } from "node:crypto";
import { loadEnvFile } from "node:process";

import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

import { DEFAULT_PLATFORMER_CONFIG } from "../../lib/platformer/defaultConfig";

try {
  loadEnvFile(".env.local");
} catch {
  // optional in CI
}

const password = "correct-horse-battery-staple";

function adminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}

async function signUpAndOnboard(
  page: import("@playwright/test").Page,
  email: string,
) {
  await page.goto("/signup");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: /sign up/i }).click();
  await expect(page).toHaveURL(/\/onboarding$/);
  await page.getByLabel(/child.s display name/i).fill("Ada");
  await page.getByLabel(/birth year/i).selectOption("2014");
  await page.getByRole("button", { name: /continue/i }).click();
  await expect(page).toHaveURL(/\/my-account$/);
}

async function pseudonymForEmail(email: string) {
  const admin = adminClient();
  const { data: account, error: accountError } = await admin
    .from("accounts")
    .select("id")
    .eq("email", email)
    .single();
  if (accountError || !account) {
    throw new Error(accountError?.message ?? "Account not found.");
  }

  const { data: child, error: childError } = await admin
    .from("child_profiles")
    .select("id")
    .eq("account_id", account.id)
    .single();
  if (childError || !child) {
    throw new Error(childError?.message ?? "Child profile not found.");
  }

  const { data: pseudonym, error: pseudonymError } = await admin
    .from("user_pseudonyms")
    .select("pseudonym_id")
    .eq("child_profile_id", child.id)
    .single();
  if (pseudonymError || !pseudonym) {
    throw new Error(pseudonymError?.message ?? "Pseudonym not found.");
  }

  return pseudonym.pseudonym_id;
}

async function createPlatformerProjectForEmail(email: string) {
  const admin = adminClient();
  const pseudonymId = await pseudonymForEmail(email);
  const { data, error } = await admin
    .from("projects")
    .insert({
      pseudonym_id: pseudonymId,
      name: "Legacy Platformer",
      genre: "platformer",
      template_id: "platformer-v1",
      game_state: DEFAULT_PLATFORMER_CONFIG,
    })
    .select("id")
    .single();
  if (error || !data) {
    throw new Error(error?.message ?? "Platformer project was not created.");
  }

  return data.id;
}

async function createUntaggedLegacyProjectForEmail(email: string) {
  const admin = adminClient();
  const pseudonymId = await pseudonymForEmail(email);
  const { data, error } = await admin
    .from("projects")
    .insert({
      pseudonym_id: pseudonymId,
      name: "Untagged Legacy Platformer",
      genre: "freeform",
      template_id: null,
      game_state: DEFAULT_PLATFORMER_CONFIG,
    })
    .select("id")
    .single();
  if (error || !data) {
    throw new Error(
      error?.message ?? "Untagged legacy project was not created.",
    );
  }

  return data.id;
}

test("opens Pixi and Platformer projects in their matching editors", async ({
  page,
}) => {
  const email = `project-engine-routing-${randomUUID()}@fms.local`;
  await signUpAndOnboard(page, email);
  const platformerProjectId = await createPlatformerProjectForEmail(email);
  const untaggedLegacyProjectId =
    await createUntaggedLegacyProjectForEmail(email);

  await page.goto("/my-games");
  await page.getByRole("button", { name: /new game/i }).click();
  await expect(page).toHaveURL(/\/games\/[0-9a-f-]+$/);
  const pixiProjectId = page.url().split("/").at(-1)!;

  await expect(
    page.getByRole("region", { name: "Pixi JSON game editor" }),
  ).toBeVisible();
  await expect(page.getByLabel("Playable Pixi game preview")).toBeVisible();
  await expect(page.getByTestId("editor-preview-pane")).toHaveCount(0);

  await page.goto(`/games/${platformerProjectId}`);

  await expect(page.getByTestId("editor-preview-pane")).toBeVisible();
  await expect(page.getByTestId("platformer-canvas")).toBeVisible();
  await expect(page.getByTestId("editor-chatty-pane")).toBeVisible();
  await expect(page.getByText("Manual tuning")).toHaveCount(0);
  await expect(page.getByLabel("Level 1 name")).toHaveCount(0);
  await expect(page.getByLabel("Character color")).toHaveCount(0);
  await expect(
    page.getByRole("region", { name: "Pixi JSON game editor" }),
  ).toHaveCount(0);

  await page.goto(`/games/${untaggedLegacyProjectId}`);

  await expect(page.getByTestId("editor-preview-pane")).toBeVisible();
  await expect(page.getByTestId("platformer-canvas")).toBeVisible();
  await expect(page.getByTestId("editor-chatty-pane")).toBeVisible();
  await expect(page.getByText("Manual tuning")).toHaveCount(0);
  await expect(page.getByLabel("Level 1 name")).toHaveCount(0);
  await expect(page.getByLabel("Character color")).toHaveCount(0);
  await expect(
    page.getByRole("region", { name: "Pixi JSON game editor" }),
  ).toHaveCount(0);

  await page.goto(`/games/${pixiProjectId}`);

  await expect(
    page.getByRole("region", { name: "Pixi JSON game editor" }),
  ).toBeVisible();
  await expect(page.getByLabel("Playable Pixi game preview")).toBeVisible();
  await expect(page.getByTestId("editor-preview-pane")).toHaveCount(0);
});
