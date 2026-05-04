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

test("enters and exits V1 play mode", async ({ page }) => {
  const email = `new-engine-play-mode-${randomUUID()}@fms.local`;
  await signUpAndOnboard(page, email);

  await page.goto("/my-games");
  await page.getByRole("button", { name: /new game/i }).click();
  await expect(page).toHaveURL(/\/games\/[0-9a-f-]+$/);

  await expect(
    page.getByRole("complementary", { name: "Game properties" }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Play", exact: true }).click();

  await expect(
    page.getByRole("complementary", { name: "Game properties" }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("complementary", { name: "Play mode" }),
  ).toBeVisible();
  await expect(page.getByLabel("Playable V1 game preview")).toHaveAttribute(
    "data-mode",
    "play",
  );

  await page.getByRole("button", { name: "Edit", exact: true }).click();

  await expect(
    page.getByRole("complementary", { name: "Game properties" }),
  ).toBeVisible();
  await expect(page.getByLabel("Playable V1 game preview")).toHaveAttribute(
    "data-mode",
    "edit",
  );
});
