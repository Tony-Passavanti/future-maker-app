import { randomUUID } from "node:crypto";

import { expect, test } from "@playwright/test";

test("after onboarding, parent sees child card on /my-account and Play navigates to /my-games", async ({
  page,
}) => {
  const email = `e2e-${randomUUID()}@fms.local`;
  const password = "correct-horse-battery-staple";
  const childName = `Ada-${randomUUID().slice(0, 8)}`;

  await page.goto("/signup");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: /sign up/i }).click();

  await expect(page).toHaveURL(/\/onboarding$/);

  await page.getByLabel(/child.s display name/i).fill(childName);
  await page.getByLabel(/birth year/i).selectOption("2014");
  await page.getByRole("button", { name: /continue/i }).click();

  await expect(page).toHaveURL(/\/my-account$/);
  await expect(page.getByText(childName)).toBeVisible();

  await page.getByRole("link", { name: /play/i }).click();
  await expect(page).toHaveURL(/\/my-games$/);
});
