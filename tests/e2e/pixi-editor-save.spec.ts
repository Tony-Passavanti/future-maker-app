import { randomUUID } from "node:crypto";

import { expect, test } from "@playwright/test";

const password = "correct-horse-battery-staple";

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

test("persists Chatty player speed changes after reload", async ({ page }) => {
  const email = `pixi-editor-save-${randomUUID()}@fms.local`;
  await signUpAndOnboard(page, email);

  await page.goto("/my-games");
  await page.getByRole("button", { name: /new game/i }).click();
  await expect(page).toHaveURL(/\/games\/[0-9a-f-]+$/);
  await expect(page.getByTestId("editor-session-id")).toHaveAttribute(
    "data-session-id",
    /[0-9a-f-]+/,
  );

  const previewHost = page.getByTestId("game-engine-canvas-host");
  await expect(previewHost).toHaveAttribute("data-player-speed", "220");

  const chatty = page.getByTestId("editor-chatty-pane");
  await chatty.getByLabel("Message Chatty").fill("Make the character faster");
  await chatty.getByRole("button", { name: "Send" }).click();
  await expect(
    chatty.getByText("I made the character move faster.", { exact: true }),
  ).toBeVisible();
  await expect(previewHost).toHaveAttribute("data-player-speed", "275");

  await page.reload();
  await expect(previewHost).toHaveAttribute("data-player-speed", "275");
});
