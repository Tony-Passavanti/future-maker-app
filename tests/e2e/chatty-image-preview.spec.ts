import { randomUUID } from "node:crypto";

import { expect, test } from "@playwright/test";

const password = "correct-horse-battery-staple";
test.skip(
  true,
  "Platformer editor Chatty image E2E is retired on the new-engine route branch.",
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

test("opens a generated image preview without applying it", async ({
  page,
}) => {
  const email = `chatty-image-${randomUUID()}@fms.local`;
  await signUpAndOnboard(page, email);

  await page.goto("/my-games");
  await page.getByRole("button", { name: /new game/i }).click();
  await expect(page).toHaveURL(/\/games\/[0-9a-f-]+$/);

  const chatty = page.getByTestId("editor-chatty-pane");
  await expect(page.getByLabel("Character color")).toHaveValue("#f97316");

  await chatty
    .getByLabel("Message Chatty")
    .fill("draw a dragon sprite for my character");
  await chatty.getByRole("button", { name: "Send" }).click();

  const dialog = page.getByRole("dialog", { name: "Generated image preview" });
  await expect(dialog).toBeVisible();
  await expect(
    dialog.getByRole("img", { name: "Generated character preview" }),
  ).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Use this" })).toBeEnabled();
  await expect(dialog.getByRole("button", { name: "Try again" })).toBeVisible();

  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByLabel("Character color")).toHaveValue("#f97316");
});
