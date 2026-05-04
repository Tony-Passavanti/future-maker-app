import { randomUUID } from "node:crypto";

import { expect, test } from "@playwright/test";

const password = "correct-horse-battery-staple";
test.skip(
  true,
  "Platformer engine E2E is retired on the new-engine route branch.",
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

test("editor preview mounts the playable platformer engine", async ({
  page,
}) => {
  const email = `day5-${randomUUID()}@fms.local`;
  await signUpAndOnboard(page, email);

  await page.goto("/my-games");
  await page.getByRole("button", { name: /new game/i }).click();
  await expect(page).toHaveURL(/\/games\/[0-9a-f-]+$/);

  const preview = page.getByTestId("editor-preview-pane");
  await expect(preview.getByTestId("platformer-canvas")).toBeVisible();
  await expect(
    preview.getByText("Level 1 - Press Space to start"),
  ).toBeVisible();

  await page.keyboard.press("Space");
  await expect(
    preview.getByText("Level 1 - Press Space to start"),
  ).toBeHidden();
  await expect(preview.getByTestId("platformer-hud")).toContainText("Level 1");
});

test("platformer keyboard controls do not hijack app shell controls", async ({
  page,
}) => {
  const email = `day5-keyboard-${randomUUID()}@fms.local`;
  await signUpAndOnboard(page, email);

  await page.goto("/my-games");
  await page.getByRole("button", { name: /new game/i }).click();
  await expect(page).toHaveURL(/\/games\/[0-9a-f-]+$/);
  await expect(page.getByTestId("platformer-canvas")).toBeVisible();

  const accountMenu = page
    .getByRole("banner")
    .getByRole("button", { name: /account menu/i });
  await accountMenu.focus();
  await expect(accountMenu).toBeFocused();

  await page.keyboard.press("Space");

  await expect(page.getByRole("menuitem", { name: /sign out/i })).toBeVisible();
});
