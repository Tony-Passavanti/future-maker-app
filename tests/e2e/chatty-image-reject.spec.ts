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
test.skip(
  true,
  "Platformer editor Chatty image E2E is retired on the new-engine route branch.",
);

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

async function rejectedAiInteractionsForProject(projectId: string) {
  const admin = adminClient();
  const { data, error } = await admin
    .from("ai_interactions")
    .select("response_disposition")
    .eq("project_id", projectId)
    .eq("response_disposition", "rejected");
  if (error) {
    throw new Error(error.message);
  }
  return data ?? [];
}

async function projectSpriteUrl(projectId: string) {
  const admin = adminClient();
  const { data, error } = await admin
    .from("projects")
    .select("game_state")
    .eq("id", projectId)
    .single();
  if (error) {
    throw new Error(error.message);
  }
  const gameState = data.game_state as {
    character?: { spriteUrl?: string };
  } | null;
  return gameState?.character?.spriteUrl ?? null;
}

test("cancelling an image preview removes the staged byte and logs a rejected ai_interaction", async ({
  page,
}) => {
  const email = `chatty-image-reject-${randomUUID()}@fms.local`;
  await signUpAndOnboard(page, email);

  await page.goto("/my-games");
  await page.getByRole("button", { name: /new game/i }).click();
  await expect(page).toHaveURL(/\/games\/[0-9a-f-]+$/);
  const projectId = page.url().split("/").at(-1)!;

  const chatty = page.getByTestId("editor-chatty-pane");
  await chatty
    .getByLabel("Message Chatty")
    .fill("draw a dragon sprite for my character");
  await chatty.getByRole("button", { name: "Send" }).click();

  const dialog = page.getByRole("dialog", { name: "Generated image preview" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toBeHidden();

  await expect
    .poll(() =>
      rejectedAiInteractionsForProject(projectId).then((r) => r.length),
    )
    .toBe(1);
  expect(await projectSpriteUrl(projectId)).toBeNull();
});
