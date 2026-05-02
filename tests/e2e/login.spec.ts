import { randomUUID } from "node:crypto";

import { expect, test } from "@playwright/test";

test("existing onboarded parent signs in and lands on /my-account", async ({
  page,
  context,
}) => {
  const email = `e2e-${randomUUID()}@fms.local`;
  const password = "correct-horse-battery-staple";

  // Fixture: sign up + onboard so the parent has a child profile.
  await page.goto("/signup");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: /sign up/i }).click();
  await expect(page).toHaveURL(/\/onboarding$/);
  await page.getByLabel(/child.s display name/i).fill("Ada");
  await page.getByLabel(/birth year/i).selectOption("2014");
  await page.getByRole("button", { name: /continue/i }).click();
  await expect(page).toHaveURL(/\/my-account$/);

  // Sign the parent out by clearing cookies — mirrors closing the browser,
  // since auth cookies are session-only (see tests/e2e/signup.spec.ts).
  await context.clearCookies();

  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: /sign in/i }).click();

  await expect(page).toHaveURL(/\/my-account$/);
  await expect(page.getByText("Ada")).toBeVisible();
});

test("login page links to signup for visitors without an account", async ({
  page,
}) => {
  await page.goto("/login");
  const signupLink = page.getByRole("link", { name: /sign up/i });
  await expect(signupLink).toBeVisible();
  await signupLink.click();
  await expect(page).toHaveURL(/\/signup$/);
  await expect(page.getByLabel("Email")).toBeVisible();
});

test("bad credentials clear the form and show an invalid credentials message", async ({
  page,
}) => {
  await page.goto("/login");

  await page.getByLabel("Email").fill(`missing-${randomUUID()}@fms.local`);
  await page.getByLabel("Password").fill("wrong-password");
  await page.getByRole("button", { name: /sign in/i }).click();

  await expect(page).toHaveURL(/\/login$/);
  await expect(
    page.getByText("The email or password was incorrect."),
  ).toBeVisible();
  await expect(page.getByLabel("Email")).toHaveValue("");
  await expect(page.getByLabel("Password")).toHaveValue("");
});
