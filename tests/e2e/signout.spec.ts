import { randomUUID } from "node:crypto";

import { expect, test } from "@playwright/test";

async function signUpAndOnboard(page: import("@playwright/test").Page) {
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
}

test("parent on /my-account signs out and is redirected to /login; protected routes are gone too", async ({
  page,
}) => {
  await signUpAndOnboard(page);

  // Sign-out lives in the app shell header dropdown, not on the page body.
  const header = page.getByRole("banner");
  await expect(
    page.locator("main").getByRole("button", { name: /sign out/i }),
  ).toHaveCount(0);
  await header.getByRole("button", { name: /account menu/i }).click();
  await page.getByRole("menuitem", { name: /sign out/i }).click();

  // Proxy sends signed-out visitors to /login for any protected route.
  await expect(page).toHaveURL(/\/login$/);

  // Session really gone: revisiting a protected route still bounces to /login.
  await page.goto("/my-games");
  await expect(page).toHaveURL(/\/login$/);
});

test("parent can sign out using only the keyboard", async ({ page }) => {
  await signUpAndOnboard(page);

  const trigger = page
    .getByRole("banner")
    .getByRole("button", { name: /account menu/i });
  await trigger.focus();
  await page.keyboard.press("Enter");

  const signOutItem = page.getByRole("menuitem", { name: /sign out/i });
  await expect(signOutItem).toBeFocused();
  await page.keyboard.press("Enter");

  await expect(page).toHaveURL(/\/login$/);
});
