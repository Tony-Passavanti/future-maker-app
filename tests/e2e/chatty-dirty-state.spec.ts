import { randomUUID } from "node:crypto";

import { expect, test } from "@playwright/test";

const password = "correct-horse-battery-staple";
test.skip(
  true,
  "Platformer editor Chatty E2E is retired on the new-engine route branch.",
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

test("blocks Chatty while manual editor changes are unsaved", async ({
  page,
}) => {
  const email = `chatty-dirty-${randomUUID()}@fms.local`;
  await signUpAndOnboard(page, email);

  await page.goto("/my-games");
  await page.getByRole("button", { name: /new game/i }).click();
  await expect(page).toHaveURL(/\/games\/[0-9a-f-]+$/);

  await page.getByLabel("Level 1 name").fill("Unsaved Cave");
  const chatty = page.getByTestId("editor-chatty-pane");

  await expect(chatty.getByLabel("Message Chatty")).toBeDisabled();
  await expect(chatty.getByRole("button", { name: "Send" })).toBeDisabled();
  await expect(
    chatty.getByText("Save manual changes before asking Chatty.", {
      exact: true,
    }),
  ).toBeVisible();
});
