import { expect, test } from "@playwright/test";

const publicAuthPages = [
  {
    path: "/signup",
    heading: "Create an account",
    supportingCopy: "Build game ideas with AI in a parent-guided workspace.",
  },
  {
    path: "/login",
    heading: "Sign in",
    supportingCopy: "Return to your child profile and keep building.",
  },
] as const;

for (const { path, heading, supportingCopy } of publicAuthPages) {
  test(`public auth route ${path} renders directly`, async ({ page }) => {
    const response = await page.goto(path);

    expect(response?.status(), `${path} should not resolve to 404`).toBe(200);
    await expect(page).toHaveURL(path);
    await expect(page.locator('[data-slot="card-title"]')).toHaveText(heading);
    await expect(page.getByLabel("Email")).toBeVisible();
  });

  test(`public auth route ${path} renders polished entry copy`, async ({
    page,
  }) => {
    await page.goto(path);

    await expect(page.getByText(supportingCopy)).toBeVisible();
    await expect(page.getByText("Parent-managed")).toBeVisible();
  });
}
