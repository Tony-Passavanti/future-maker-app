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

test("owner clicks game card and lands on the Pixi editor shell", async ({
  page,
}) => {
  const email = `e5-${randomUUID()}@fms.local`;
  await signUpAndOnboard(page, email);

  await page.goto("/my-games");
  await page.getByRole("button", { name: /new game/i }).click();
  await expect(page).toHaveURL(/\/games\/[0-9a-f-]+$/);

  await expect(
    page.getByRole("region", { name: "Pixi JSON game editor" }),
  ).toBeVisible();
  await expect(page.getByLabel("Playable Pixi game preview")).toBeVisible();
  await expect(page.getByTestId("editor-chatty-pane")).toHaveCount(0);

  // Card on /my-games is a link back to the same project.
  await page.goto("/my-games");
  await page
    .locator("[data-slot='card-title']")
    .getByText("Adventure 1")
    .click();
  await expect(page).toHaveURL(/\/games\/[0-9a-f-]+$/);
  await expect(
    page.getByRole("region", { name: "Pixi JSON game editor" }),
  ).toBeVisible();
});

test("malformed game id returns 404 instead of a server error", async ({
  page,
}) => {
  const email = `e5-bad-id-${randomUUID()}@fms.local`;
  await signUpAndOnboard(page, email);

  await page.goto("/games/not-a-uuid");
  await expect(page.getByRole("heading", { name: "404" })).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "This page could not be found." }),
  ).toBeVisible();
});

test("non-owner visiting /games/[id] gets 404 (RLS hides the row)", async ({
  page,
}) => {
  // Set up parent A with a project, then sign in as parent B and try to visit
  // parent A's project URL directly.
  const aliceEmail = `e5-alice-${randomUUID()}@fms.local`;
  await signUpAndOnboard(page, aliceEmail);

  await page.goto("/my-games");
  await page.getByRole("button", { name: /new game/i }).click();
  await expect(page).toHaveURL(/\/games\/([0-9a-f-]+)$/);
  const aliceProjectUrl = page.url();

  // Sign Alice out via the header dropdown so we can sign in as Bob.
  await page
    .getByRole("banner")
    .getByRole("button", { name: /account menu/i })
    .click();
  await page.getByRole("menuitem", { name: /sign out/i }).click();
  await expect(page).toHaveURL(/\/login$/);

  const bobEmail = `e5-bob-${randomUUID()}@fms.local`;
  await signUpAndOnboard(page, bobEmail);

  await page.goto(aliceProjectUrl);
  await expect(page.getByRole("heading", { name: "404" })).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "This page could not be found." }),
  ).toBeVisible();
});
