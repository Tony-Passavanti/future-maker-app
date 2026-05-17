import { randomUUID } from "node:crypto";

import { expect, test } from "@playwright/test";

const password = "correct-horse-battery-staple";
test.skip(
  true,
  "Platformer editor polish E2E is retired on the new-engine route branch.",
);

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

test("editor save shows a success toast", async ({ page }) => {
  const email = `g6-polish-${randomUUID()}@fms.local`;
  await signUpAndOnboard(page, email);

  await page.goto("/my-games");
  await page.getByRole("button", { name: /new game/i }).click();
  await expect(page).toHaveURL(/\/games\/[0-9a-f-]+$/);

  await page.getByLabel("Level 1 name").fill("Toast Town");
  await page.getByRole("button", { name: "Save" }).click();

  const toast = page.getByText("Game saved");
  await expect(toast).toBeVisible();
  await expect(toast).toHaveCSS("color", "rgb(45, 107, 184)");
});
