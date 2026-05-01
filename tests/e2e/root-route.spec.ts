import { randomUUID } from "node:crypto";

import { expect, test } from "@playwright/test";

const password = "correct-horse-battery-staple";

test("unauthenticated visitor to / is redirected to /login", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/login$/);
});

test("authenticated parent without a child profile visiting / lands on /onboarding", async ({
  page,
}) => {
  const email = `root-route-${randomUUID()}@fms.local`;

  await page.goto("/signup");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: /sign up/i }).click();
  await expect(page).toHaveURL(/\/onboarding$/);

  await page.goto("/");
  await expect(page).toHaveURL(/\/onboarding$/);
});

test("authenticated parent with an active child visiting / lands on /my-account", async ({
  page,
}) => {
  const email = `root-route-${randomUUID()}@fms.local`;

  await page.goto("/signup");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: /sign up/i }).click();
  await expect(page).toHaveURL(/\/onboarding$/);
  await page.getByLabel(/child.s display name/i).fill("Ada");
  await page.getByLabel(/birth year/i).selectOption("2014");
  await page.getByRole("button", { name: /continue/i }).click();
  await expect(page).toHaveURL(/\/my-account$/);

  await page.goto("/");
  await expect(page).toHaveURL(/\/my-account$/);
});
