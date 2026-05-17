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
  "Platformer editor Chatty E2E is retired on the new-engine route branch.",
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

test("applies a character color edit from Chatty and persists it", async ({
  page,
}) => {
  const email = `chatty-f4-${randomUUID()}@fms.local`;
  await signUpAndOnboard(page, email);

  await page.goto("/my-games");
  await page.getByRole("button", { name: /new game/i }).click();
  await expect(page).toHaveURL(/\/games\/[0-9a-f-]+$/);
  const sessionMarker = page.getByTestId("editor-session-id");
  await expect(sessionMarker).toHaveAttribute("data-session-id", /\S+/);
  const sessionId = (await sessionMarker.getAttribute("data-session-id"))!;

  const chatty = page.getByTestId("editor-chatty-pane");
  const colorInput = page.getByLabel("Character color");
  await expect(colorInput).toHaveValue("#f97316");

  await chatty.getByLabel("Message Chatty").fill("make the character blue");
  await chatty.getByRole("button", { name: "Send" }).click();

  await expect(colorInput).toHaveValue("#2563eb");
  await expect(
    chatty.getByText("I changed the character color to blue.", {
      exact: true,
    }),
  ).toBeVisible();

  const { data: interaction } = await adminClient()
    .from("ai_interactions")
    .select("session_id")
    .eq("prompt_text", "make the character blue")
    .order("created_at", { ascending: false })
    .limit(1)
    .single();
  expect(interaction?.session_id).toBe(sessionId);

  await page.reload();
  await expect(colorInput).toHaveValue("#2563eb");
});

test("applies layout edits from Chatty and persists them", async ({ page }) => {
  const email = `chatty-layout-${randomUUID()}@fms.local`;
  await signUpAndOnboard(page, email);

  await page.goto("/my-games");
  await page.getByRole("button", { name: /new game/i }).click();
  await expect(page).toHaveURL(/\/games\/[0-9a-f-]+$/);
  const projectId = page.url().split("/").at(-1)!;
  await expect(page.getByTestId("editor-session-id")).toHaveAttribute(
    "data-session-id",
    /\S+/,
  );

  const chatty = page.getByTestId("editor-chatty-pane");
  await chatty
    .getByLabel("Message Chatty")
    .fill(
      "add coins, platforms, move the door higher, add a level, and give me five lives",
    );
  await chatty.getByRole("button", { name: "Send" }).click();

  await expect(
    chatty.getByText("I made the level feel bigger.", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByTestId("platformer-hud").getByText("Lives 5"),
  ).toBeVisible();

  const { data: project } = await adminClient()
    .from("projects")
    .select("game_state")
    .eq("id", projectId)
    .single();
  const gameState = project?.game_state as {
    rules: { startingLives: number };
    levels: {
      id: string;
      platforms: unknown[];
      collectibles: unknown[];
      goal: { y: number };
    }[];
  };

  expect(gameState.levels).toHaveLength(4);
  expect(gameState.levels[0].collectibles).toHaveLength(4);
  expect(gameState.levels[0].platforms).toHaveLength(5);
  expect(gameState.levels[0].goal.y).toBe(208);
  expect(gameState.rules.startingLives).toBe(5);
  expect(gameState.levels[3]).toMatchObject({
    id: "level-4",
  });
  expect(gameState.levels[3].collectibles).toHaveLength(3);
  expect(gameState.levels[3].platforms).toHaveLength(6);
});
