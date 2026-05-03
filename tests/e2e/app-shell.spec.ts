import { randomUUID } from "node:crypto";

import { expect, test } from "@playwright/test";

test("app shell header shows logo and wordmark on protected pages", async ({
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

  const accountHeader = page.getByRole("banner");
  await expect(accountHeader).toBeVisible();
  await expect(
    accountHeader.locator(
      'img[alt=""][src*="LOGO_ANIMATED_ROCKET.svg"]',
    ),
  ).toBeVisible();
  await expect(
    accountHeader.getByRole("img", { name: "Future Maker Studio" }),
  ).toHaveCount(0);
  await expect(accountHeader.getByText("Future Maker Studio")).toBeVisible();

  await page.goto("/my-games");
  const gamesHeader = page.getByRole("banner");
  await expect(gamesHeader).toBeVisible();
  await expect(
    gamesHeader.locator('img[alt=""][src*="LOGO_ANIMATED_ROCKET.svg"]'),
  ).toBeVisible();
  await expect(
    gamesHeader.getByRole("img", { name: "Future Maker Studio" }),
  ).toHaveCount(0);
  await expect(gamesHeader.getByText("Future Maker Studio")).toBeVisible();
});
