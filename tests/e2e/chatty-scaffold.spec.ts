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

test("sends a prompt and shows the Chatty response", async ({ page }) => {
  const email = `chatty-f3-${randomUUID()}@fms.local`;
  await signUpAndOnboard(page, email);

  await page.goto("/my-games");
  await page.getByRole("button", { name: /new game/i }).click();
  await expect(page).toHaveURL(/\/games\/[0-9a-f-]+$/);

  const chatty = page.getByTestId("editor-chatty-pane");
  await chatty.getByLabel("Message Chatty").fill("make the character blue");
  await chatty.getByRole("button", { name: "Send" }).click();

  const transcript = chatty.getByLabel("Chatty transcript");
  await expect(
    transcript.getByText("make the character blue", { exact: true }),
  ).toBeVisible();
  await expect(
    transcript.getByText("I changed the character color to blue.", {
      exact: true,
    }),
  ).toBeVisible();
});
