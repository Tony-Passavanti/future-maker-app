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

  // Auth cookies must be session-only: browser-close signs the parent out.
  // Playwright returns `expires = -1` for session cookies.
  const authCookies = (await page.context().cookies()).filter(
    (c) =>
      c.name.startsWith("sb-") &&
      c.name.includes("auth-token") &&
      !c.name.endsWith("code-verifier"),
  );
  expect(authCookies.length).toBeGreaterThan(0);
  for (const c of authCookies) {
    expect(c.expires, `cookie ${c.name} should be session-only`).toBe(-1);
  }
});

test("signup page links to login for visitors who already have an account", async ({
  page,
}) => {
  await page.goto("/signup");
  const loginLink = page.getByRole("link", { name: /sign in/i });
  await expect(loginLink).toBeVisible();
  await loginLink.click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByLabel("Email")).toBeVisible();
});
