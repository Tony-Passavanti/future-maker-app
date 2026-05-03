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

test("editor saves platformer config changes and reloads them", async ({
  page,
}) => {
  const email = `day6-config-${randomUUID()}@fms.local`;
  await signUpAndOnboard(page, email);

  await page.goto("/my-games");
  await page.getByRole("button", { name: /new game/i }).click();
  await expect(page).toHaveURL(/\/games\/[0-9a-f-]+$/);

  const preview = page.getByTestId("editor-preview-pane");
  const levelName = page.getByLabel("Level 1 name");

  await expect(
    preview.getByText("Level 1 - Press Space to start"),
  ).toBeVisible();

  await levelName.fill("Crystal Cove");

  await expect(
    preview.getByText("Crystal Cove - Press Space to start"),
  ).toBeVisible();

  await page.getByRole("button", { name: "Save" }).click();
  await expect(
    page.getByTestId("editor-chatty-pane").getByText("Saved", {
      exact: true,
    }),
  ).toBeVisible();

  await page.reload();

  await expect(levelName).toHaveValue("Crystal Cove");
  await expect(
    preview.getByText("Crystal Cove - Press Space to start"),
  ).toBeVisible();
});
