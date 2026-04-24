import { randomUUID } from "node:crypto";

import { expect, test } from "@playwright/test";

test("unauthenticated visitor to /my-games is redirected to /login", async ({
  page,
}) => {
  await page.goto("/my-games");
  await expect(page).toHaveURL(/\/login$/);
});

test("authenticated parent without a child profile visiting /my-games is redirected to /onboarding", async ({
  page,
}) => {
  const email = `e2e-${randomUUID()}@fms.local`;
  const password = "correct-horse-battery-staple";

  await page.goto("/signup");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: /sign up/i }).click();
  await expect(page).toHaveURL(/\/onboarding$/);

  await page.goto("/my-games");
  await expect(page).toHaveURL(/\/onboarding$/);
});

test("authenticated parent with a child profile can reach /my-games", async ({
  page,
}) => {
  const email = `e2e-${randomUUID()}@fms.local`;
  const password = "correct-horse-battery-staple";

  await page.goto("/signup");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: /sign up/i }).click();
  await expect(page).toHaveURL(/\/onboarding$/);
  await page.getByLabel(/child.s display name/i).fill("Ada");
  await page.getByLabel(/birth year/i).selectOption("2014");
  await page.getByRole("button", { name: /continue/i }).click();
  await expect(page).toHaveURL(/\/my-account$/);

  await page.goto("/my-games");
  await expect(page).toHaveURL(/\/my-games$/);
});
