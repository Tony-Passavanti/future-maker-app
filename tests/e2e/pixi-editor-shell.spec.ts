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

test("opens a Pixi game editor shell", async ({ page }) => {
  const email = `pixi-editor-shell-${randomUUID()}@fms.local`;
  await signUpAndOnboard(page, email);

  await page.goto("/my-games");
  await page.getByRole("button", { name: /new game/i }).click();
  await expect(page).toHaveURL(/\/games\/[0-9a-f-]+$/);

  await expect(
    page.getByRole("region", { name: "Pixi JSON game editor" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Forest Crossing Adventure" }),
  ).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Pixi game preview" }),
  ).toBeVisible();
  await expect(page.getByLabel("Playable Pixi game preview")).toBeVisible();
  await expect(
    page.getByRole("complementary", { name: "Pixi game changes" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Change with Chatty" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Play", exact: true }),
  ).toBeVisible();
  await expect(page.getByTestId("editor-chatty-pane")).toBeVisible();
});
