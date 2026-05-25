import { randomUUID } from "node:crypto";
import { loadEnvFile } from "node:process";

import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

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

test("New Game modal classifies retry prompts and creates supported starter games", async ({
  page,
}) => {
  const email = `e4-${randomUUID()}@fms.local`;
  await signUpAndOnboard(page, email);

  await page.goto("/my-games");
  await expect(page.getByText("Ready to make your first game?")).toBeVisible();

  await page.getByRole("button", { name: /new game/i }).click();
  const dialog = page.getByRole("dialog", { name: /start a new game/i });
  await expect(dialog).toBeVisible();

  await dialog.getByLabel(/game name/i).fill("Teddy Rescue");
  await dialog
    .getByLabel(/starter prompt/i)
    .fill("make a bunny jump over puddles and get stars");
  await dialog.getByRole("button", { name: /create game/i }).click();

  await expect(
    dialog.getByText("deferred_with_substitute", { exact: true }),
  ).toBeVisible();
  await expect(
    dialog.getByText("platformer-obstacle", { exact: true }),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/my-games$/);

  await dialog
    .getByLabel(/starter prompt/i)
    .fill("a fairy adventure where i save a lost teddy bear");
  await dialog.getByRole("button", { name: /create game/i }).click();

  await expect(page).toHaveURL(/\/games\/[0-9a-f-]+$/);
  await page.goto("/my-games");
  await expect(
    page.locator("[data-slot='card-title']").getByText("Teddy Rescue"),
  ).toBeVisible();
});

test("New Game modal creates named V1 projects", async ({ page }) => {
  const email = `e4-multi-${randomUUID()}@fms.local`;
  await signUpAndOnboard(page, email);

  await page.goto("/my-games");
  await page.getByRole("button", { name: /new game/i }).click();
  let dialog = page.getByRole("dialog", { name: /start a new game/i });
  await dialog.getByLabel(/game name/i).fill("Teddy Rescue 1");
  await dialog
    .getByLabel(/starter prompt/i)
    .fill("a fairy adventure where i save a lost teddy bear");
  await dialog.getByRole("button", { name: /create game/i }).click();
  await expect(page).toHaveURL(/\/games\/[0-9a-f-]+$/);

  await page.goto("/my-games");
  await page.getByRole("button", { name: /new game/i }).click();
  dialog = page.getByRole("dialog", { name: /start a new game/i });
  await dialog.getByLabel(/game name/i).fill("Teddy Rescue 2");
  await dialog
    .getByLabel(/starter prompt/i)
    .fill("a fairy adventure where i save a lost teddy bear");
  await dialog.getByRole("button", { name: /create game/i }).click();
  await expect(page).toHaveURL(/\/games\/[0-9a-f-]+$/);

  await page.goto("/my-games");
  await expect(
    page.locator("[data-slot='card-title']").getByText("Teddy Rescue 1"),
  ).toBeVisible();
  await expect(
    page.locator("[data-slot='card-title']").getByText("Teddy Rescue 2"),
  ).toBeVisible();

  // Sanity-check both rows exist server-side.
  const admin = adminClient();
  const { data: account } = await admin
    .from("accounts")
    .select("id")
    .eq("email", email)
    .single();
  const { data: child } = await admin
    .from("child_profiles")
    .select("id")
    .eq("account_id", account!.id)
    .single();
  const { data: pseudo } = await admin
    .from("user_pseudonyms")
    .select("pseudonym_id")
    .eq("child_profile_id", child!.id)
    .single();
  const { data: rows } = await admin
    .from("projects")
    .select("id, name, genre, template_id")
    .eq("pseudonym_id", pseudo!.pseudonym_id)
    .order("name");
  const { data: documents } = await admin
    .from("game_documents")
    .select("project_id, current_version_id")
    .in("project_id", rows?.map((row) => row.id) ?? []);
  expect(rows).toEqual([
    {
      id: expect.any(String),
      name: "Teddy Rescue 1",
      genre: "top_down",
      template_id: "new-engine-v1",
    },
    {
      id: expect.any(String),
      name: "Teddy Rescue 2",
      genre: "top_down",
      template_id: "new-engine-v1",
    },
  ]);
  expect(documents).toHaveLength(2);
  expect(
    documents?.every((document) => document.current_version_id !== null),
  ).toBe(true);
});
