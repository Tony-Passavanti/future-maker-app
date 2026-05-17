import { expect, test } from "@playwright/test";

const publicAuthPages = [
  { path: "/signup", heading: "Create an account" },
  { path: "/login", heading: "Sign in" },
] as const;

for (const { path, heading } of publicAuthPages) {
  test(`public auth route ${path} renders directly`, async ({ page }) => {
    const response = await page.goto(path);

    expect(response?.status(), `${path} should not resolve to 404`).toBe(200);
    await expect(page).toHaveURL(path);
    await expect(page.locator('[data-slot="card-title"]')).toHaveText(heading);
    await expect(page.getByLabel("Email")).toBeVisible();
  });
}
