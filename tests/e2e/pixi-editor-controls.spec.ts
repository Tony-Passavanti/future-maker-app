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

test("updates player speed in the live Pixi preview", async ({ page }) => {
  const email = `pixi-editor-controls-${randomUUID()}@fms.local`;
  await signUpAndOnboard(page, email);

  await page.goto("/my-games");
  await page.getByRole("button", { name: /new game/i }).click();
  await expect(page).toHaveURL(/\/games\/[0-9a-f-]+$/);

  const previewHost = page.getByTestId("game-engine-canvas-host");
  await expect(previewHost).toHaveAttribute("data-player-speed", "220");
  await expect(previewHost).toHaveAttribute("data-player-jump-height", "64");

  await page.getByLabel("Player speed").fill("320");
  await expect(previewHost).toHaveAttribute("data-player-speed", "320");

  await page.getByLabel("Player jump height").fill("96");
  await expect(previewHost).toHaveAttribute("data-player-jump-height", "96");
});
