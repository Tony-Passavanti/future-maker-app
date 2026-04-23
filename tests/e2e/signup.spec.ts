import { randomUUID } from "node:crypto";

import { expect, test } from "@playwright/test";

test("new parent signs up and lands on /onboarding", async ({ page }) => {
  const email = `e2e-${randomUUID()}@fms.local`;
  const password = "correct-horse-battery-staple";

  await page.goto("/signup");

  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: /sign up/i }).click();

  await expect(page).toHaveURL(/\/onboarding$/);
});
